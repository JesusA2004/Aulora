<?php

namespace App\Http\Controllers\Studio;

use App\Http\Controllers\Controller;
use App\Models\PaginaSitio;
use App\Models\VersionPaginaSitio;
use App\Services\Studio\PublicadorPaginas;
use App\Services\Studio\ValidadorBloques;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;

/**
 * Publicar, despublicar y restaurar versiones de una página.
 */
class PublicacionController extends Controller
{
    public function publicar(Request $request, PaginaSitio $pagina, ValidadorBloques $validador, PublicadorPaginas $publicador): RedirectResponse
    {
        $request->validate(['nota' => ['nullable', 'string', 'max:160']]);

        // Se publica exactamente lo que se ve en el editor (sin esperar al guardado automático).
        $bloques = $request->has('bloques')
            ? $validador->limpiar($request->input('bloques'))
            : $validador->limpiar($pagina->bloques_borrador);

        if ($bloques === []) {
            Inertia::flash('toast', ['type' => 'error', 'message' => 'Agrega al menos un bloque antes de publicar.']);

            return back();
        }

        $publicador->publicar($pagina, $bloques, $request->user(), $request->string('nota')->toString() ?: null);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Página publicada.']);

        return back();
    }

    public function despublicar(Request $request, PaginaSitio $pagina, PublicadorPaginas $publicador): RedirectResponse
    {
        $publicador->despublicar($pagina, $request->user());

        Inertia::flash('toast', ['type' => 'success', 'message' => $pagina->es_inicio
            ? 'Página despublicada. El inicio muestra el contenido predeterminado.'
            : 'Página despublicada.']);

        return back();
    }

    public function restaurar(Request $request, PaginaSitio $pagina, VersionPaginaSitio $version, PublicadorPaginas $publicador): RedirectResponse
    {
        abort_unless($version->pagina_id === $pagina->id, 404);

        $publicador->restaurar($pagina, $version, $request->user());

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Versión restaurada en el borrador. Publica para que se vea en el sitio.']);

        return back();
    }
}
