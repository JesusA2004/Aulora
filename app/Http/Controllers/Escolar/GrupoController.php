<?php

namespace App\Http\Controllers\Escolar;

use App\Enums\EstadoInscripcion;
use App\Http\Controllers\Controller;
use App\Http\Requests\Escolar\GrupoRequest;
use App\Models\CicloEscolar;
use App\Models\Grado;
use App\Models\Grupo;
use App\Models\Plantel;
use App\Services\Escolar\OpcionesEscolares;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Grados por plantel y grupos por ciclo con su ocupación.
 */
class GrupoController extends Controller
{
    public function index(Request $request): Response
    {
        $planteles = OpcionesEscolares::planteles();
        $ciclos = OpcionesEscolares::ciclos();

        $plantelId = $request->filled('plantel') ? $request->integer('plantel') : ($planteles[0]['valor'] ?? null);
        $plantel = $plantelId !== null ? Plantel::query()->find($plantelId) : null;
        $ciclo = $request->filled('ciclo') ? CicloEscolar::query()->find($request->integer('ciclo')) : CicloEscolar::actual();
        $ciclo ??= CicloEscolar::query()->orderByDesc('inicia_en')->first();

        $grados = $plantel === null ? collect() : Grado::query()
            ->where('plantel_id', $plantel->id)
            ->with(['grupos' => fn ($q) => $q->where('ciclo_escolar_id', $ciclo?->id ?? 0)
                ->withCount(['inscripciones as inscritos' => fn ($i) => $i->where('estado', EstadoInscripcion::Activa->value)])
                ->orderBy('nombre')])
            ->withCount('grupos as grupos_totales')
            ->orderBy('orden')
            ->get()
            ->map(fn (Grado $g): array => [
                'id' => $g->id,
                'plantel_id' => $g->plantel_id,
                'nivel' => $g->nivel->value,
                'nivel_etiqueta' => $g->nivel->etiqueta(),
                'nombre' => $g->nombre,
                'orden' => $g->orden,
                'grupos_totales' => (int) $g->getAttribute('grupos_totales'),
                'grupos' => $g->grupos->map(fn (Grupo $gr): array => [
                    'id' => $gr->id,
                    'nombre' => $gr->nombre,
                    'turno' => $gr->turno->value,
                    'turno_etiqueta' => $gr->turno->etiqueta(),
                    'cupo' => $gr->cupo,
                    'inscritos' => (int) $gr->getAttribute('inscritos'),
                    'grado_id' => $gr->grado_id,
                    'ciclo_escolar_id' => $gr->ciclo_escolar_id,
                ])->values()->all(),
            ]);

        return Inertia::render('estructura/grupos', [
            'planteles' => $planteles,
            'ciclos' => $ciclos,
            'filtros' => ['plantel' => $plantel?->id, 'ciclo' => $ciclo?->id],
            'plantel' => $plantel ? ['id' => $plantel->id, 'nombre' => $plantel->nombre, 'niveles' => array_values($plantel->niveles ?? [])] : null,
            'ciclo' => $ciclo?->only(['id', 'nombre', 'actual']),
            'grados' => $grados,
            ...OpcionesEscolares::catalogosEstructura(),
        ]);
    }

    public function store(GrupoRequest $request): RedirectResponse
    {
        $grado = Grado::query()->findOrFail($request->integer('grado_id'));
        $grupo = Grupo::query()->create([...$request->validated(), 'plantel_id' => $grado->plantel_id]);
        activity()->performedOn($grupo)->causedBy($request->user())->log('Grupo creado: '.$grupo->etiqueta());

        Inertia::flash('toast', ['type' => 'success', 'message' => sprintf('Grupo %s agregado.', $grupo->etiqueta())]);

        return back();
    }

    public function update(GrupoRequest $request, Grupo $grupo): RedirectResponse
    {
        $datos = $request->validated();

        if (((int) $datos['grado_id'] !== $grupo->grado_id || (int) $datos['ciclo_escolar_id'] !== $grupo->ciclo_escolar_id) && $grupo->inscripciones()->exists()) {
            return back()->withErrors(['grado_id' => 'El grupo ya tiene inscripciones; no se puede cambiar de grado ni de ciclo.']);
        }

        $grado = Grado::query()->findOrFail($datos['grado_id']);
        $grupo->update([...$datos, 'plantel_id' => $grado->plantel_id]);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Cambios guardados.']);

        return back();
    }

    public function destroy(Grupo $grupo): RedirectResponse
    {
        if ($grupo->inscripciones()->exists()) {
            return back()->withErrors(['grupo' => 'El grupo tiene inscripciones (activas o históricas) y no se puede eliminar.']);
        }

        $grupo->delete();
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Grupo eliminado.']);

        return back();
    }
}
