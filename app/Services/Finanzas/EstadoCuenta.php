<?php

namespace App\Services\Finanzas;

use App\Enums\EstadoCargo;
use App\Models\Alumno;
use App\Models\AplicacionPago;
use App\Models\Cargo;
use App\Models\Pago;
use App\Models\Tutor;
use Illuminate\Support\Collection;

/**
 * Estado de cuenta de un alumno: cargos, pagos, saldo y la línea de
 * movimientos con saldo acumulado. Lo usan la pantalla y el PDF.
 */
class EstadoCuenta
{
    /**
     * @return array<string, mixed>
     */
    public function de(Alumno $alumno): array
    {
        $alumno->loadMissing(['inscripcionActual.grupo.grado', 'tutores']);

        $cargos = Cargo::query()
            ->where('alumno_id', $alumno->id)
            ->with('concepto:id,nombre,tipo')
            ->orderBy('vence_en')
            ->orderBy('id')
            ->get();

        $pagos = Pago::query()
            ->where('alumno_id', $alumno->id)
            ->with(['aplicaciones.cargo:id,descripcion', 'registrador:id,name,apellidos'])
            ->orderBy('pagado_en')
            ->orderBy('id')
            ->get();

        $hoy = today();
        $resumen = ['cargado' => '0.00', 'descuentos' => '0.00', 'recargos' => '0.00', 'pagado' => '0.00', 'saldo' => '0.00', 'vencido' => '0.00'];

        foreach ($cargos as $cargo) {
            if ($cargo->estado === EstadoCargo::Cancelado) {
                continue;
            }

            $resumen['cargado'] = bcadd($resumen['cargado'], (string) $cargo->monto, 2);
            $resumen['descuentos'] = bcadd($resumen['descuentos'], (string) $cargo->descuento, 2);
            $resumen['recargos'] = bcadd($resumen['recargos'], (string) $cargo->recargo, 2);
            $resumen['pagado'] = bcadd($resumen['pagado'], (string) $cargo->pagado, 2);
            $resumen['saldo'] = bcadd($resumen['saldo'], $cargo->saldo(), 2);

            if ($cargo->vence_en->lt($hoy) && bccomp($cargo->saldo(), '0', 2) > 0) {
                $resumen['vencido'] = bcadd($resumen['vencido'], $cargo->saldo(), 2);
            }
        }

        $responsable = $alumno->tutores->first(fn (Tutor $t): bool => (bool) $t->pivot->getAttribute('responsable_pago')) ?? $alumno->tutores->first();
        $grupo = $alumno->inscripcionActual?->grupo;

        return [
            'alumno' => [
                'id' => $alumno->id,
                'nombre' => $alumno->nombreCompleto(),
                'matricula' => $alumno->matricula,
                'estatus' => $alumno->estatus->value,
                'estatus_etiqueta' => $alumno->estatus->etiqueta(),
                'grupo' => $grupo ? sprintf('%s %s', $grupo->grado->nombreCompleto(), $grupo->nombre) : null,
                'responsable' => $responsable?->nombreCompleto(),
            ],
            'resumen' => $resumen,
            'cargos' => $cargos->map(fn (Cargo $c): array => $this->cargo($c))->reverse()->values()->all(),
            'pagos' => $pagos->map(fn (Pago $p): array => $this->pago($p))->reverse()->values()->all(),
            'movimientos' => $this->movimientos($cargos, $pagos),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function cargo(Cargo $cargo): array
    {
        return [
            'id' => $cargo->id,
            'descripcion' => $cargo->descripcion,
            'concepto' => $cargo->concepto?->nombre,
            'periodo' => $cargo->periodo,
            'monto' => (string) $cargo->monto,
            'descuento' => (string) $cargo->descuento,
            'recargo' => (string) $cargo->recargo,
            'total' => $cargo->total(),
            'pagado' => (string) $cargo->pagado,
            'saldo' => $cargo->estado === EstadoCargo::Cancelado ? '0.00' : $cargo->saldo(),
            'vence_en' => $cargo->vence_en->toDateString(),
            'estado' => $cargo->estado->value,
            'estado_etiqueta' => $cargo->estado->etiqueta(),
            'motivo_cancelacion' => $cargo->motivo_cancelacion,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function pago(Pago $pago): array
    {
        return [
            'id' => $pago->id,
            'folio' => $pago->folio,
            'monto' => (string) $pago->monto,
            'metodo' => $pago->metodo->value,
            'metodo_etiqueta' => $pago->metodo->etiqueta(),
            'referencia' => $pago->referencia,
            'pagado_en' => $pago->pagado_en->toIso8601String(),
            'cancelado' => $pago->cancelado(),
            'motivo_cancelacion' => $pago->motivo_cancelacion,
            'registrado_por' => $pago->registrador?->nombreCompleto(),
            'aplicaciones' => $pago->aplicaciones->map(fn (AplicacionPago $a): array => [
                'cargo' => $a->cargo?->descripcion,
                'monto' => (string) $a->monto,
            ])->all(),
        ];
    }

    /**
     * Cargos (al vencer) y pagos (al registrarse) en orden cronológico con el
     * saldo acumulado; se entregan del más reciente al más antiguo.
     *
     * @param  Collection<int, Cargo>  $cargos
     * @param  Collection<int, Pago>  $pagos
     * @return list<array<string, mixed>>
     */
    private function movimientos($cargos, $pagos): array
    {
        $eventos = [];

        foreach ($cargos as $cargo) {
            $eventos[] = [
                'tipo' => $cargo->estado === EstadoCargo::Cancelado ? 'cargo_cancelado' : 'cargo',
                'fecha' => $cargo->vence_en->toDateString(),
                'orden' => $cargo->vence_en->format('Y-m-d').' 00:00:00',
                'descripcion' => $cargo->descripcion,
                'importe' => $cargo->total(),
                'detalle' => $cargo->estado === EstadoCargo::Cancelado ? $cargo->motivo_cancelacion : null,
            ];
        }

        foreach ($pagos as $pago) {
            $eventos[] = [
                'tipo' => $pago->cancelado() ? 'pago_cancelado' : 'pago',
                'fecha' => $pago->pagado_en->toIso8601String(),
                'orden' => $pago->pagado_en->format('Y-m-d H:i:s'),
                'descripcion' => sprintf('Pago %s (%s)', $pago->folio, mb_strtolower($pago->metodo->etiqueta())),
                'importe' => (string) $pago->monto,
                'detalle' => $pago->cancelado() ? $pago->motivo_cancelacion : $pago->referencia,
                'pago_id' => $pago->id,
            ];
        }

        usort($eventos, fn (array $a, array $b): int => [$a['orden'], $a['tipo'] === 'pago' ? 1 : 0] <=> [$b['orden'], $b['tipo'] === 'pago' ? 1 : 0]);

        $saldo = '0.00';

        foreach ($eventos as &$evento) {
            if ($evento['tipo'] === 'cargo') {
                $saldo = bcadd($saldo, $evento['importe'], 2);
            } elseif ($evento['tipo'] === 'pago') {
                $saldo = bcsub($saldo, $evento['importe'], 2);
            }

            $evento['saldo'] = $saldo;
            unset($evento['orden']);
        }
        unset($evento);

        return array_reverse($eventos);
    }
}
