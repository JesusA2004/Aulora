<?php

namespace App\Http\Controllers\Finanzas;

use App\Enums\TipoConcepto;
use App\Http\Controllers\Controller;
use App\Http\Requests\Finanzas\GuardarConceptoRequest;
use App\Models\Cargo;
use App\Models\ConceptoCobro;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ConceptoCobroController extends Controller
{
    public function index(): Response
    {
        $uso = Cargo::query()->selectRaw('concepto_cobro_id, COUNT(*) as total')->groupBy('concepto_cobro_id')->toBase()->pluck('total', 'concepto_cobro_id');

        return Inertia::render('finanzas/conceptos', [
            'conceptos' => ConceptoCobro::query()->orderByDesc('activo')->orderBy('tipo')->orderBy('nombre')->get()
                ->map(fn (ConceptoCobro $c): array => [
                    'id' => $c->id,
                    'nombre' => $c->nombre,
                    'tipo' => $c->tipo->value,
                    'tipo_etiqueta' => $c->tipo->etiqueta(),
                    'monto' => (string) $c->monto,
                    'recurrente' => $c->recurrente,
                    'recargo_porcentaje' => (float) $c->recargo_porcentaje,
                    'dia_vencimiento' => $c->dia_vencimiento,
                    'activo' => $c->activo,
                    'cargos' => (int) ($uso[$c->id] ?? 0),
                ]),
            'tipos' => TipoConcepto::opciones(),
        ]);
    }

    public function store(GuardarConceptoRequest $request): RedirectResponse
    {
        $concepto = ConceptoCobro::query()->create($request->validated());
        $this->bitacora($request, $concepto, 'concepto_creado', 'Creó el concepto «%s»');

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Concepto creado']);

        return back();
    }

    public function update(GuardarConceptoRequest $request, int $concepto): RedirectResponse
    {
        $concepto = ConceptoCobro::query()->findOrFail($concepto);
        $concepto->fill($request->validated())->save();
        $this->bitacora($request, $concepto, 'concepto_actualizado', 'Actualizó el concepto «%s»');

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Concepto actualizado']);

        return back();
    }

    /**
     * Solo se eliminan conceptos sin cargos; los usados se desactivan.
     */
    public function destroy(Request $request, int $concepto): RedirectResponse
    {
        $concepto = ConceptoCobro::query()->findOrFail($concepto);
        if (Cargo::query()->where('concepto_cobro_id', $concepto->id)->exists()) {
            $concepto->forceFill(['activo' => false])->save();
            $this->bitacora($request, $concepto, 'concepto_desactivado', 'Desactivó el concepto «%s»');
            Inertia::flash('toast', ['type' => 'info', 'message' => 'El concepto tiene cargos: se desactivó en lugar de eliminarse']);

            return back();
        }

        $this->bitacora($request, $concepto, 'concepto_eliminado', 'Eliminó el concepto «%s»');
        $concepto->delete();
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Concepto eliminado']);

        return back();
    }

    private function bitacora(Request $request, ConceptoCobro $concepto, string $evento, string $mensaje): void
    {
        /** @var User $usuario */
        $usuario = $request->user();

        activity('finanzas')
            ->performedOn($concepto)
            ->causedBy($usuario)
            ->event($evento)
            ->withProperties($concepto->only(['nombre', 'monto', 'recargo_porcentaje', 'activo']))
            ->log(sprintf($mensaje, $concepto->nombre));
    }
}
