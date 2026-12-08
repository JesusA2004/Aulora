<?php

namespace App\Services\Finanzas;

use App\Models\Alumno;
use App\Models\Cargo;
use Illuminate\Support\Collection;

/**
 * Saldo y cargos pendientes de un alumno (institución activa). Contrato
 * público: también lo usa el punto de venta para cobrar colegiaturas.
 */
class CalculadoraSaldo
{
    /**
     * Cargos con saldo, del más antiguo al más reciente (orden de aplicación automática).
     *
     * @return Collection<int, Cargo>
     */
    public function pendientes(Alumno $alumno): Collection
    {
        return Cargo::query()
            ->where('alumno_id', $alumno->id)
            ->whereIn('estado', EstadoDeCargo::conSaldo())
            ->with('concepto:id,nombre,tipo')
            ->orderBy('vence_en')
            ->orderBy('id')
            ->get()
            ->filter(fn (Cargo $c): bool => bccomp($c->saldo(), '0', 2) > 0)
            ->values();
    }

    /**
     * Saldo total pendiente del alumno («1234.50»).
     */
    public function saldo(Alumno $alumno): string
    {
        return $this->pendientes($alumno)->reduce(fn (string $suma, Cargo $c): string => bcadd($suma, $c->saldo(), 2), '0.00');
    }

    /**
     * Saldo vencido (cargos cuya fecha de vencimiento ya pasó).
     */
    public function saldoVencido(Alumno $alumno): string
    {
        $hoy = today();

        return $this->pendientes($alumno)
            ->filter(fn (Cargo $c): bool => $c->vence_en->lt($hoy))
            ->reduce(fn (string $suma, Cargo $c): string => bcadd($suma, $c->saldo(), 2), '0.00');
    }
}
