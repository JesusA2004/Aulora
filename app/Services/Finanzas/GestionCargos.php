<?php

namespace App\Services\Finanzas;

use App\Enums\EstadoCargo;
use App\Enums\EstadoInscripcion;
use App\Enums\EstatusAlumno;
use App\Models\Alumno;
use App\Models\Beca;
use App\Models\Cargo;
use App\Models\CicloEscolar;
use App\Models\ConceptoCobro;
use App\Models\Inscripcion;
use App\Models\User;
use App\Support\Tenancy\InstitucionActual;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Altas y bajas de cargos: colegiaturas masivas (con becas como descuento),
 * cargos individuales, cancelación y recargos por vencimiento.
 */
class GestionCargos
{
    public function __construct(
        private readonly InstitucionActual $contexto,
        private readonly CacheFinanzas $cache,
    ) {}

    /**
     * Genera la colegiatura de un mes para los alumnos inscritos (activos) del
     * ciclo actual, filtrando por nivel o grupos. Los alumnos que ya tienen el
     * cargo de ese concepto y mes se omiten.
     *
     * @param  list<int>  $grupos
     * @return array{generados: int, omitidos: int, total: string}
     */
    public function generarColegiaturas(ConceptoCobro $concepto, string $periodo, string $venceEn, ?string $nivel, array $grupos, User $usuario): array
    {
        $ciclo = CicloEscolar::actual()
            ?? throw ValidationException::withMessages(['periodo' => 'No hay un ciclo escolar actual. Márcalo en Estructura académica.']);

        $alumnos = $this->alumnosInscritos($ciclo, $nivel, $grupos);

        if ($alumnos->isEmpty()) {
            throw ValidationException::withMessages(['nivel' => 'No hay alumnos inscritos activos con ese filtro.']);
        }

        $existentes = Cargo::query()
            ->where('concepto_cobro_id', $concepto->id)
            ->where('periodo', $periodo)
            ->whereIn('alumno_id', $alumnos)
            ->pluck('alumno_id')
            ->all();

        $pendientes = $alumnos->diff($existentes)->values();
        $becas = $this->becasPorAlumno($ciclo, $pendientes);

        $mes = CarbonImmutable::createFromFormat('!Y-m', $periodo)->locale('es');
        $descripcion = mb_substr(sprintf('%s %s', $concepto->nombre, $mes->translatedFormat('F Y')), 0, 160);
        $vence = CarbonImmutable::parse($venceEn)->startOfDay();
        $ahora = now();
        $total = '0.00';
        $filas = [];

        foreach ($pendientes as $alumnoId) {
            $monto = (string) $concepto->monto;
            $descuento = isset($becas[$alumnoId]) ? Importe::porcentaje($monto, $becas[$alumnoId]) : '0.00';
            $cargo = new Cargo(['monto' => $monto, 'descuento' => $descuento, 'recargo' => '0.00', 'pagado' => '0.00', 'vence_en' => $vence, 'estado' => EstadoCargo::Pendiente]);

            $filas[] = [
                'institucion_id' => $this->contexto->id(),
                'alumno_id' => $alumnoId,
                'concepto_cobro_id' => $concepto->id,
                'ciclo_escolar_id' => $ciclo->id,
                'descripcion' => $descripcion,
                'periodo' => $periodo,
                'monto' => $monto,
                'descuento' => $descuento,
                'recargo' => '0.00',
                'pagado' => '0.00',
                'vence_en' => $vence->toDateString(),
                'estado' => EstadoDeCargo::calcular($cargo)->value,
                'created_at' => $ahora,
                'updated_at' => $ahora,
            ];
            $total = bcadd($total, $cargo->total(), 2);
        }

        DB::transaction(function () use ($filas): void {
            foreach (array_chunk($filas, 500) as $lote) {
                Cargo::query()->insertOrIgnore($lote);
            }
        });

        activity('finanzas')
            ->causedBy($usuario)
            ->event('colegiaturas_generadas')
            ->withProperties([
                'concepto' => $concepto->nombre,
                'periodo' => $periodo,
                'nivel' => $nivel,
                'grupos' => $grupos,
                'generados' => count($filas),
                'omitidos' => count($existentes),
                'total' => $total,
            ])
            ->log(sprintf('Generó %d cargos de %s (%s)', count($filas), $concepto->nombre, $periodo));

        $this->cache->invalidar();

        return ['generados' => count($filas), 'omitidos' => count($existentes), 'total' => $total];
    }

