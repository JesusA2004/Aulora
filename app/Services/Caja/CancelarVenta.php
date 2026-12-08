<?php

namespace App\Services\Caja;

use App\Enums\EstadoVenta;
use App\Enums\TipoMovimientoInventario;
use App\Models\DetalleVenta;
use App\Models\Producto;
use App\Models\User;
use App\Models\Venta;
use App\Services\Inventario\Kardex;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Cancela una venta: regresa el inventario (movimiento de devolución) y la
 * saca del corte. No se borra nada.
 */
class CancelarVenta
{
    public function __construct(private readonly Kardex $kardex) {}

    public function ejecutar(Venta $venta, string $motivo, User $usuario): Venta
    {
        return DB::transaction(function () use ($venta, $motivo, $usuario): Venta {
            /** @var Venta $bloqueada */
            $bloqueada = Venta::query()->whereKey($venta->id)->lockForUpdate()->firstOrFail();

            if ($bloqueada->cancelada()) {
                throw ValidationException::withMessages(['motivo' => 'Esta venta ya estaba cancelada.']);
            }

            $detalles = DetalleVenta::query()->where('venta_id', $bloqueada->id)->whereNotNull('producto_id')->get();
            $productos = Producto::query()->whereIn('id', $detalles->pluck('producto_id'))->orderBy('id')->lockForUpdate()->get()->keyBy('id');

            foreach ($detalles as $detalle) {
                $producto = $productos->get($detalle->producto_id);

                if ($producto !== null) {
                    $this->kardex->aplicar($producto, TipoMovimientoInventario::Devolucion, $detalle->cantidad, $usuario, 'Cancelación de '.$bloqueada->folio, $bloqueada);
                }
            }

            $bloqueada->fill([
                'estado' => EstadoVenta::Cancelada,
                'cancelada_en' => now(),
                'cancelada_por' => $usuario->id,
                'motivo_cancelacion' => $motivo,
            ])->save();

            activity('caja')->performedOn($bloqueada)->causedBy($usuario)->event('venta_cancelada')
                ->withProperties(['folio' => $bloqueada->folio, 'total' => (string) $bloqueada->total, 'motivo' => $motivo])
                ->log(sprintf('Canceló la venta %s', $bloqueada->folio));

            return $bloqueada;
        });
    }
}
