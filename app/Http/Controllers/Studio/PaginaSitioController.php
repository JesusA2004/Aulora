<?php

namespace App\Http\Controllers\Studio;

use App\Http\Controllers\Controller;
use App\Http\Controllers\Publico\PaginaPrincipalController;
use App\Http\Requests\Studio\GuardarPaginaRequest;
use App\Models\MedioSitio;
use App\Models\PaginaSitio;
use App\Models\VersionPaginaSitio;
use App\Services\Studio\ValidadorBloques;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Páginas del sitio comercial: listado, alta, configuración, editor y borrador.
 */
class PaginaSitioController extends Controller
{
    public function index(): Response
    {
        // La página de inicio siempre existe (vacía = el editor importa la landing por defecto).
        PaginaSitio::query()->firstOrCreate(['es_inicio' => true], ['titulo' => 'Inicio', 'slug' => 'inicio', 'bloques_borrador' => []]);

        $paginas = PaginaSitio::query()->with('editor:id,name')
            ->orderByDesc('es_inicio')->orderBy('orden')->orderBy('id')->get()
            ->map(fn (PaginaSitio $pagina): array => [
                'id' => $pagina->id,
                'titulo' => $pagina->titulo,
                'slug' => $pagina->slug,
                'url' => $pagina->url(),
                'es_inicio' => $pagina->es_inicio,
                'estado' => $pagina->estado,
                'en_menu' => $pagina->en_menu,
                'cambios_sin_publicar' => $pagina->tieneCambiosSinPublicar(),
                'bloques' => count($pagina->bloques_borrador),
                'publicada_en' => $pagina->publicada_en?->toIso8601String(),
                'actualizada_en' => $pagina->updated_at?->toIso8601String(),
                'editor' => $pagina->editor?->name,
            ]);

        return Inertia::render('studio/index', [
            'paginas' => $paginas,
            'total_medios' => MedioSitio::query()->count(),
        ]);
    }

    public function store(GuardarPaginaRequest $request): RedirectResponse
    {
        $pagina = PaginaSitio::query()->create([
            ...$request->datos(),
            'bloques_borrador' => [],
            'orden' => (int) PaginaSitio::query()->max('orden') + 1,
            'actualizado_por' => $request->user()?->id,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Página creada. Agrega sus primeros bloques.']);

        return to_route('studio.paginas.editor', $pagina);
    }

    public function editor(PaginaSitio $pagina): Response
    {
        return Inertia::render('studio/editor', [
            // Los bloques «planes» y «modulos» leen estos datos con usePage() también en la vista previa.
            ...PaginaPrincipalController::datosComerciales(),
            'pagina' => $this->paraEditor($pagina),
            'versiones' => Inertia::optional(fn () => $pagina->versiones()->with('autor:id,name')->latest('id')->get()
                ->map(fn (VersionPaginaSitio $version): array => [
                    'id' => $version->id,
                    'nota' => $version->nota,
                    'bloques' => count($version->bloques),
                    'autor' => $version->autor?->name,
                    'creada_en' => $version->created_at?->toIso8601String(),
                ])),
            'paginas' => PaginaSitio::query()->orderByDesc('es_inicio')->orderBy('orden')->get(['id', 'titulo', 'slug', 'es_inicio'])
                ->map(fn (PaginaSitio $p): array => ['id' => $p->id, 'titulo' => $p->titulo, 'es_inicio' => $p->es_inicio, 'url' => $p->url()]),
        ]);
    }

    public function update(GuardarPaginaRequest $request, PaginaSitio $pagina): RedirectResponse
    {
        $pagina->fill([...$request->datos(), 'actualizado_por' => $request->user()?->id])->save();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Configuración guardada.']);

        return back();
    }

    /** Guardado automático del borrador (JSON). */
    public function borrador(Request $request, PaginaSitio $pagina, ValidadorBloques $validador): JsonResponse
    {
        $bloques = $validador->limpiar($request->input('bloques'));

        $pagina->forceFill([
            'bloques_borrador' => $bloques,
            'actualizado_por' => $request->user()?->id,
        ])->save();

        return response()->json([
            'guardado_en' => $pagina->updated_at?->toIso8601String(),
            'cambios_sin_publicar' => $pagina->tieneCambiosSinPublicar(),
        ]);
    }

    public function duplicar(Request $request, PaginaSitio $pagina): RedirectResponse
    {
        $base = Str::limit($pagina->slug, 70, '').'-copia';
        $slug = $base;
        $n = 2;

        while (PaginaSitio::query()->where('slug', $slug)->exists()) {
            $slug = $base.'-'.$n++;
        }

        $copia = PaginaSitio::query()->create([
            'titulo' => Str::limit($pagina->titulo, 110, '').' (copia)',
            'slug' => $slug,
            'es_inicio' => false,
            'descripcion_seo' => $pagina->descripcion_seo,
            'imagen_social' => $pagina->imagen_social,
            'bloques_borrador' => $pagina->bloques_borrador,
            'estado' => PaginaSitio::BORRADOR,
            'orden' => (int) PaginaSitio::query()->max('orden') + 1,
            'en_menu' => false,
            'actualizado_por' => $request->user()?->id,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Página duplicada como borrador.']);

        return to_route('studio.paginas.editor', $copia);
    }

    public function destroy(PaginaSitio $pagina): RedirectResponse
    {
        if ($pagina->es_inicio) {
            Inertia::flash('toast', ['type' => 'error', 'message' => 'La página de inicio no se puede eliminar.']);

            return back();
        }

        $pagina->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Página eliminada.']);

        return to_route('studio.index');
    }

    /**
     * @return array<string, mixed>
     */
    private function paraEditor(PaginaSitio $pagina): array
    {
        return [
            'id' => $pagina->id,
            'titulo' => $pagina->titulo,
            'slug' => $pagina->slug,
            'url' => $pagina->url(),
            'es_inicio' => $pagina->es_inicio,
            'descripcion_seo' => $pagina->descripcion_seo,
            'imagen_social' => $pagina->imagen_social,
            'en_menu' => $pagina->en_menu,
            'estado' => $pagina->estado,
            'publicada_en' => $pagina->publicada_en?->toIso8601String(),
            'actualizada_en' => $pagina->updated_at?->toIso8601String(),
            'cambios_sin_publicar' => $pagina->tieneCambiosSinPublicar(),
            'bloques' => $pagina->bloques_borrador,
        ];
    }
}
