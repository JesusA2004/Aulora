<?php

namespace App\Http\Controllers\Escolar;

use App\Enums\EstadoInscripcion;
use App\Http\Controllers\Controller;
use App\Http\Requests\Escolar\CicloEscolarRequest;
use App\Models\CicloEscolar;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class CicloEscolarController extends Controller
{
    public function index(): Response
    {
        $ciclos = CicloEscolar::query()
            ->withCount(['grupos', 'inscripciones as inscritos' => fn ($q) => $q->where('estado', EstadoInscripcion::Activa->value)])
            ->orderByDesc('inicia_en')
            ->get()
            ->map(fn (CicloEscolar $c): array => [
                'id' => $c->id,
                'nombre' => $c->nombre,
                'inicia_en' => $c->inicia_en->toDateString(),
                'termina_en' => $c->termina_en->toDateString(),
                'actual' => $c->actual,
                'grupos_count' => (int) $c->getAttribute('grupos_count'),
                'inscritos' => (int) $c->getAttribute('inscritos'),
            ]);

        return Inertia::render('estructura/ciclos', ['ciclos' => $ciclos]);
    }

    public function store(CicloEscolarRequest $request): RedirectResponse
    {
        DB::transaction(function () use ($request): void {
            $ciclo = CicloEscolar::query()->create([...$request->safe()->except('actual'), 'actual' => false]);

            if ($request->boolean('actual') || ! CicloEscolar::query()->where('actual', true)->exists()) {
                $this->marcar($ciclo);
            }

            activity()->performedOn($ciclo)->causedBy($request->user())->log('Ciclo escolar creado: '.$ciclo->nombre);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Ciclo escolar agregado.']);

        return back();
    }

    public function update(CicloEscolarRequest $request, CicloEscolar $ciclo): RedirectResponse
    {
        DB::transaction(function () use ($request, $ciclo): void {
            $ciclo->update($request->safe()->except('actual'));

            if ($request->boolean('actual') && ! $ciclo->actual) {
                $this->marcar($ciclo);
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Cambios guardados.']);

        return back();
    }

    public function marcarActual(Request $request, CicloEscolar $ciclo): RedirectResponse
    {
        DB::transaction(fn () => $this->marcar($ciclo));
        activity()->performedOn($ciclo)->causedBy($request->user())->log('Ciclo actual: '.$ciclo->nombre);

        Inertia::flash('toast', ['type' => 'success', 'message' => sprintf('%s marcado como ciclo actual.', $ciclo->nombre)]);

        return back();
    }

    public function destroy(CicloEscolar $ciclo): RedirectResponse
    {
        if ($ciclo->inscripciones()->exists() || $ciclo->grupos()->exists()) {
            return back()->withErrors(['ciclo' => 'El ciclo tiene grupos o inscripciones. Elimina primero sus grupos vacíos; un ciclo con historial no se puede borrar.']);
        }

        if ($ciclo->actual) {
            return back()->withErrors(['ciclo' => 'No puedes eliminar el ciclo actual. Marca otro como actual primero.']);
        }

        $ciclo->delete();
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Ciclo escolar eliminado.']);

        return back();
    }

    /**
     * Solo un ciclo actual por institución (el scope limita el update a la activa).
     */
    private function marcar(CicloEscolar $ciclo): void
    {
        CicloEscolar::query()->where('actual', true)->whereKeyNot($ciclo->id)->update(['actual' => false]);
        $ciclo->forceFill(['actual' => true])->save();
    }
}
