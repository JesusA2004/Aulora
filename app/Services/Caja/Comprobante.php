<?php

namespace App\Services\Caja;

use App\Enums\MetodoPago;
use App\Models\CobroCaja;
use App\Models\PagoVenta;
use App\Models\Venta;
use Illuminate\Support\Collection;

/**
 * Comprobante único de una operación de caja: la venta de productos y las
 * colegiaturas cobradas con el mismo ticket (misma clave).
 */
class Comprobante
{
    public function __construct(private readonly DatosCargo $datosCargo) {}

    public function existe(string $clave): bool
    {
        return Venta::query()->where('clave_idempotencia', $clave)->exists()
            || CobroCaja::query()->where('clave_operacion', $clave)->exists();
    }

    /**
     * @return array<string, mixed>
     */
    public function de(string $clave): array
    {
        $venta = Venta::query()->with(['detalles', 'pagos', 'alumno', 'usuario', 'turno'])->where('clave_idempotencia', $clave)->first();

        /** @var Collection<int, CobroCaja> $cobros */
        $cobros = CobroCaja::query()->with(['pago.registrador', 'cargo.alumno', 'cargo.concepto', 'turno'])->where('clave_operacion', $clave)->orderBy('id')->get();

        abort_if($venta === null && $cobros->isEmpty(), 404);

        // Colegiaturas agrupadas por cargo (un cargo puede pagarse con varios métodos).
        $cargos = $cobros->filter(fn (CobroCaja $c): bool => $c->cargo !== null)->pluck('cargo')->unique('id')->values();
        $this->datosCargo->precargar($cargos);
        $colegiaturas = $cargos->map(function ($cargo) use ($cobros): array {
            $propios = $cobros->where('cargo_id', $cargo->id);

            return [
                ...$this->datosCargo->de($cargo),
                'importe' => $propios->reduce(fn (string $s, CobroCaja $c): string => bcadd($s, (string) $c->pago->monto, 2), '0.00'),
                'folios' => $propios->map(fn (CobroCaja $c): string => $c->pago->folio)->values()->all(),
                'cancelado' => $propios->contains(fn (CobroCaja $c): bool => $c->pago->cancelado()),
            ];
        })->values();

        // Totales por método (venta + colegiaturas).
        $metodos = [];

        foreach ($venta?->pagos ?? [] as $p) {
            /** @var PagoVenta $p */
            $metodos[$p->metodo->value] = bcadd($metodos[$p->metodo->value] ?? '0.00', (string) $p->monto, 2);
        }

        foreach ($cobros as $c) {
            $metodos[$c->pago->metodo->value] = bcadd($metodos[$c->pago->metodo->value] ?? '0.00', (string) $c->pago->monto, 2);
        }

        $efectivo = $venta?->pagos->first(fn (PagoVenta $p): bool => $p->recibido !== null);
        $totalColegiaturas = $colegiaturas->reduce(fn (string $s, array $c): string => bcadd($s, $c['importe'], 2), '0.00');
        $totalVenta = $venta ? (string) $venta->total : '0.00';
        $primerCobro = $cobros->first();
        $fecha = $venta?->vendida_en ?? $primerCobro?->pago->pagado_en;
        $cajero = $venta?->usuario ?? $primerCobro?->pago->registrador;

        return [
            'clave' => $clave,
            'fecha' => $fecha?->toIso8601String(),
            'cajero' => $cajero?->nombreCompleto(),
            'turno_id' => $venta?->turno_caja_id ?? $primerCobro?->turno_caja_id,
            'venta' => $venta ? [
                'id' => $venta->id,
                'folio' => $venta->folio,
                'estado' => $venta->estado->value,
                'cancelada' => $venta->cancelada(),
                'motivo_cancelacion' => $venta->motivo_cancelacion,
                'cliente' => $venta->cliente(),
                'subtotal' => (string) $venta->subtotal,
                'descuento' => (string) $venta->descuento,
                'total' => (string) $venta->total,
                'detalles' => $venta->detalles->map(fn ($d): array => [
                    'descripcion' => $d->descripcion,
                    'cantidad' => $d->cantidad,
                    'precio_unitario' => (string) $d->precio_unitario,
                    'descuento' => (string) $d->descuento,
                    'importe' => (string) $d->importe,
                ])->all(),
            ] : null,
            'colegiaturas' => $colegiaturas->all(),
            'metodos' => collect($metodos)->map(fn (string $monto, string $metodo): array => [
                'metodo' => $metodo,
                'etiqueta' => MetodoPago::from($metodo)->etiqueta(),
                'monto' => $monto,
            ])->values()->all(),
            'referencias' => collect($venta?->pagos ?? [])->pluck('referencia')
                ->merge($cobros->map(fn (CobroCaja $c): ?string => $c->pago->referencia))
                ->filter()->unique()->values()->all(),
            'recibido' => $efectivo?->recibido !== null ? (string) $efectivo->recibido : null,
            'cambio' => $efectivo ? (string) $efectivo->cambio : '0.00',
            'total_venta' => $totalVenta,
            'total_colegiaturas' => $totalColegiaturas,
            'total' => bcadd($totalVenta, $totalColegiaturas, 2),
        ];
    }
}
