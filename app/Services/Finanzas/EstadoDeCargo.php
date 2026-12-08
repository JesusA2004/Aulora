<?php

namespace App\Services\Finanzas;

use App\Enums\EstadoCargo;
use App\Models\Cargo;
use Carbon\CarbonInterface;

/**
 * Regla única para derivar el estado de un cargo a partir de lo pagado y su
 * vencimiento. Los cargos cancelados no cambian de estado.
 */
final class EstadoDeCargo
{
    public static function calcular(Cargo $cargo, ?CarbonInterface $hoy = null): EstadoCargo
    {
        if ($cargo->estado === EstadoCargo::Cancelado) {
            return EstadoCargo::Cancelado;
        }

        $total = $cargo->total();
        $pagado = (string) $cargo->pagado;

        if (bccomp($total, '0', 2) <= 0 || bccomp($pagado, $total, 2) >= 0) {
            return EstadoCargo::Pagado;
        }

        if (bccomp($pagado, '0', 2) > 0) {
            return EstadoCargo::Parcial;
        }

        $hoy ??= now();

        return $cargo->vence_en->lt($hoy->copy()->startOfDay()) ? EstadoCargo::Vencido : EstadoCargo::Pendiente;
    }

    /**
     * Estados que todavía tienen saldo por cobrar.
     *
     * @return list<string>
     */
    public static function conSaldo(): array
    {
        return [EstadoCargo::Pendiente->value, EstadoCargo::Parcial->value, EstadoCargo::Vencido->value];
    }
}
