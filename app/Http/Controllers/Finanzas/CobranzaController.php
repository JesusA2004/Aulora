<?php

namespace App\Http\Controllers\Finanzas;

use App\Http\Controllers\Controller;
use App\Models\Alumno;
use App\Models\Cargo;
use App\Services\Finanzas\CacheFinanzas;
use App\Services\Finanzas\ConsultasFinancieras;
use App\Services\Finanzas\FiltroAlumno;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Tablero de cobranza: el mes en curso, cartera vencida por antigüedad,
 * alumnos con adeudo y tendencia de ingresos.
 */
class CobranzaController extends Controller
{
    public function __invoke(Request $request, ConsultasFinancieras $consultas, CacheFinanzas $cache): Response
    {
        $hoy = CarbonImmutable::today();
        $buscar = trim((string) $request->query('buscar', ''));

        $resumen = $cache->recordar('cobranza', function () use ($consultas, $hoy): array {
            $inicioMes = $hoy->startOfMonth();
            $anterior = $inicioMes->subMonth();

            return [
                'mes' => [
                    'inicio' => $inicioMes->toDateString(),
                    'colegiaturas' => $consultas->recaudacion($inicioMes, $hoy),
                    'ventas' => $consultas->ventasEnPeriodo($inicioMes, $hoy),
                    // Mismo tramo del mes anterior (día 1 al día de hoy) para comparar parejo.
                    'anterior' => $consultas->recaudacion($anterior, $anterior->addDays(min($hoy->day, $anterior->daysInMonth) - 1)),
                    'ventasAnterior' => $consultas->ventasEnPeriodo($anterior, $anterior->addDays(min($hoy->day, $anterior->daysInMonth) - 1)),
                    'emision' => $consultas->emitidoEnPeriodo($inicioMes, $hoy->endOfMonth()),
                ],
                'cartera' => $consultas->carteraPorAntiguedad($hoy),
                'corriente' => $consultas->alumnosAlCorriente($hoy),
                'serie' => $consultas->serieMensual($hoy->subMonths(11), $hoy),
                'proximos' => $consultas->proximosVencimientos(14, $hoy),
                'hayVentas' => $consultas->hayVentas(),
            ];
        });

        $deudores = $consultas->cargosVencidos($hoy)
            ->when($buscar !== '', fn (Builder $q) => $q->whereHas('alumno', fn (Builder $a) => FiltroAlumno::aplicar($a, $buscar)))
            ->selectRaw('cargos.alumno_id, SUM('.ConsultasFinancieras::SALDO.') as saldo, COUNT(*) as cargos, MIN(cargos.vence_en) as desde')
            ->groupBy('cargos.alumno_id')
            ->orderByDesc('saldo')
            ->orderBy('cargos.alumno_id')
            ->paginate(15)
            ->withQueryString();

        $alumnos = Alumno::query()
            ->whereIn('id', collect($deudores->items())->pluck('alumno_id'))
            ->with('inscripcionActual.grupo.grado')
            ->get()
            ->keyBy('id');

        $deudores->through(function (Cargo $fila) use ($alumnos, $hoy): array {
            /** @var Alumno|null $alumno */
            $alumno = $alumnos->get($fila->alumno_id);
            $grupo = $alumno?->inscripcionActual?->grupo;
            $desde = CarbonImmutable::parse((string) $fila->getAttribute('desde'));

            return [
                'alumno' => [
                    'id' => $fila->alumno_id,
                    'nombre' => $alumno?->nombreCompleto() ?? 'Alumno eliminado',
                    'matricula' => $alumno?->matricula,
                    'grupo' => $grupo ? sprintf('%s %s', $grupo->grado->nombreCompleto(), $grupo->nombre) : null,
                ],
                'saldo' => round((float) $fila->getAttribute('saldo'), 2),
                'cargos' => (int) $fila->getAttribute('cargos'),
                'desde' => $desde->toDateString(),
                'dias' => (int) $desde->diffInDays($hoy),
            ];
        });

        return Inertia::render('finanzas/index', [
            ...$resumen,
            'deudores' => $deudores,
            'filtros' => ['buscar' => $buscar],
        ]);
    }
}
