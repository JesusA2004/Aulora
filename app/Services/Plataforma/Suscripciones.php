<?php

namespace App\Services\Plataforma;

use App\Enums\EstadoSuscripcion;
use App\Enums\MetodoPago;
use App\Models\Institucion;
use App\Models\PagoSuscripcion;
use App\Services\Administracion\Bitacora;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Pagos manuales de la suscripción a Aulora. Cada pago cubre N meses a
 * partir del día siguiente a la vigencia actual (o de la fecha de pago si
 * ya venció) y extiende `vigente_hasta`. Vencer no suspende: solo avisa.
 */
class Suscripciones
{
    /**
     * @param  array{monto: float|int|string, metodo: string, meses: int, fecha_pago?: string|null, referencia?: string|null, notas?: string|null}  $datos
     */
    public function registrarPago(Institucion $institucion, array $datos, ?int $registradoPor): PagoSuscripcion
    {
        return DB::transaction(function () use ($institucion, $datos, $registradoPor): PagoSuscripcion {
            $institucion = Institucion::query()->lockForUpdate()->findOrFail($institucion->id);
            $fechaPago = CarbonImmutable::parse($datos['fecha_pago'] ?? today())->startOfDay();
            [$inicio, $fin] = $this->periodo($institucion->vigente_hasta, $fechaPago, (int) $datos['meses']);
            $anterior = $institucion->vigente_hasta?->toDateString();

            $pago = $institucion->pagosSuscripcion()->create([
                'monto' => $datos['monto'],
                'metodo' => MetodoPago::from($datos['metodo']),
                'fecha_pago' => $fechaPago,
                'meses' => (int) $datos['meses'],
                'periodo_inicio' => $inicio,
                'periodo_fin' => $fin,
                'referencia' => $datos['referencia'] ?? null,
                'notas' => $datos['notas'] ?? null,
                'registrado_por' => $registradoPor,
            ]);

            $institucion->forceFill(['vigente_hasta' => $fin])->save();

            Bitacora::registrar('suscripcion', sprintf(
                'Registró pago de suscripción de %s: $%s en %s, %d %s (hasta %s)',
                $institucion->nombre,
                number_format((float) $pago->monto, 2),
                mb_strtolower($pago->metodo->etiqueta()),
                $pago->meses,
                $pago->meses === 1 ? 'mes' : 'meses',
                $fin->format('d/m/Y'),
            ), $institucion, 'pago', [
                'attributes' => ['vigente_hasta' => $fin->toDateString()],
                'old' => ['vigente_hasta' => $anterior],
            ], ['pago_id' => $pago->id, 'monto' => (string) $pago->monto, 'metodo' => $pago->metodo->value]);

            return $pago;
        });
    }

    /**
     * Cancela un pago (no se borra). La vigencia pasa a ser el fin del
     * último periodo que siga cubierto por un pago no cancelado.
     */
    public function cancelarPago(PagoSuscripcion $pago, string $motivo, ?int $canceladoPor): void
    {
        if ($pago->estaCancelado()) {
            throw ValidationException::withMessages(['motivo' => 'Ese pago ya estaba cancelado.']);
        }

        DB::transaction(function () use ($pago, $motivo, $canceladoPor): void {
            $institucion = Institucion::query()->lockForUpdate()->findOrFail($pago->institucion_id);
            $anterior = $institucion->vigente_hasta?->toDateString();

            $pago->forceFill([
                'cancelado_en' => now(),
                'cancelado_por' => $canceladoPor,
                'motivo_cancelacion' => $motivo,
            ])->save();

            $fin = $institucion->pagosSuscripcion()->vigentes()->max('periodo_fin');
            $institucion->forceFill(['vigente_hasta' => $fin])->save();

            Bitacora::registrar('suscripcion', sprintf(
                'Canceló pago de suscripción de %s ($%s del %s)',
                $institucion->nombre,
                number_format((float) $pago->monto, 2),
                $pago->fecha_pago->format('d/m/Y'),
            ), $institucion, 'pago_cancelado', [
                'attributes' => ['vigente_hasta' => $institucion->vigente_hasta?->toDateString()],
                'old' => ['vigente_hasta' => $anterior],
            ], ['pago_id' => $pago->id, 'motivo' => $motivo]);
        });
    }

    /**
     * Periodo que cubre un pago: empieza el día siguiente a la vigencia si
     * sigue al corriente en la fecha de pago; si ya venció (o no hay), en la
     * fecha de pago.
     *
     * @return array{0: CarbonImmutable, 1: CarbonImmutable}
     */
    public function periodo(?CarbonInterface $vigenteHasta, CarbonInterface $fechaPago, int $meses): array
    {
        $vigencia = $vigenteHasta !== null ? CarbonImmutable::parse($vigenteHasta)->startOfDay() : null;
        $pago = CarbonImmutable::parse($fechaPago)->startOfDay();
        $inicio = $vigencia !== null && $vigencia->gte($pago) ? $vigencia->addDay() : $pago;

        return [$inicio, $inicio->addMonthsNoOverflow($meses)->subDay()];
    }

    /**
     * Datos de la suscripción para la interfaz.
     *
     * @return array{estado: string, etiqueta: string, vigente_hasta: string|null, dias: int|null}
     */
    public static function resumen(Institucion $institucion): array
    {
        $estado = $institucion->estadoSuscripcion();

        return [
            'estado' => $estado->value,
            'etiqueta' => $estado->etiqueta(),
            'vigente_hasta' => $institucion->vigente_hasta?->toDateString(),
            'dias' => $institucion->vigente_hasta !== null ? EstadoSuscripcion::diasRestantes($institucion->vigente_hasta) : null,
        ];
    }
}
