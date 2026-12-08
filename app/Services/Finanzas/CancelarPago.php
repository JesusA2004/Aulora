<?php

namespace App\Services\Finanzas;

use App\Models\Cargo;
use App\Models\Pago;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Cancela un pago: revierte lo aplicado a cada cargo y deja constancia de
 * quién, cuándo y por qué. El pago y sus aplicaciones nunca se borran.
 */
class CancelarPago
{
    public function __construct(private readonly CacheFinanzas $cache) {}

    public function ejecutar(Pago $pago, string $motivo, User $usuario): Pago
    {
        $pago = DB::transaction(function () use ($pago, $motivo, $usuario): Pago {
            /** @var Pago $pago */
            $pago = Pago::query()->whereKey($pago->id)->lockForUpdate()->firstOrFail();

            if ($pago->cancelado()) {
                throw ValidationException::withMessages(['motivo' => 'Este pago ya estaba cancelado.']);
            }

            $aplicaciones = $pago->aplicaciones()->get();
            $cargos = Cargo::query()
                ->whereIn('id', $aplicaciones->pluck('cargo_id'))
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            foreach ($aplicaciones as $aplicacion) {
                /** @var Cargo|null $cargo */
                $cargo = $cargos->get($aplicacion->cargo_id);

                if ($cargo === null) {
                    continue;
                }

                $pagado = bcsub((string) $cargo->pagado, (string) $aplicacion->monto, 2);
                $cargo->pagado = bccomp($pagado, '0', 2) < 0 ? '0.00' : $pagado;
                $cargo->estado = EstadoDeCargo::calcular($cargo);
                $cargo->save();
            }

            $pago->forceFill([
                'cancelado_en' => now(),
                'motivo_cancelacion' => $motivo,
                'cancelado_por' => $usuario->id,
            ])->save();

            activity('finanzas')
                ->performedOn($pago)
                ->causedBy($usuario)
                ->event('pago_cancelado')
                ->withProperties(['folio' => $pago->folio, 'monto' => (string) $pago->monto, 'motivo' => $motivo])
                ->log(sprintf('Canceló el pago %s', $pago->folio));

            return $pago;
        });

        $this->cache->invalidar();

        return $pago;
    }
}
