<?php

namespace App\Services\Caja;

use chillerlan\QRCode\Common\EccLevel;
use chillerlan\QRCode\Common\MaskPattern;
use chillerlan\QRCode\Data\QRMatrix;
use chillerlan\QRCode\QRCode;
use chillerlan\QRCode\QROptions;
use Illuminate\Support\Facades\Cache;

/**
 * QR en SVG compacto para fichas impresas en lote (vista HTML y PDF).
 *
 * - Máscara fija: evaluar las ocho máscaras cuesta ~5× más y cualquiera es
 *   válida para el lector; 500 fichas se generan en menos de un segundo.
 * - Trazo por renglones (un rectángulo por cada tramo de módulos oscuros):
 *   el SVG pesa ~3× menos que el de módulos sueltos.
 * - Corrección M (15 %) y zona de silencio de 2 módulos.
 * - En lote se guardan en caché (el token de una ficha no cambia): reimprimir
 *   el mes cuesta una lectura agrupada.
 */
class QrFicha
{
    private ?QROptions $opciones = null;

    /**
     * Varios QR a la vez, con caché: una lectura y una escritura agrupadas.
     *
     * @template TClave of array-key
     *
     * @param  array<TClave, string>  $contenidos
     * @return array<TClave, string>
     */
    public function lote(array $contenidos, string $color = '#000'): array
    {
        if ($contenidos === []) {
            return [];
        }

        $clave = fn (string $contenido): string => sprintf('qr-ficha:%s:%s', md5($contenido), ltrim($color, '#'));
        $guardados = Cache::many(array_map($clave, array_values($contenidos)));
        $nuevos = [];
        $resultado = [];

        foreach ($contenidos as $indice => $contenido) {
            $k = $clave($contenido);
            $svg = $guardados[$k] ?? null;

            if (! is_string($svg)) {
                $svg = $nuevos[$k] = $this->svg($contenido, $color);
            }

            $resultado[$indice] = $svg;
        }

        if ($nuevos !== []) {
            Cache::putMany($nuevos, now()->addDays(90));
        }

        return $resultado;
    }

    public function svg(string $contenido, string $color = '#000'): string
    {
        $this->opciones ??= new QROptions([
            'eccLevel' => EccLevel::M,
            'maskPattern' => MaskPattern::PATTERN_010,
            'addQuietzone' => true,
            'quietzoneSize' => 2,
        ]);

        $matriz = (new QRCode($this->opciones))->addByteSegment($contenido)->getQRMatrix()->getMatrix();
        $lado = count($matriz);
        $trazo = '';

        foreach ($matriz as $y => $fila) {
            $x = 0;

            while ($x < $lado) {
                if (($fila[$x] & QRMatrix::IS_DARK) === 0) {
                    $x++;

                    continue;
                }

                $inicio = $x;

                while ($x < $lado && ($fila[$x] & QRMatrix::IS_DARK) !== 0) {
                    $x++;
                }

                $trazo .= sprintf('M%d %dh%dv1h-%dz', $inicio, $y, $x - $inicio, $x - $inicio);
            }
        }

        return sprintf(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %1$d %1$d" shape-rendering="crispEdges"><path fill="%2$s" d="%3$s"/></svg>',
            $lado,
            e($color),
            $trazo,
        );
    }
}
