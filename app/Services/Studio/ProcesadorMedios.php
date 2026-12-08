<?php

namespace App\Services\Studio;

use App\Models\MedioSitio;
use App\Models\User;
use GdImage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Guarda imágenes del sitio: re-codifica a WebP optimizado (lo que además
 * descarta metadatos y cualquier contenido incrustado) y limita el ancho.
 */
class ProcesadorMedios
{
    public function guardar(UploadedFile $archivo, ?User $usuario, ?string $alt = null): MedioSitio
    {
        $imagen = $this->abrir($archivo);
        $imagen = $this->limitarAncho($imagen, (int) config('studio.medios.ancho_maximo', 2400));

        imagepalettetotruecolor($imagen);
        imagealphablending($imagen, false);
        imagesavealpha($imagen, true);

        ob_start();
        imagewebp($imagen, null, (int) config('studio.medios.calidad_webp', 82));
        $bytes = (string) ob_get_clean();

        $ancho = imagesx($imagen);
        $alto = imagesy($imagen);
        imagedestroy($imagen);

        $base = Str::slug(pathinfo($archivo->getClientOriginalName(), PATHINFO_FILENAME)) ?: 'imagen';
        $ruta = config('studio.medios.carpeta', 'sitio').'/'.now()->format('Y/m').'/'.Str::limit($base, 50, '').'-'.Str::lower(Str::random(8)).'.webp';

        Storage::disk(config('studio.medios.disco', 'public'))->put($ruta, $bytes, 'public');

        return MedioSitio::query()->create([
            'ruta' => $ruta,
            'nombre' => Str::limit($archivo->getClientOriginalName(), 150, ''),
            'mime' => 'image/webp',
            'ancho' => $ancho,
            'alto' => $alto,
            'tamano' => strlen($bytes),
            'alt' => $alt !== null ? ValidadorBloques::texto($alt) : null,
            'subido_por' => $usuario?->id,
        ]);
    }

    private function bytes(string $limite): int
    {
        if ($limite === '-1') {
            return PHP_INT_MAX;
        }

        $valor = (int) $limite;

        return match (strtolower(substr($limite, -1))) {
            'g' => $valor * 1024 ** 3,
            'm' => $valor * 1024 ** 2,
            'k' => $valor * 1024,
            default => $valor,
        };
    }

    private function abrir(UploadedFile $archivo): GdImage
    {
        $contenido = (string) file_get_contents($archivo->getRealPath());
        $info = @getimagesizefromstring($contenido);

        if ($info === false || ! in_array($info[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP], true)) {
            throw ValidationException::withMessages(['archivo' => 'Sube una imagen JPG, PNG o WebP.']);
        }

        if ($info[0] * $info[1] > 40_000_000) {
            throw ValidationException::withMessages(['archivo' => 'La imagen es demasiado grande (máximo 40 megapíxeles).']);
        }

        // GD descomprime la imagen completa (~5 bytes por píxel más copias al
        // redimensionar): una foto de celular de 12–40 MP rebasa los 128 MB por defecto.
        if ($this->bytes((string) ini_get('memory_limit')) < 512 * 1024 * 1024) {
            @ini_set('memory_limit', '512M');
        }

        $imagen = @imagecreatefromstring($contenido);

        if (! $imagen instanceof GdImage) {
            throw ValidationException::withMessages(['archivo' => 'No se pudo leer la imagen. Prueba con otro archivo.']);
        }

        return $imagen;
    }

    private function limitarAncho(GdImage $imagen, int $maximo): GdImage
    {
        $ancho = imagesx($imagen);

        if ($ancho <= $maximo) {
            return $imagen;
        }

        $escalada = imagescale($imagen, $maximo, -1, IMG_BICUBIC);
        imagedestroy($imagen);

        return $escalada instanceof GdImage ? $escalada : throw ValidationException::withMessages(['archivo' => 'No se pudo redimensionar la imagen.']);
    }
}
