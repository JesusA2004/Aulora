<?php

namespace App\Services\Caja;

use App\Enums\EstadoTurnoCaja;
use App\Enums\EstadoVenta;
use App\Enums\MetodoPago;
use App\Models\CobroCaja;
use App\Models\PagoVenta;
use App\Models\TurnoCaja;
use App\Models\User;
use App\Models\Venta;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Apertura, resumen y corte de un turno de caja.
 */
class GestionTurnos
{
    public function abrir(User $usuario, string $fondoInicial, ?string $notas = null): TurnoCaja
    {
        return DB::transaction(function () use ($usuario, $fondoInicial, $notas): TurnoCaja {
            User::query()->whereKey($usuario->id)->lockForUpdate()->first();

            if (TurnoCaja::abiertoDe($usuario) !== null) {
                throw ValidationException::withMessages(['fondo_inicial' => 'Ya tienes un turno abierto. Ciérralo antes de abrir otro.']);
            }

            $turno = TurnoCaja::query()->create([
                'user_id' => $usuario->id,
                'abierto_en' => now(),
                'fondo_inicial' => $fondoInicial,
                'notas' => $notas,
                'estado' => EstadoTurnoCaja::Abierto,
            ]);

            activity('caja')->performedOn($turno)->causedBy($usuario)->event('turno_abierto')
                ->withProperties(['fondo_inicial' => $fondoInicial])
                ->log(sprintf('Abrió turno de caja con fondo de %s', $fondoInicial));

            return $turno;
        });
    }

    /**
     * Esperado por método: ventas completadas + colegiaturas vigentes cobradas
     * en el turno. El efectivo esperado incluye el fondo inicial.
     *
     * @return array<string, mixed>
     */
    public function resumen(TurnoCaja $turno): array
    {
        $ventas = PagoVenta::query()
            ->join('ventas', 'ventas.id', '=', 'pagos_venta.venta_id')
            ->where('ventas.turno_caja_id', $turno->id)
            ->where('ventas.estado', EstadoVenta::Completada->value)
            ->groupBy('pagos_venta.metodo')
            ->selectRaw('pagos_venta.metodo as metodo, SUM(pagos_venta.monto) as total')
            ->pluck('total', 'metodo');

        $colegiaturas = CobroCaja::query()
            ->join('pagos', 'pagos.id', '=', 'cobros_caja.pago_id')
            ->where('cobros_caja.turno_caja_id', $turno->id)
            ->whereNull('pagos.cancelado_en')
            ->groupBy('pagos.metodo')
            ->selectRaw('pagos.metodo as metodo, SUM(pagos.monto) as total')
            ->pluck('total', 'metodo');

        $porMetodo = [];
        $totalVentas = '0.00';
        $totalColegiaturas = '0.00';

        foreach (MetodoPago::cases() as $metodo) {
            $v = bcadd((string) ($ventas[$metodo->value] ?? '0'), '0', 2);
            $c = bcadd((string) ($colegiaturas[$metodo->value] ?? '0'), '0', 2);

            if (bccomp($v, '0', 2) === 0 && bccomp($c, '0', 2) === 0 && $metodo !== MetodoPago::Efectivo) {
                continue;
            }

            $porMetodo[] = ['metodo' => $metodo->value, 'etiqueta' => $metodo->etiqueta(), 'ventas' => $v, 'colegiaturas' => $c, 'total' => bcadd($v, $c, 2)];
            $totalVentas = bcadd($totalVentas, $v, 2);
            $totalColegiaturas = bcadd($totalColegiaturas, $c, 2);
        }

        $efectivo = collect($porMetodo)->firstWhere('metodo', MetodoPago::Efectivo->value);
        $conteo = Venta::query()->where('turno_caja_id', $turno->id)
            ->selectRaw('estado, COUNT(*) as n')->groupBy('estado')->pluck('n', 'estado');

        return [
            'fondo_inicial' => (string) $turno->fondo_inicial,
            'por_metodo' => $porMetodo,
            'efectivo_esperado' => bcadd((string) $turno->fondo_inicial, $efectivo['total'] ?? '0.00', 2),
            'total_ventas' => $totalVentas,
            'total_colegiaturas' => $totalColegiaturas,
            'total' => bcadd($totalVentas, $totalColegiaturas, 2),
            'ventas' => (int) ($conteo[EstadoVenta::Completada->value] ?? 0),
            'ventas_canceladas' => (int) ($conteo[EstadoVenta::Cancelada->value] ?? 0),
            'cobros' => CobroCaja::query()->where('turno_caja_id', $turno->id)->distinct()->count('cargo_id'),
        ];
    }

    public function cerrar(TurnoCaja $turno, string $efectivoContado, ?string $notas, User $usuario): TurnoCaja
    {
        return DB::transaction(function () use ($turno, $efectivoContado, $notas, $usuario): TurnoCaja {
            /** @var TurnoCaja $bloqueado */
            $bloqueado = TurnoCaja::query()->whereKey($turno->id)->lockForUpdate()->firstOrFail();

            if (! $bloqueado->abierto()) {
                throw ValidationException::withMessages(['efectivo_contado' => 'Este turno ya está cerrado.']);
            }

            $resumen = $this->resumen($bloqueado);
            $esperado = collect($resumen['por_metodo'])->mapWithKeys(fn (array $m): array => [$m['metodo'] => $m['total']])->all();
            $esperado['efectivo_en_caja'] = $resumen['efectivo_esperado'];
            $diferencia = bcsub($efectivoContado, $resumen['efectivo_esperado'], 2);

            $bloqueado->fill([
                'cerrado_en' => now(),
                'cerrado_por' => $usuario->id,
                'efectivo_contado' => $efectivoContado,
                'esperado_por_metodo' => $esperado,
                'diferencia' => $diferencia,
                'notas' => trim(implode("\n", array_filter([$bloqueado->notas, $notas]))) ?: null,
                'estado' => EstadoTurnoCaja::Cerrado,
            ])->save();

            activity('caja')->performedOn($bloqueado)->causedBy($usuario)->event('turno_cerrado')
                ->withProperties(['esperado' => $esperado, 'contado' => $efectivoContado, 'diferencia' => $diferencia])
                ->log(sprintf('Cerró el turno de caja #%d (diferencia %s)', $bloqueado->id, $diferencia));

            return $bloqueado;
        });
    }
}
