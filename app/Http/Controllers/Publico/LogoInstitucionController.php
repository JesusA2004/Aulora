<?php

namespace App\Http\Controllers\Publico;

use App\Http\Controllers\Controller;
use App\Models\Institucion;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * El logotipo es la única imagen institucional pública (se muestra en el
 * inicio de sesión y en documentos). El resto de archivos es privado.
 */
class LogoInstitucionController extends Controller
{
    public function __invoke(Institucion $institucion): StreamedResponse
    {
        abort_if($institucion->logo_path === null || ! Storage::disk('local')->exists($institucion->logo_path), 404);

        return Storage::disk('local')->response($institucion->logo_path, null, ['Cache-Control' => 'public, max-age=604800']);
    }
}
