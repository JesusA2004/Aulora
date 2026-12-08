<?php

namespace App\Http\Controllers\Publico;

use App\Http\Controllers\Controller;
use App\Models\PaginaSitio;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Páginas adicionales del sitio comercial (/p/{slug}), creadas en el Studio.
 */
class PaginaSitioPublicaController extends Controller
{
    public function __invoke(string $slug): Response
    {
        $pagina = PaginaSitio::query()->publicadas()->where('slug', $slug)->where('es_inicio', false)->firstOrFail();

        return Inertia::render('publico/pagina', [
            ...PaginaPrincipalController::datosComerciales(),
            'pagina' => $pagina->paraPublico(),
            'menu' => PaginaSitio::menu(),
        ]);
    }
}
