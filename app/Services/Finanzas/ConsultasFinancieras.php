<?php

namespace App\Services\Finanzas;

use App\Enums\EstadoCargo;
use App\Enums\EstatusAlumno;
use App\Models\Alumno;
use App\Models\Cargo;
use App\Models\Pago;
use App\Support\Tenancy\InstitucionActual;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Agregados financieros de la institución activa calculados en SQL (sumas y
 * agrupaciones), para que la cobranza y el tablero respondan rápido con miles
 * de cargos. Importes como string con dos decimales.
 */
class ConsultasFinancieras
{
    public const SALDO = '(cargos.monto - cargos.descuento + cargos.recargo - cargos.pagado)';

    public const TOTAL = '(cargos.monto - cargos.descuento + cargos.recargo)';

    private ?bool $hayVentas = null;

    public function __construct(private readonly InstitucionActual $contexto) {}

    /**
     * ¿Existe el punto de venta (tabla `ventas`)? Se consulta una vez por instancia.
     */
    public function hayVentas(): bool
    {
        return $this->hayVentas ??= Schema::hasTable('ventas');
    }

    /**
     * Ventas completadas del punto de venta de la institución activa.
     */
    private function ventas(): ?QueryBuilder
    {
        if (! $this->hayVentas() || $this->contexto->id() === null) {
            return null;
        }

        return DB::table('ventas')
            ->where('ventas.institucion_id', $this->contexto->id())
            ->where('ventas.estado', 'completada');
    }

    /**
     * @return array{total: string, ventas: int}
     */
    public function ventasEnPeriodo(CarbonImmutable $desde, CarbonImmutable $hasta): array
    {
        $consulta = $this->ventas();

        if ($consulta === null) {
            return ['total' => '0.00', 'ventas' => 0];
        }

        $fila = $consulta->whereBetween('ventas.created_at', [$desde->startOfDay(), $hasta->endOfDay()])
            ->selectRaw('COALESCE(SUM(total), 0) as total, COUNT(*) as ventas')
            ->first();

        return ['total' => $this->importe($fila->total ?? 0), 'ventas' => (int) ($fila->ventas ?? 0)];
    }

    /**
     * @return Builder<Cargo>
     */
    public function cargosConSaldo(): Builder
    {
        return Cargo::query()->whereIn('cargos.estado', EstadoDeCargo::conSaldo());
    }

    /**
     * @return Builder<Cargo>
     */
    public function cargosVencidos(?CarbonImmutable $hoy = null): Builder
    {
        return $this->cargosConSaldo()->where('cargos.vence_en', '<', ($hoy ?? CarbonImmutable::today())->toDateString());
    }

    /**
     * @return Builder<Pago>
     */
    public function pagosVigentes(): Builder
    {
        return Pago::query()->whereNull('pagos.cancelado_en');
    }

    /**
     * @return array{total: string, pagos: int}
     */
    public function recaudacion(CarbonImmutable $desde, CarbonImmutable $hasta): array
    {
        $fila = $this->pagosVigentes()
            ->whereBetween('pagado_en', [$desde->startOfDay(), $hasta->endOfDay()])
            ->selectRaw('COALESCE(SUM(monto), 0) as total, COUNT(*) as pagos')
            ->toBase()
            ->first();

        return ['total' => $this->importe($fila->total ?? 0), 'pagos' => (int) ($fila->pagos ?? 0)];
    }

    /**
     * Emitido (cargos que vencen en el periodo) frente a lo cobrado de esos cargos.
     *
     * @return array{emitido: string, cobrado: string, cargos: int}
     */
    public function emitidoEnPeriodo(CarbonImmutable $desde, CarbonImmutable $hasta): array
    {
        $fila = Cargo::query()
            ->where('cargos.estado', '!=', EstadoCargo::Cancelado->value)
            ->whereBetween('cargos.vence_en', [$desde->toDateString(), $hasta->toDateString()])
            ->selectRaw('COALESCE(SUM('.self::TOTAL.'), 0) as emitido, COALESCE(SUM(cargos.pagado), 0) as cobrado, COUNT(*) as cargos')
            ->toBase()
            ->first();

        return [
            'emitido' => $this->importe($fila->emitido ?? 0),
            'cobrado' => $this->importe($fila->cobrado ?? 0),
            'cargos' => (int) ($fila->cargos ?? 0),
        ];
    }

    /**
     * Recaudación y emisión por mes entre dos fechas (meses sin movimiento en cero).
     *
     * @return list<array{mes: string, recaudado: float, ventas: float, emitido: float}>
     */
    public function serieMensual(CarbonImmutable $desde, CarbonImmutable $hasta): array
    {
        $desde = $desde->startOfMonth();
        $hasta = $hasta->endOfMonth();
        $mesPago = $this->expresionMes('pagado_en');
        $mesCargo = $this->expresionMes('cargos.vence_en');

        $recaudado = $this->pagosVigentes()
            ->whereBetween('pagado_en', [$desde, $hasta])
            ->selectRaw("{$mesPago} as mes, SUM(monto) as total")
            ->groupByRaw($mesPago)
            ->toBase()
            ->pluck('total', 'mes');

        $emitido = Cargo::query()
            ->where('cargos.estado', '!=', EstadoCargo::Cancelado->value)
            ->whereBetween('cargos.vence_en', [$desde->toDateString(), $hasta->toDateString()])
            ->selectRaw("{$mesCargo} as mes, SUM(".self::TOTAL.') as total')
            ->groupByRaw($mesCargo)
            ->toBase()
            ->pluck('total', 'mes');

        $mesVenta = $this->expresionMes('ventas.created_at');
        $ventas = $this->ventas()?->whereBetween('ventas.created_at', [$desde, $hasta])
            ->selectRaw("{$mesVenta} as mes, SUM(total) as total")
            ->groupByRaw($mesVenta)
            ->pluck('total', 'mes') ?? collect();

        $serie = [];

        for ($mes = $desde; $mes->lte($hasta); $mes = $mes->addMonth()) {
            $clave = $mes->format('Y-m');
            $serie[] = [
                'mes' => $clave,
                'recaudado' => round((float) ($recaudado[$clave] ?? 0), 2),
                'ventas' => round((float) ($ventas[$clave] ?? 0), 2),
                'emitido' => round((float) ($emitido[$clave] ?? 0), 2),
            ];
        }

        return $serie;
    }

