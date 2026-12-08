<?php

namespace App\Services\Studio;

use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Valida y sanea los bloques de una página del sitio antes de guardarlos.
 *
 * El esquema de cada bloque vive en el frontend (registro.ts); aquí se aplican
 * reglas estructurales y de seguridad que no dependen de él:
 *  - `tipo` debe estar en la lista blanca de config/studio.php.
 *  - Los textos se guardan sin HTML.
 *  - Claves `href`: solo http(s), rutas relativas, anclas, mailto:, tel: y wa.me.
 *  - Claves `url` de imágenes ({url, alt}): solo medios propios (rutas del sitio).
 *  - Otras claves `url` (video): rutas del sitio o YouTube/Vimeo por https.
 */
class ValidadorBloques
{
    /** @var array<string, string> */
    private array $errores = [];

    /**
     * @param  mixed  $bloques  Lo recibido en la petición.
     * @return list<array{id: string, tipo: string, contenido: array<string, mixed>, animacion: string, visible: bool}>
     *
     * @throws ValidationException
     */
    public function limpiar(mixed $bloques, string $campo = 'bloques'): array
    {
        $this->errores = [];

        if (! is_array($bloques) || ! array_is_list($bloques)) {
            throw ValidationException::withMessages([$campo => 'La página no tiene un formato válido.']);
        }

        $limite = (int) config('studio.limites.bloques', 80);

        if (count($bloques) > $limite) {
            throw ValidationException::withMessages([$campo => "Una página admite hasta {$limite} bloques."]);
        }

        $tipos = (array) config('studio.tipos_bloque', []);
        $animaciones = (array) config('studio.animaciones', []);
        $limpios = [];
        $ids = [];

        foreach ($bloques as $i => $bloque) {
            $ruta = "{$campo}.{$i}";
            $numero = $i + 1;

            if (! is_array($bloque)) {
                $this->errores[$ruta] = "El bloque {$numero} no es válido.";

                continue;
            }

            $tipo = $bloque['tipo'] ?? null;

            if (! is_string($tipo) || ! in_array($tipo, $tipos, true)) {
                $this->errores["{$ruta}.tipo"] = "El bloque {$numero} es de un tipo desconocido.";

                continue;
            }

            $id = $bloque['id'] ?? null;

            if (! is_string($id) || ! preg_match('/^[A-Za-z0-9_-]{1,64}$/', $id) || isset($ids[$id])) {
                $id = 'b'.Str::lower(Str::random(10));
            }

            $ids[$id] = true;

            $animacion = $bloque['animacion'] ?? 'ninguna';

            if (! is_string($animacion) || ! in_array($animacion, $animaciones, true)) {
                $animacion = 'ninguna';
            }

            $contenido = $bloque['contenido'] ?? [];

            if (! is_array($contenido)) {
                $contenido = [];
            }

            $limpios[] = [
                'id' => $id,
                'tipo' => $tipo,
                'contenido' => $this->limpiarValor($contenido, "{$ruta}.contenido", null, 0),
                'animacion' => $animacion,
                'visible' => filter_var($bloque['visible'] ?? true, FILTER_VALIDATE_BOOL),
            ];
        }

        if ($this->errores !== []) {
            throw ValidationException::withMessages($this->errores);
        }

        return $limpios;
    }

    private function limpiarValor(mixed $valor, string $ruta, ?string $clave, int $profundidad, bool $enImagen = false): mixed
    {
        if ($profundidad > (int) config('studio.limites.profundidad', 5)) {
            $this->errores[$ruta] = 'El contenido está anidado demasiado.';

            return null;
        }

        if (is_array($valor)) {
            if (array_is_list($valor) && count($valor) > (int) config('studio.limites.elementos_lista', 60)) {
                $this->errores[$ruta] = 'La lista tiene demasiados elementos.';

                return [];
            }

            $resultado = [];
            $esImagen = array_key_exists('url', $valor) && array_key_exists('alt', $valor);

            foreach ($valor as $k => $v) {
                if (is_string($k) && ! preg_match('/^[A-Za-z0-9_]{1,40}$/', $k)) {
                    continue;
                }

                $resultado[$k] = $this->limpiarValor($v, "{$ruta}.{$k}", is_string($k) ? $k : $clave, $profundidad + 1, $esImagen);
            }

            return $resultado;
        }

        if (is_bool($valor) || is_int($valor) || is_float($valor) || $valor === null) {
            return $valor;
        }

        if (! is_string($valor)) {
            return null;
        }

        return match ($clave) {
            'href' => $this->enlace($valor, $ruta),
            'url' => $enImagen ? $this->imagen($valor, $ruta) : $this->video($valor, $ruta),
            default => self::texto($valor),
        };
    }

    /** Texto plano: sin etiquetas ni caracteres de control. */
    public static function texto(string $valor): string
    {
        $limpio = strip_tags($valor);
        $limpio = (string) preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $limpio);

        return Str::limit($limpio, (int) config('studio.limites.texto', 5000), '');
    }

    private function enlace(string $valor, string $ruta): string
    {
        $valor = trim($valor);

        if (self::enlaceSeguro($valor)) {
            return $valor;
        }

        $this->errores[$ruta] = 'Usa un enlace http(s), una ruta del sitio, mailto:, tel: o wa.me.';

        return '';
    }

    private function imagen(string $valor, string $ruta): string
    {
        $valor = trim($valor);

        if (self::imagenPropia($valor)) {
            return $valor;
        }

        $this->errores[$ruta] = 'Elige la imagen desde la biblioteca de medios.';

        return '';
    }

    private function video(string $valor, string $ruta): string
    {
        $valor = trim($valor);

        if (self::imagenPropia($valor) || preg_match('#^https://(www\.|m\.|player\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com|vimeo\.com)/[^\s<>"\'\\\\]*$#i', $valor)) {
            return $valor;
        }

        $this->errores[$ruta] = 'Usa un video de YouTube o Vimeo, o un archivo de la biblioteca.';

        return '';
    }

    public static function enlaceSeguro(string $valor): bool
    {
        if ($valor === '') {
            return true;
        }

        if (preg_match('/[\s<>"\'\\\\]/', $valor)) {
            return false;
        }

        // Ruta del sitio o ancla (nunca //dominio).
        if (preg_match('#^(/(?!/)|\#)#', $valor)) {
            return true;
        }

        if (preg_match('#^https?://[^/\s]+#i', $valor)) {
            return filter_var($valor, FILTER_VALIDATE_URL) !== false;
        }

        if (preg_match('/^mailto:[^@\s]+@[^@\s]+$/i', $valor)) {
            return true;
        }

        if (preg_match('/^tel:\+?[0-9 ()\-]{6,20}$/i', $valor)) {
            return true;
        }

        return (bool) preg_match('#^wa\.me/[0-9]{8,15}(\?[^\s]*)?$#i', $valor);
    }

    /** Solo imágenes servidas por el propio sitio (biblioteca o recursos). */
    public static function imagenPropia(string $valor): bool
    {
        if ($valor === '') {
            return true;
        }

        if (preg_match('/[\s<>"\'\\\\]/', $valor) || str_contains($valor, '..')) {
            return false;
        }

        return (bool) preg_match('#^/(?!/)[A-Za-z0-9/_.\-]+$#', $valor);
    }
}
