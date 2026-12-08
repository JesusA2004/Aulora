<?php

namespace App\Services\Expedientes;

use App\Models\Alumno;
use App\Models\Documento;
use App\Models\Empleado;
use App\Models\TipoDocumento;
use App\Models\User;
use App\Services\Pdf\GeneradorPdf;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Guarda documentos de expedientes (alumnos y personal) en el disco privado:
 * un archivo tal cual o varias fotos de un mismo documento combinadas en un
 * PDF. Calcula la huella SHA-256 y deja rastro en la bitácora.
 */
class GestorDocumentos
{
    public const DISCO = 'local';

    public function __construct(
        private readonly InstitucionActual $contexto,
        private readonly GeneradorPdf $pdf,
    ) {}

    /**
     * @param  array{tipo_documento_id?: int|null, nombre?: string|null, vence_en?: string|null, origen?: string}  $datos
     */
    public function guardarArchivo(Alumno|Empleado $dueno, UploadedFile $archivo, array $datos, User $usuario): Documento
    {
        $extension = $this->extension($archivo);
        $contenido = (string) file_get_contents($archivo->getRealPath());
        $mime = $this->mime($archivo, $extension);

        return $this->registrar($dueno, $contenido, $extension, $mime, $datos, $usuario);
    }

    /**
     * Varias fotos de un mismo documento → un solo PDF (una imagen por página).
     * Con una sola foto se guarda la imagen tal cual.
     *
     * @param  list<UploadedFile>  $fotos
     * @param  array{tipo_documento_id?: int|null, nombre?: string|null, vence_en?: string|null, origen?: string}  $datos
     */
    public function guardarFotos(Alumno|Empleado $dueno, array $fotos, array $datos, User $usuario): Documento
    {
        $datos['origen'] = 'camara';

        if (count($fotos) === 1) {
            return $this->guardarArchivo($dueno, $fotos[0], $datos, $usuario);
        }

        // Cada foto viaja en base64 dentro del HTML para Chrome: con hasta 20 fotos
        // de 15 MB se rebasan los 128 MB por defecto. Solo durante esta operación.
        $this->asegurarMemoria();

        $paginas = array_map(function (UploadedFile $foto): string {
            $extension = $this->extension($foto);

            return sprintf('data:%s;base64,%s', $this->mime($foto, $extension), base64_encode((string) file_get_contents($foto->getRealPath())));
        }, $fotos);

        $contenido = $this->pdf->desdeVista('pdf.documento-fotos', [
            'paginas' => $paginas,
            'titulo' => $datos['nombre'] ?? 'Documento',
        ], ['numerar' => false]);

        return $this->registrar($dueno, $contenido, 'pdf', 'application/pdf', $datos, $usuario, ['paginas' => count($fotos)]);
    }

    /**
     * Sustituye un documento: el nuevo queda pendiente de validar y el anterior
     * se conserva en el historial (eliminación lógica).
     */
    public function reemplazar(Documento $anterior, Documento $nuevo, User $usuario): void
    {
        $anterior->delete();

        activity('expedientes')
            ->performedOn($nuevo)
            ->causedBy($usuario)
            ->event('reemplazado')
            ->withProperties(['anterior_id' => $anterior->id, 'hash_anterior' => $anterior->hash, 'hash' => $nuevo->hash])
            ->log('Documento reemplazado');
    }

    /**
     * Guarda bytes ya generados (p. ej. el PDF de un consentimiento) como
     * documento del expediente.
     *
     * @param  array{tipo_documento_id?: int|null, nombre?: string|null, vence_en?: string|null, origen?: string, estado?: string}  $datos
     */
    public function registrarContenido(Alumno|Empleado $dueno, string $contenido, string $extension, string $mime, array $datos, ?User $usuario, ?string $ruta = null): Documento
    {
        return $this->registrar($dueno, $contenido, $extension, $mime, $datos, $usuario, [], $ruta);
    }

