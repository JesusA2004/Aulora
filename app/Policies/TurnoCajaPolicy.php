<?php

namespace App\Policies;

use App\Models\TurnoCaja;
use App\Models\User;

/**
 * Un cajero ve y cierra sus turnos; con `caja.supervisar` los de todos.
 */
class TurnoCajaPolicy
{
    public function ver(User $usuario, TurnoCaja $turno): bool
    {
        return $turno->user_id === $usuario->id || $usuario->can('caja.supervisar');
    }

    public function cerrar(User $usuario, TurnoCaja $turno): bool
    {
        return ($turno->user_id === $usuario->id && $usuario->can('caja.operar')) || $usuario->can('caja.supervisar');
    }
}
