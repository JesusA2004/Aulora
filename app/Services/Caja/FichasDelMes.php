<?php

namespace App\Services\Caja;

use App\Enums\EstadoCargo;
use App\Enums\EstadoInscripcion;
use App\Enums\EstatusAlumno;
use App\Enums\NivelEducativo;
use App\Enums\TipoConcepto;
use App\Models\Cargo;
use App\Models\CicloEscolar;
use App\Models\ConceptoCobro;
use App\Models\FichaPago;
use App\Models\Inscripcion;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/**
 * Fichas de pago de un mes para todo el colegio, un nivel o un grupo: qué
 * alumnos tienen colegiatura pendiente, a quién le falta generarla y los
 * datos (con QR) para imprimirlas en lote con un número fijo de consultas.
 */
class FichasDelMes
{
    /** Estados con saldo que llevan ficha. */
    public const COBRABLES = [EstadoCargo::Pendiente, EstadoCargo::Parcial, EstadoCargo::Vencido];

    public function __construct(
        private readonly DatosCargo $datosCargo,
        private readonly QrFicha $qr,
        private readonly InstitucionActual $contexto,
    ) {}

    /**
     * Alumnos activos inscritos (ciclo actual) del alcance, como subconsulta.
     *
     * @return Builder<Inscripcion>
     */
    public function alumnos(?int $grupoId, ?string $nivel): Builder
    {
        $ciclo = CicloEscolar::actual();

        return Inscripcion::query()
            ->select('alumno_id')
            ->where('estado', EstadoInscripcion::Activa->value)
            ->when($grupoId, fn (Builder $q, int $id) => $q->where('grupo_id', $id))
            ->when(! $grupoId, fn (Builder $q) => $ciclo ? $q->where('ciclo_escolar_id', $ciclo->id) : $q->whereRaw('1 = 0'))
            ->when($nivel && ! $grupoId, fn (Builder $q) => $q->whereHas('grupo.grado', fn (Builder $g) => $g->where('nivel', $nivel)))
            ->whereHas('alumno', fn (Builder $q) => $q->where('estatus', EstatusAlumno::Activo->value));
    }

    /**
     * Cargos con saldo del mes para el alcance (lo que se imprime).
     *
     * @return EloquentCollection<int, Cargo>
     */
    public function cargos(string $periodo, ?int $grupoId, ?string $nivel): EloquentCollection
    {
        return Cargo::query()
            ->where('periodo', $periodo)
            ->whereIn('estado', array_map(fn (EstadoCargo $e): string => $e->value, self::COBRABLES))
            ->whereIn('alumno_id', $this->alumnos($grupoId, $nivel))
            ->get();
    }

    /**
     * Conteos para el diálogo: alumnos del alcance, fichas por imprimir,
     * colegiaturas ya pagadas y alumnos sin colegiatura generada en el mes.
     *
     * @return array{alumnos: int, fichas: int, pagadas: int, sin_cargo: int}
     */
    public function resumen(string $periodo, ?int $grupoId, ?string $nivel): array
    {
        $alumnos = $this->alumnos($grupoId, $nivel)->distinct()->pluck('alumno_id');
        $idsColegiatura = ConceptoCobro::query()->where('tipo', TipoConcepto::Colegiatura->value)->pluck('id')->map(fn ($id): int => (int) $id)->all();

        $conCargo = Cargo::query()
            ->where('periodo', $periodo)
            ->whereIn('alumno_id', $alumnos)
            ->where('estado', '!=', EstadoCargo::Cancelado->value)
            ->get(['alumno_id', 'concepto_cobro_id', 'estado', 'monto', 'descuento', 'recargo', 'pagado']);

        $deColegiatura = $conCargo->filter(fn (Cargo $c): bool => in_array((int) $c->concepto_cobro_id, $idsColegiatura, true));

        return [
            'alumnos' => $alumnos->count(),
            'fichas' => $conCargo->filter(fn (Cargo $c): bool => in_array($c->estado, self::COBRABLES, true))->count(),
            'pagadas' => $deColegiatura->filter(fn (Cargo $c): bool => $c->estado === EstadoCargo::Pagado)->count(),
            'sin_cargo' => $alumnos->diff($deColegiatura->pluck('alumno_id')->unique())->count(),
        ];
    }

    /**
     * Fichas listas para la vista: crea en un solo INSERT las que falten y
     * describe cada cargo con su QR. Ordenadas por nivel, grupo y alumno
     * (así se reparten por salón al cortarlas).
     *
     * @param  Collection<int, Cargo>  $cargos
     * @return list<array{ficha: FichaPago, datos: array<string, mixed>, qr: string}>
     */
    public function fichas(Collection $cargos, string $color = '#000'): array
    {
        if ($cargos->isEmpty()) {
            return [];
        }

        $ids = $cargos->pluck('id')->all();
        $existentes = FichaPago::query()->whereIn('cargo_id', $ids)->pluck('cargo_id')->all();
        $faltantes = array_values(array_diff($ids, $existentes));

        if ($faltantes !== []) {
            $ahora = now();
            $institucion = $this->contexto->id();

            foreach (array_chunk($faltantes, 500) as $lote) {
                FichaPago::query()->insertOrIgnore(array_map(fn (int $id): array => [
                    'institucion_id' => $institucion,
                    'cargo_id' => $id,
                    'token' => Str::lower(Str::random(32)),
                    'emitida_en' => $ahora,
                    'created_at' => $ahora,
                    'updated_at' => $ahora,
                ], $lote));
            }
        }

        $fichas = FichaPago::query()->whereIn('cargo_id', $ids)->get()->keyBy('cargo_id');
        $this->datosCargo->precargar($cargos);
        $qrs = $this->qr->lote($fichas->map(fn (FichaPago $f): string => $f->contenidoQr())->all(), $color);

        return $cargos
            ->filter(fn (Cargo $cargo): bool => $fichas->has($cargo->id))
            ->map(function (Cargo $cargo) use ($fichas, $qrs): array {
                /** @var FichaPago $ficha */
                $ficha = $fichas->get($cargo->id);

                /** @var Inscripcion|null $inscripcion */
                $inscripcion = $cargo->getRelation('inscripcionFicha');
                $grado = $inscripcion?->grupo?->grado;
                $datos = $this->datosCargo->de($cargo);

                return [
                    'ficha' => $ficha,
                    'datos' => $datos,
                    'qr' => $qrs[$cargo->id],
                    'orden' => sprintf('%d|%03d|%s|%s', $grado ? (int) array_search($grado->nivel, NivelEducativo::cases(), true) : 9, $grado->orden ?? 999, $inscripcion?->grupo?->nombre ?? '', Str::ascii($datos['alumno']['nombre'])),
                ];
            })
            ->sortBy('orden')
            ->map(fn (array $f): array => ['ficha' => $f['ficha'], 'datos' => $f['datos'], 'qr' => $f['qr']])
            ->values()
            ->all();
    }
}
