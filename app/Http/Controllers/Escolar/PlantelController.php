<?php

namespace App\Http\Controllers\Escolar;

use App\Enums\NivelEducativo;
use App\Http\Controllers\Controller;
use App\Http\Requests\Escolar\PlantelRequest;
use App\Models\Alumno;
use App\Models\Plantel;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PlantelController extends Controller
{
    public function __construct(private readonly InstitucionActual $contexto) {}

    public function index(): Response
    {
        $planteles = Plantel::query()
            ->withCount(['grados', 'alumnos as alumnos_activos' => fn ($q) => $q->where('estatus', 'activo')])
            ->orderByDesc('activo')
            ->orderBy('nombre')
            ->get()
            ->map(fn (Plantel $p): array => [
                'id' => $p->id,
                'nombre' => $p->nombre,
                'clave_ct' => $p->clave_ct,
                'niveles' => array_values($p->niveles ?? []),
                'direccion' => $p->direccion,
                'telefono' => $p->telefono,
                'activo' => $p->activo,
                'grados_count' => (int) $p->getAttribute('grados_count'),
                'alumnos_activos' => (int) $p->getAttribute('alumnos_activos'),
            ]);

        return Inertia::render('estructura/planteles', [
            'planteles' => $planteles,
            'limite' => $this->contexto->obtenerOFallar()->limite('planteles'),
            'niveles' => NivelEducativo::opciones(),
        ]);
    }

    public function store(PlantelRequest $request): RedirectResponse
    {
        DB::transaction(function () use ($request): void {
            $limite = $this->contexto->obtenerOFallar()->limite('planteles');

            if ($limite !== null && Plantel::query()->lockForUpdate()->count() >= $limite) {
                throw ValidationException::withMessages(['nombre' => sprintf('Tu plan permite %d %s y ya llegaste al límite. Solicita ampliar tu plan para agregar otro.', $limite, $limite === 1 ? 'plantel' : 'planteles')]);
            }

            $plantel = Plantel::query()->create(['activo' => true, ...$request->validated()]);
            activity()->performedOn($plantel)->causedBy($request->user())->log('Plantel creado: '.$plantel->nombre);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Plantel agregado.']);

        return back();
    }

    public function update(PlantelRequest $request, Plantel $plantel): RedirectResponse
    {
        $plantel->update($request->validated());
        activity()->performedOn($plantel)->causedBy($request->user())->log('Plantel actualizado: '.$plantel->nombre);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Cambios guardados.']);

        return back();
    }

    public function destroy(Plantel $plantel): RedirectResponse
    {
        if (Alumno::withTrashed()->where('plantel_id', $plantel->id)->exists()) {
            return back()->withErrors(['plantel' => 'El plantel tiene alumnos registrados. Desactívalo en lugar de eliminarlo para conservar su historial.']);
        }

        $plantel->delete();
        activity()->performedOn($plantel)->causedBy(request()->user())->log('Plantel eliminado: '.$plantel->nombre);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Plantel eliminado.']);

        return back();
    }
}