    /**
     * @param  array{alumno_id: int, concepto_cobro_id: int, descripcion?: string|null, monto: string, descuento?: string|null, vence_en: string}  $datos
     */
    public function crearIndividual(array $datos, User $usuario): Cargo
    {
        /** @var ConceptoCobro $concepto */
        $concepto = ConceptoCobro::query()->findOrFail($datos['concepto_cobro_id']);
        $monto = bcadd((string) $datos['monto'], '0', 2);
        $descuento = bcadd((string) ($datos['descuento'] ?? '0'), '0', 2);

        if (bccomp($descuento, $monto, 2) > 0) {
            throw ValidationException::withMessages(['descuento' => 'El descuento no puede ser mayor que el monto.']);
        }

        $cargo = new Cargo([
            'alumno_id' => $datos['alumno_id'],
            'concepto_cobro_id' => $concepto->id,
            'ciclo_escolar_id' => CicloEscolar::actual()?->id,
            'descripcion' => filled($datos['descripcion'] ?? null) ? $datos['descripcion'] : $concepto->nombre,
            'monto' => $monto,
            'descuento' => $descuento,
            'recargo' => '0.00',
            'pagado' => '0.00',
            'vence_en' => CarbonImmutable::parse($datos['vence_en'])->startOfDay(),
            'estado' => EstadoCargo::Pendiente,
        ]);
        $cargo->estado = EstadoDeCargo::calcular($cargo);
        $cargo->save();

        activity('finanzas')
            ->performedOn($cargo)
            ->causedBy($usuario)
            ->event('cargo_creado')
            ->withProperties(['descripcion' => $cargo->descripcion, 'total' => $cargo->total(), 'alumno_id' => $cargo->alumno_id])
            ->log(sprintf('Creó el cargo «%s»', $cargo->descripcion));

        $this->cache->invalidar();

        return $cargo;
    }

    public function cancelar(Cargo $cargo, string $motivo, User $usuario): void
    {
        DB::transaction(function () use ($cargo, $motivo, $usuario): void {
            /** @var Cargo $cargo */
            $cargo = Cargo::query()->whereKey($cargo->id)->lockForUpdate()->firstOrFail();

            if ($cargo->estado === EstadoCargo::Cancelado) {
                throw ValidationException::withMessages(['motivo' => 'Este cargo ya estaba cancelado.']);
            }

            if (bccomp((string) $cargo->pagado, '0', 2) > 0) {
                throw ValidationException::withMessages(['motivo' => 'El cargo tiene pagos aplicados. Cancela primero esos pagos.']);
            }

            $cargo->forceFill([
                'estado' => EstadoCargo::Cancelado,
                'cancelado_en' => now(),
                'motivo_cancelacion' => $motivo,
            ])->save();

            activity('finanzas')
                ->performedOn($cargo)
                ->causedBy($usuario)
                ->event('cargo_cancelado')
                ->withProperties(['descripcion' => $cargo->descripcion, 'total' => $cargo->total(), 'motivo' => $motivo])
                ->log(sprintf('Canceló el cargo «%s»', $cargo->descripcion));
        });

        $this->cache->invalidar();
    }

    /**
     * Cargos vencidos con saldo, sin recargo aún, cuyo concepto define recargo.
     *
     * @return Builder<Cargo>
     */
    public function candidatosARecargo(): Builder
    {
        return Cargo::query()
            ->whereIn('estado', EstadoDeCargo::conSaldo())
            ->where('vence_en', '<', today()->toDateString())
            ->where('recargo', 0)
            ->whereHas('concepto', fn (Builder $q) => $q->where('recargo_porcentaje', '>', 0));
    }

    /**
     * @return array{cargos: int, total: string}
     */
    public function vistaPreviaRecargos(): array
    {
        $total = '0.00';
        $cuantos = 0;

        $this->candidatosARecargo()->with('concepto:id,recargo_porcentaje')->select(['id', 'concepto_cobro_id', 'monto', 'descuento'])
            ->chunkById(500, function (Collection $cargos) use (&$total, &$cuantos): void {
                foreach ($cargos as $cargo) {
                    /** @var Cargo $cargo */
                    $total = bcadd($total, $this->recargoDe($cargo), 2);
                    $cuantos++;
                }
            });

        return ['cargos' => $cuantos, 'total' => $total];
    }

