<?php

namespace App\Http\Controllers\Plataforma;

use App\Enums\Modulo;
use App\Http\Controllers\Controller;
use App\Http\Requests\Plataforma\GuardarPlanRequest;
use App\Models\Plan;
use App\Services\Administracion\Bitacora;
use Illuminate\Http\RedirectResponse;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Planes comerciales: precio (vacío = a cotizar), límites y módulos.
 */
class PlanController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('plataforma/planes/index', [
            'planes' => Plan::query()->withCount('instituciones')->orderBy('orden')->orderBy('id')->get()->map(fn (Plan $p): array => [
                'id' => $p->id,
                'clave' => $p->clave,
                'nombre' => $p->nombre,
                'descripcion' => $p->descripcion,
                'precio_mensual' => $p->precio_mensual,
                'limite_alumnos' => $p->limite_alumnos,
                'limite_usuarios' => $p->limite_usuarios,
                'limite_planteles' => $p->limite_planteles,
                'modulos' => $p->modulos,
                'activo' => $p->activo,
                'orden' => $p->orden,
                'instituciones' => $p->instituciones_count,
            ]),
            'catalogo' => Modulo::catalogo(),
        ]);
    }

    public function store(GuardarPlanRequest $request): RedirectResponse
    {
        $plan = Plan::query()->create($this->atributos($request->validated()));

        Bitacora::registrar('planes', sprintf('Creó el plan %s', $plan->nombre), $plan, 'created');
        Inertia::flash('toast', ['type' => 'success', 'message' => "Plan «{$plan->nombre}» creado."]);

        return back();
    }

    public function update(GuardarPlanRequest $request, Plan $plan): RedirectResponse
    {
        $plan->fill($this->atributos($request->validated()));
        $cambios = Bitacora::cambios($plan);
        $plan->save();

        if ($cambios !== []) {
            Bitacora::registrar('planes', sprintf('Editó el plan %s', $plan->nombre), $plan, 'updated', $cambios);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Plan actualizado.']);

        return back();
    }

    public function destroy(Plan $plan): RedirectResponse
    {
        $asignadas = $plan->instituciones()->withTrashed()->count();

        if ($asignadas > 0) {
            throw ValidationException::withMessages(['plan' => sprintf('%d %s usan este plan. Desactívalo en lugar de eliminarlo.', $asignadas, $asignadas === 1 ? 'institución' : 'instituciones')]);
        }

        $nombre = $plan->nombre;
        $plan->delete();

        Bitacora::registrar('planes', sprintf('Eliminó el plan %s', $nombre), null, 'deleted');
        Inertia::flash('toast', ['type' => 'success', 'message' => "Plan «{$nombre}» eliminado."]);

        return back();
    }

    /**
     * @param  array<string, mixed>  $datos
     * @return array<string, mixed>
     */
    private function atributos(array $datos): array
    {
        return [
            'clave' => $datos['clave'],
            'nombre' => $datos['nombre'],
            'descripcion' => $datos['descripcion'] ?? null,
            'precio_mensual' => isset($datos['precio_mensual']) ? number_format((float) $datos['precio_mensual'], 2, '.', '') : null,
            'limite_alumnos' => $datos['limite_alumnos'] ?? null,
            'limite_usuarios' => $datos['limite_usuarios'] ?? null,
            'limite_planteles' => $datos['limite_planteles'] ?? null,
            'modulos' => array_values($datos['modulos']),
            'activo' => $datos['activo'] ?? true,
            'orden' => $datos['orden'] ?? 0,
        ];
    }
}
