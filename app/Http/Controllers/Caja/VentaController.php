<?php

namespace App\Http\Controllers\Caja;

use App\Enums\EstadoVenta;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Venta;
use App\Services\Caja\CancelarVenta;
use App\Services\Caja\Comprobante;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class VentaController extends Controller
{
    public function index(Request $request): Response
    {
        /** @var User $usuario */
        $usuario = $request->user();
        $todas = $usuario->can('caja.supervisar') || $usuario->can('caja.cancelar');

        $filtros = [
            'buscar' => trim((string) $request->query('buscar', '')),
            'estado' => in_array($request->query('estado'), ['completada', 'cancelada'], true) ? (string) $request->query('estado') : '',
            'desde' => $this->fecha($request->query('desde')),
            'hasta' => $this->fecha($request->query('hasta')),
        ];

        $consulta = Venta::query()
            ->with(['usuario:id,name,apellidos', 'alumno:id,nombre,apellido_paterno,apellido_materno', 'pagos'])
            ->withCount('detalles')
            ->when(! $todas, fn (Builder $q) => $q->where('user_id', $usuario->id))
            ->when($filtros['buscar'] !== '', fn (Builder $q) => $q->where(fn (Builder $q) => $q
                ->where('folio', 'like', '%'.$filtros['buscar'].'%')
                ->orWhere('cliente_nombre', 'like', '%'.$filtros['buscar'].'%')))
            ->when($filtros['estado'] !== '', fn (Builder $q) => $q->where('estado', $filtros['estado']))
            ->when($filtros['desde'], fn (Builder $q, string $d) => $q->where('vendida_en', '>=', CarbonImmutable::parse($d)->startOfDay()))
            ->when($filtros['hasta'], fn (Builder $q, string $h) => $q->where('vendida_en', '<=', CarbonImmutable::parse($h)->endOfDay()));

        $total = (clone $consulta)->where('estado', EstadoVenta::Completada->value)->sum('total');

        return Inertia::render('caja/ventas', [
            'ventas' => $consulta->orderByDesc('vendida_en')->orderByDesc('id')->paginate(25)->withQueryString()
                ->through(fn (Venta $v): array => [
                    'id' => $v->id,
                    'folio' => $v->folio,
                    'clave' => $v->clave_idempotencia,
                    'vendida_en' => $v->vendida_en->toIso8601String(),
                    'cliente' => $v->cliente(),
                    'articulos' => $v->detalles_count,
                    'total' => (string) $v->total,
                    'estado' => $v->estado->value,
                    'metodos' => $v->pagos->map(fn ($p): string => $p->metodo->etiqueta())->unique()->values()->all(),
                    'cajero' => $v->usuario?->nombreCompleto(),
                ]),
            'filtros' => $filtros,
            'total' => bcadd((string) $total, '0', 2),
        ]);
    }

    public function show(Venta $venta, Comprobante $comprobante): JsonResponse
    {
        Gate::authorize('ver', $venta);

        return response()->json($comprobante->de($venta->clave_idempotencia));
    }

    public function cancelar(Request $request, Venta $venta, CancelarVenta $cancelar): RedirectResponse
    {
        Gate::authorize('cancelar', $venta);
        $datos = $request->validate(['motivo' => ['required', 'string', 'min:5', 'max:300']], [
            'motivo.required' => 'Indica por qué se cancela la venta.',
            'motivo.min' => 'Describe el motivo con al menos 5 caracteres.',
        ]);

        /** @var User $usuario */
        $usuario = $request->user();
        $cancelar->ejecutar($venta, (string) $datos['motivo'], $usuario);
        Inertia::flash('toast', ['type' => 'success', 'message' => sprintf('Venta %s cancelada; el inventario se regresó.', $venta->folio)]);

        return back();
    }

    private function fecha(mixed $valor): ?string
    {
        return is_string($valor) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $valor) ? $valor : null;
    }
}