    /**
     * Aplica una sola vez el recargo por vencimiento (porcentaje del concepto
     * sobre monto − descuento).
     *
     * @return array{cargos: int, total: string}
     */
    public function aplicarRecargos(User $usuario): array
    {
        $resultado = DB::transaction(function (): array {
            $total = '0.00';
            $cuantos = 0;

            $this->candidatosARecargo()->with('concepto:id,recargo_porcentaje')->lockForUpdate()
                ->chunkById(300, function (Collection $cargos) use (&$total, &$cuantos): void {
                    foreach ($cargos as $cargo) {
                        /** @var Cargo $cargo */
                        $recargo = $this->recargoDe($cargo);

                        if (bccomp($recargo, '0', 2) <= 0) {
                            continue;
                        }

                        $cargo->recargo = $recargo;
                        $cargo->estado = EstadoDeCargo::calcular($cargo);
                        $cargo->save();
                        $total = bcadd($total, $recargo, 2);
                        $cuantos++;
                    }
                });

            return ['cargos' => $cuantos, 'total' => $total];
        });

        activity('finanzas')
            ->causedBy($usuario)
            ->event('recargos_aplicados')
            ->withProperties($resultado)
            ->log(sprintf('Aplicó recargos a %d cargos vencidos', $resultado['cargos']));

        $this->cache->invalidar();

        return $resultado;
    }

    /**
     * Actualiza el descuento de colegiaturas sin pagos del ciclo al otorgar o
     * retirar una beca.
     */
    public function aplicarBecaACargosPendientes(Beca $beca): int
    {
        $porcentaje = $beca->activa ? (string) $beca->porcentaje : '0';
        $actualizados = 0;

        Cargo::query()
            ->where('alumno_id', $beca->alumno_id)
            ->where('ciclo_escolar_id', $beca->ciclo_escolar_id)
            ->whereIn('estado', [EstadoCargo::Pendiente->value, EstadoCargo::Vencido->value])
            ->where('pagado', 0)
            ->whereHas('concepto', fn (Builder $q) => $q->where('tipo', 'colegiatura'))
            ->each(function (Cargo $cargo) use ($porcentaje, &$actualizados): void {
                $cargo->descuento = Importe::porcentaje((string) $cargo->monto, $porcentaje);
                $cargo->estado = EstadoDeCargo::calcular($cargo);
                $cargo->save();
                $actualizados++;
            });

        $this->cache->invalidar();

        return $actualizados;
    }

    private function recargoDe(Cargo $cargo): string
    {
        $base = bcsub((string) $cargo->monto, (string) $cargo->descuento, 2);

        return Importe::porcentaje($base, (string) $cargo->concepto->recargo_porcentaje);
    }

    /**
     * @param  list<int>  $grupos
     * @return Collection<int, int>
     */
    private function alumnosInscritos(CicloEscolar $ciclo, ?string $nivel, array $grupos): Collection
    {
        return Inscripcion::query()
            ->where('ciclo_escolar_id', $ciclo->id)
            ->where('estado', EstadoInscripcion::Activa->value)
            ->when($grupos !== [], fn (Builder $q) => $q->whereIn('grupo_id', $grupos))
            ->when($grupos === [] && $nivel, fn (Builder $q) => $q->whereHas('grupo.grado', fn (Builder $g) => $g->where('nivel', $nivel)))
            ->whereHas('alumno', fn (Builder $q) => $q->where('estatus', EstatusAlumno::Activo->value))
            ->distinct()
            ->pluck('alumno_id')
            ->map(fn ($id): int => (int) $id)
            ->values();
    }

    /**
     * Porcentaje de beca vigente por alumno (la mayor si hubiera varias, tope 100).
     *
     * @param  Collection<int, int>  $alumnos
     * @return array<int, string>
     */
    private function becasPorAlumno(CicloEscolar $ciclo, Collection $alumnos): array
    {
        $becas = [];

        Beca::query()
            ->where('ciclo_escolar_id', $ciclo->id)
            ->where('activa', true)
            ->whereIn('alumno_id', $alumnos)
            ->get(['alumno_id', 'porcentaje'])
            ->each(function (Beca $beca) use (&$becas): void {
                $actual = $becas[$beca->alumno_id] ?? '0.00';
                $porcentaje = (string) $beca->porcentaje;
                $becas[$beca->alumno_id] = Importe::minimo(bccomp($porcentaje, $actual, 2) > 0 ? $porcentaje : $actual, '100.00');
            });

        return $becas;
    }
}