    public function carpeta(Alumno|Empleado $dueno): string
    {
        return $this->contexto->rutaArchivos(sprintf('expedientes/%s/%d', $dueno->getMorphClass(), $dueno->getKey()));
    }

    /**
     * Nombre de descarga legible y seguro (sin rutas ni caracteres raros).
     */
    public static function nombreDescarga(Documento $documento): string
    {
        $extension = pathinfo($documento->ruta, PATHINFO_EXTENSION) ?: 'bin';
        $base = Str::slug(Str::limit($documento->nombre, 80, ''), '-', 'es') ?: 'documento';

        return $base.'.'.Str::lower($extension);
    }

    /**
     * @param  array<string, mixed>  $datos
     * @param  array<string, mixed>  $extra
     */
    private function registrar(Alumno|Empleado $dueno, string $contenido, string $extension, string $mime, array $datos, ?User $usuario, array $extra = [], ?string $ruta = null): Documento
    {
        $tipo = isset($datos['tipo_documento_id']) ? TipoDocumento::query()->find($datos['tipo_documento_id']) : null;
        $ruta ??= sprintf('%s/%s.%s', $this->carpeta($dueno), Str::uuid(), $extension);
        $hash = hash('sha256', $contenido);

        Storage::disk(self::DISCO)->put($ruta, $contenido);

        try {
            return DB::transaction(function () use ($dueno, $tipo, $datos, $ruta, $mime, $contenido, $hash, $usuario, $extra): Documento {
                /** @var Documento $documento */
                $documento = $dueno->documentos()->make([
                    'tipo_documento_id' => $tipo?->id,
                    'nombre' => Str::limit(trim((string) ($datos['nombre'] ?? '')) ?: ($tipo->nombre ?? 'Documento'), 155, ''),
                    'ruta' => $ruta,
                    'mime' => $mime,
                    'tamano' => strlen($contenido),
                    'hash' => $hash,
                    'origen' => $datos['origen'] ?? 'archivo',
                    'estado' => $datos['estado'] ?? 'pendiente',
                    'vence_en' => ($datos['vence_en'] ?? null) ?: null,
                    'subido_por' => $usuario?->id,
                ]);
                $documento->save();

                activity('expedientes')
                    ->performedOn($documento)
                    ->causedBy($usuario)
                    ->event('subido')
                    ->withProperties(['hash' => $hash, 'origen' => $documento->origen, 'tamano' => $documento->tamano, ...$extra])
                    ->log(sprintf('Documento «%s» agregado al expediente', $documento->nombre));

                return $documento;
            });
        } catch (\Throwable $e) {
            Storage::disk(self::DISCO)->delete($ruta);

            throw $e;
        }
    }

    private function asegurarMemoria(): void
    {
        $actual = (string) ini_get('memory_limit');

        if ($actual === '-1') {
            return;
        }

        $bytes = (int) $actual * match (strtolower(substr($actual, -1))) {
            'g' => 1024 ** 3,
            'm' => 1024 ** 2,
            'k' => 1024,
            default => 1,
        };

        if ($bytes < 512 * 1024 * 1024) {
            @ini_set('memory_limit', '512M');
        }
    }

    private function extension(UploadedFile $archivo): string
    {
        $extension = Str::lower($archivo->guessExtension() ?: $archivo->getClientOriginalExtension());

        return match ($extension) {
            'jpeg', 'jpe' => 'jpg',
            'heif' => 'heic',
            default => in_array($extension, ['pdf', 'jpg', 'png', 'heic', 'webp'], true) ? $extension : 'bin',
        };
    }

    private function mime(UploadedFile $archivo, string $extension): string
    {
        return match ($extension) {
            'pdf' => 'application/pdf',
            'jpg' => 'image/jpeg',
            'png' => 'image/png',
            'webp' => 'image/webp',
            'heic' => 'image/heic',
            default => $archivo->getMimeType() ?? 'application/octet-stream',
        };
    }
}