    /**
     * Cartera vencida por antigüedad (días desde el vencimiento).
     *
     * @return array{total: string, cargos: int, alumnos: int, tramos: list<array{clave: string, etiqueta: string, total: string, cargos: int}>}
     */
    public function carteraPorAntiguedad(?CarbonImmutable $hoy = null): array
    {
        $hoy ??= CarbonImmutable::today();
        $d30 = $hoy->subDays(30)->toDateString();
        $d60 = $hoy->subDays(60)->toDateString();
        $d90 = $hoy->subDays(90)->toDateString();

        $filas = $this->cargosVencidos($hoy)
            ->selectRaw(
                'CASE WHEN cargos.vence_en >= ? THEN ? WHEN cargos.vence_en >= ? THEN ? WHEN cargos.vence_en >= ? THEN ? ELSE ? END as tramo, SUM('.self::SALDO.') as total, COUNT(*) as cargos',
                [$d30, 'd30', $d60, 'd60', $d90, 'd90', 'd90mas'],
            )
            ->groupBy('tramo')
            ->toBase()
            ->get()
            ->keyBy('tramo');

        $etiquetas = ['d30' => '1 a 30 días', 'd60' => '31 a 60 días', 'd90' => '61 a 90 días', 'd90mas' => 'Más de 90 días'];
        $tramos = [];
        $total = '0.00';
        $cargos = 0;

        foreach ($etiquetas as $clave => $etiqueta) {
            $fila = $filas->get($clave);
            $importe = $this->importe($fila->total ?? 0);
            $tramos[] = ['clave' => $clave, 'etiqueta' => $etiqueta, 'total' => $importe, 'cargos' => (int) ($fila->cargos ?? 0)];
            $total = bcadd($total, $importe, 2);
            $cargos += (int) ($fila->cargos ?? 0);
        }

        $alumnos = (int) $this->cargosVencidos($hoy)->distinct()->count('cargos.alumno_id');

        return ['total' => $total, 'cargos' => $cargos, 'alumnos' => $alumnos, 'tramos' => $tramos];
    }

    /**
     * Alumnos activos sin saldo vencido frente al total de activos.
     *
     * @return array{activos: int, conAdeudo: int, alCorriente: int}
     */
    public function alumnosAlCorriente(?CarbonImmutable $hoy = null): array
    {
        $activos = Alumno::query()->where('estatus', EstatusAlumno::Activo->value)->count();
        $conAdeudo = (int) $this->cargosVencidos($hoy)
            ->whereIn('cargos.alumno_id', Alumno::query()->where('estatus', EstatusAlumno::Activo->value)->select('id'))
            ->distinct()
            ->count('cargos.alumno_id');

        return ['activos' => $activos, 'conAdeudo' => $conAdeudo, 'alCorriente' => max(0, $activos - $conAdeudo)];
    }

    /**
     * Vencimientos de los próximos días agrupados por fecha.
     *
     * @return array{total: string, cargos: int, dias: list<array{fecha: string, total: string, cargos: int}>}
     */
    public function proximosVencimientos(int $dias = 14, ?CarbonImmutable $hoy = null): array
    {
        $hoy ??= CarbonImmutable::today();

        $filas = $this->cargosConSaldo()
            ->whereBetween('cargos.vence_en', [$hoy->toDateString(), $hoy->addDays($dias)->toDateString()])
            ->selectRaw('cargos.vence_en as fecha, SUM('.self::SALDO.') as total, COUNT(*) as cargos')
            ->groupBy('cargos.vence_en')
            ->orderBy('cargos.vence_en')
            ->toBase()
            ->get();

        $total = '0.00';
        $cargos = 0;
        $lista = [];

        foreach ($filas as $fila) {
            $importe = $this->importe($fila->total);
            $lista[] = ['fecha' => substr((string) $fila->fecha, 0, 10), 'total' => $importe, 'cargos' => (int) $fila->cargos];
            $total = bcadd($total, $importe, 2);
            $cargos += (int) $fila->cargos;
        }

        return ['total' => $total, 'cargos' => $cargos, 'dias' => $lista];
    }

    /**
     * Expresión SQL «AAAA-MM» de una columna de fecha según el motor.
     */
    public function expresionMes(string $columna): string
    {
        return match (DB::connection()->getDriverName()) {
            'sqlite' => "strftime('%Y-%m', {$columna})",
            'pgsql' => "to_char({$columna}, 'YYYY-MM')",
            default => "DATE_FORMAT({$columna}, '%Y-%m')",
        };
    }

    public function importe(mixed $valor): string
    {
        if (! is_numeric($valor)) {
            return '0.00';
        }

        // SQLite devuelve floats; se normalizan sin notación científica antes de bcmath.
        return Importe::redondear(number_format((float) $valor, 6, '.', ''));
    }
}
