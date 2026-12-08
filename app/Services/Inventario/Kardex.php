<?php

namespace App\Services\Inventario;

use App\Enums\TipoMovimientoInventario;
use App\Models\MovimientoInventario;
use App\Models\Producto;
use App\Models\User;
use App\Models\Venta;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Único lugar donde cambia la existencia de un producto. Cada cambio deja un
 * renglón en el kardex con la existencia resultante.
 */
class Kardex
{
    /**
     * Aplica un movimiento a un producto YA bloqueado (lockForUpdate) dentro
     * de una transacción abierta.
     */
    public function aplicar(
        Producto $producto,
        TipoMovimientoInventario $tipo,
        int $cantidad,
        ?User $usuario,
        ?string $motivo = null,
        ?Venta $venta = null,
        ?string $costoUnitario = null,
    ): MovimientoInventario {
        $resultante = $producto->existencia + $cantidad;

        if ($producto->controla_inventario && $resultante < 0) {
            throw ValidationException::withMessages([
                'existencia' => sprintf('«%s» solo tiene %d en existencia.', $producto->nombre, $producto->existencia),
            ]);
        }

        $producto->existencia = $resultante;
        $producto->save();

        return MovimientoInventario::query()->create([
            'producto_id' => $producto->id,
            'tipo' => $tipo,
            'cantidad' => $cantidad,
            'existencia_resultante' => $resultante,
            'costo_unitario' => $costoUnitario,
            'venta_id' => $venta?->id,
            'motivo' => $motivo,
            'user_id' => $usuario?->id,
        ]);
    }

    /**
     * Entrada de mercancía (compra, donación…). Actualiza el costo si se indica.
     */
    public function entrada(Producto $producto, int $cantidad, User $usuario, ?string $costo = null, ?string $motivo = null): MovimientoInventario
    {
        return DB::transaction(function () use ($producto, $cantidad, $usuario, $costo, $motivo): MovimientoInventario {
            $bloqueado = Producto::query()->whereKey($producto->id)->lockForUpdate()->firstOrFail();

            if ($costo !== null) {
                $bloqueado->costo = $costo;
            }

            $movimiento = $this->aplicar($bloqueado, TipoMovimientoInventario::Entrada, $cantidad, $usuario, $motivo, null, $costo);

            activity('inventario')->performedOn($bloqueado)->causedBy($usuario)->event('entrada_inventario')
                ->withProperties(['cantidad' => $cantidad, 'existencia' => $bloqueado->existencia, 'costo' => $costo])
                ->log(sprintf('Registró entrada de %d × %s', $cantidad, $bloqueado->nombre));

            return $movimiento;
        });
    }

    /**
     * Ajuste por conteo físico, merma o error de captura: fija la existencia real.
     */
    public function ajustar(Producto $producto, int $existenciaReal, string $motivo, User $usuario): MovimientoInventario
    {
        return DB::transaction(function () use ($producto, $existenciaReal, $motivo, $usuario): MovimientoInventario {
            $bloqueado = Producto::query()->whereKey($producto->id)->lockForUpdate()->firstOrFail();
            $diferencia = $existenciaReal - $bloqueado->existencia;

            if ($diferencia === 0) {
                throw ValidationException::withMessages(['existencia' => 'La existencia capturada es igual a la actual; no hay nada que ajustar.']);
            }

            $anterior = $bloqueado->existencia;
            $movimiento = $this->aplicar($bloqueado, TipoMovimientoInventario::Ajuste, $diferencia, $usuario, $motivo);

            activity('inventario')->performedOn($bloqueado)->causedBy($usuario)->event('ajuste_inventario')
                ->withProperties(['anterior' => $anterior, 'nueva' => $existenciaReal, 'motivo' => $motivo])
                ->log(sprintf('Ajustó la existencia de %s de %d a %d', $bloqueado->nombre, $anterior, $existenciaReal));

            return $movimiento;
        });
    }
}
