<?php

namespace App\Http\Controllers\Plataforma;

use App\Enums\Modulo;
use App\Http\Controllers\Controller;
use App\Models\Institucion;
use App\Services\Administracion\Bitacora;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

/**
 * Encendido y apagado de módulos de una institución, uno a la vez y con
 * guardado inmediato. Si la selección vuelve a coincidir con el plan, la
 * institución deja de tener módulos propios y sigue al plan.
 */
class ModulosInstitucionController extends Controller
{
    public function update(Request $request, Institucion $institucion): RedirectResponse
    {
        $datos = $request->validate([
            'modulo' => ['required', Rule::enum(Modulo::class)],
            'activo' => ['required', 'boolean'],
        ]);

        $modulo = Modulo::from($datos['modulo']);

        if (! $modulo->disponible()) {
            throw ValidationException::withMessages(['modulo' => "{$modulo->etiqueta()} aún está en preparación."]);
        }

        $institucion->loadMissing('plan');
        $anteriores = $institucion->modulosActivos();
        $nuevos = $datos['activo']
            ? array_values(array_unique([...$anteriores, $modulo->value]))
            : array_values(array_diff($anteriores, [$modulo->value]));

        if ($this->mismos($anteriores, $nuevos)) {
            return back();
        }

        $institucion->forceFill(['modulos' => $this->mismos($nuevos, $this->delPlan($institucion)) ? null : $this->ordenar($nuevos)])->save();

        Bitacora::registrar('instituciones', sprintf(
            '%s el módulo %s en %s',
            $datos['activo'] ? 'Activó' : 'Desactivó',
            $modulo->etiqueta(),
            $institucion->nombre,
        ), $institucion, 'modulos', [
            'attributes' => ['modulos' => $institucion->modulosActivos()],
            'old' => ['modulos' => $anteriores],
        ], ['modulo' => $modulo->value]);

        Inertia::flash('toast', ['type' => 'success', 'message' => sprintf('%s %s.', $modulo->etiqueta(), $datos['activo'] ? 'activado' : 'desactivado')]);

        return back();
    }

    public function destroy(Institucion $institucion): RedirectResponse
    {
        $institucion->loadMissing('plan');

        if ($institucion->modulos !== null) {
            $anteriores = $institucion->modulosActivos();
            $institucion->forceFill(['modulos' => null])->save();

            Bitacora::registrar('instituciones', sprintf('Restableció los módulos del plan en %s', $institucion->nombre), $institucion, 'modulos', [
                'attributes' => ['modulos' => $institucion->modulosActivos()],
                'old' => ['modulos' => $anteriores],
            ]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Módulos restablecidos a los del plan.']);

        return back();
    }

    /**
     * @return list<string>
     */
    private function delPlan(Institucion $institucion): array
    {
        return array_values($institucion->plan->modulos ?? []);
    }

    /**
     * @param  list<string>  $a
     * @param  list<string>  $b
     */
    private function mismos(array $a, array $b): bool
    {
        sort($a);
        sort($b);

        return $a === $b;
    }

    /**
     * Orden del catálogo, para que el JSON guardado sea estable.
     *
     * @param  list<string>  $modulos
     * @return list<string>
     */
    private function ordenar(array $modulos): array
    {
        return array_values(array_filter(array_map(fn (Modulo $m): string => $m->value, Modulo::cases()), fn (string $m): bool => in_array($m, $modulos, true)));
    }
}
