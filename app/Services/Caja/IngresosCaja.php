<?php

namespace App\Services\Caja;

use App\Enums\EstadoVenta;
use App\Enums\MetodoPago;
use App\Models\Pago;
use App\Models\PagoVenta;
use App\Models\Venta;
use Carbon\CarbonImmutable;
use Carbon\CarbonPeriod;

/**
 * Ingresos separados en un rango: colegiaturas y cuotas (pagos de finanzas,
 * en caja o fuera de ella) contra ventas de inventario.
 */
class IngresosCaja
{
    /**
     * @return array<string, mixed>
     */
    public function rango(CarbonImmutable $desde, CarbonImmutable $hasta): array
    {
        $inicio = $desde->startOfDay();
        $fin = $hasta->endOfDay();

        $pagos = Pago::query()->whereNull('cancelado_en')->whereBetween('pagado_en', [$inicio, $fin])
            ->get(['monto', 'metodo', 'pagado_en']);

        $ventas = Venta::query()->where('estado', EstadoVenta::Completada->value)->whereBetween('vendida_en', [$inicio, $fin])
            ->get(['id', 'total', 'vendida_en']);

        $pagosVenta = PagoVenta::query()->whereIn('venta_id', $ventas->pluck('id'))->get(['metodo', 'monto']);

        // Por día.
        $dias = [];

        foreach (CarbonPeriod::create($inicio, '1 day', $fin->startOfDay()) as $dia) {
            $dias[$dia->toDateString()] = ['fecha' => $dia->toDateString(), 'colegiaturas' => '0.00', 'ventas' => '0.00'];
        }

        foreach ($pagos as $p) {
            $clave = $p->pagado_en->toDateString();

            if (isset($dias[$clave])) {
                $dias[$clave]['colegiaturas'] = bcadd($dias[$clave]['colegiaturas'], (string) $p->monto, 2);
            }
        }

        foreach ($ventas as $v) {
            $clave = $v->vendida_en->toDateString();

            if (isset($dias[$clave])) {
                $dias[$clave]['ventas'] = bcadd($dias[$clave]['ventas'], (string) $v->total, 2);
            }
        }

        // Por método.
        $metodos = [];

        foreach (MetodoPago::cases() as $m) {
            $c = $pagos->where('metodo', $m)->reduce(fn (string $s, Pago $p): string => bcadd($s, (string) $p->monto, 2), '0.00');
            $v = $pagosVenta->where('metodo', $m)->reduce(fn (string $s, PagoVenta $p): string => bcadd($s, (string) $p->monto, 2), '0.00');

            if (bccomp($c, '0', 2) !== 0 || bccomp($v, '0', 2) !== 0) {
                $metodos[] = ['metodo' => $m->value, 'etiqueta' => $m->etiqueta(), 'colegiaturas' => $c, 'ventas' => $v, 'total' => bcadd($c, $v, 2)];
            }
        }

        $totalColegiaturas = $pagos->reduce(fn (string $s, Pago $p): string => bcadd($s, (string) $p->monto, 2), '0.00');
        $totalVentas = $ventas->reduce(fn (string $s, Venta $v): string => bcadd($s, (string) $v->total, 2), '0.00');

        return [
            'totales' => [
                'colegiaturas' => $totalColegiaturas,
                'ventas' => $totalVentas,
                'total' => bcadd($totalColegiaturas, $totalVentas, 2),
                'num_pagos' => $pagos->count(),
                'num_ventas' => $ventas->count(),
            ],
            'por_dia' => array_values($dias),
            'por_metodo' => $metodos,
        ];
    }
}
