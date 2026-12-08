<?php

namespace App\Policies;

use App\Models\User;
use App\Models\Venta;

/**
 * Las ventas de otros cajeros solo las ve quien supervisa o cancela.
 */
class VentaPolicy
{
    public function ver(User $usuario, Venta $venta): bool
    {
        return $venta->user_id === $usuario->id || $usuario->can('caja.supervisar') || $usuario->can('caja.cancelar');
    }

    public function cancelar(User $usuario, Venta $venta): bool
    {
        return $usuario->can('caja.cancelar');
    }
}
