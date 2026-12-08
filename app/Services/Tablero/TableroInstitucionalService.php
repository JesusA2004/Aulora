<?php

namespace App\Services\Tablero;

use App\Enums\EstadoInscripcion;
use App\Enums\EstatusAlumno;
use App\Enums\Modulo;
use App\Enums\NivelEducativo;
use App\Enums\TipoInscripcion;
use App\Models\Alumno;
use App\Models\CicloEscolar;
use App\Models\Grupo;
use App\Models\Inscripcion;
use App\Models\Pago;
use App\Models\User;
use App\Services\Finanzas\CacheFinanzas;
use App\Services\Finanzas\ConsultasFinancieras;
use App\Support\Tenancy\InstitucionActual;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;

/**
 * Indicadores del tablero institucional. Todo sale de la base de datos de la
 * institución activa; cada bloque se incluye solo si el usuario tiene permiso
 * (y la institución el módulo). Los agregados pesados se calculan en SQL y se
 * guardan unos minutos en caché por institución.
 */
class TableroInstitucionalService
{
    public function __construct(
        private readonly InstitucionActual $contexto,
        private readonly ConsultasFinancieras $consultas,
        private readonly CacheFinanzas $cacheFinanzas,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function paraUsuario(User $usuario): array
    {
        $ciclo = CicloEscolar::actual();
        $institucion = $this->contexto->obtener();
        $hoy = CarbonImmutable::today();

        $verAlumnos = $usuario->can('alumnos.ver') && (bool) $institucion?->tieneModulo(Modulo::ControlEscolar);
        $verEstructura = $usuario->can('estructura.ver')
            && ((bool) $institucion?->tieneModulo(Modulo::EstructuraAcademica) || (bool) $institucion?->tieneModulo(Modulo::ControlEscolar));
        $verFinanzas = $usuario->can('finanzas.ver') && (bool) $institucion?->tieneModulo(Modulo::Finanzas);

        return [
            'ciclo' => $ciclo ? [
                'id' => $ciclo->id,
                'nombre' => $ciclo->nombre,
                'inicia_en' => $ciclo->inicia_en->toDateString(),
                'termina_en' => $ciclo->termina_en->toDateString(),
                'avance' => $this->avanceCiclo($ciclo, $hoy),
            ] : null,
            'alumnos' => $verAlumnos ? $this->alumnos($ciclo) : null,
            'ocupacion' => $verEstructura && $ciclo ? $this->ocupacion($ciclo) : null,
            'finanzas' => $verFinanzas ? $this->finanzas($ciclo, $hoy) : null,
            'pagosRecientes' => $verFinanzas ? $this->pagosRecientes() : null,
        ];
    }

    private function avanceCiclo(CicloEscolar $ciclo, CarbonImmutable $hoy): float
    {
        $dias = max(1, $ciclo->inicia_en->diffInDays($ciclo->termina_en));
        $transcurridos = $ciclo->inicia_en->diffInDays($hoy, false);

        return round(min(1, max(0, $transcurridos / $dias)), 3);
    }

    /**
     * @return array{activos: int, altas: int, bajas: int}
     */
    private function alumnos(?CicloEscolar $ciclo): array
    {
        return Cache::remember($this->contexto->claveCache('tablero:alumnos:'.($ciclo->id ?? 0)), now()->addMinutes(5), function () use ($ciclo): array {
            $inscripciones = $ciclo
                ? Inscripcion::query()
                    ->where('ciclo_escolar_id', $ciclo->id)
                    ->selectRaw('SUM(CASE WHEN tipo = ? THEN 1 ELSE 0 END) as altas, SUM(CASE WHEN estado = ? THEN 1 ELSE 0 END) as bajas', [TipoInscripcion::NuevoIngreso->value, EstadoInscripcion::Baja->value])
                    ->toBase()
                    ->first()
                : null;

            return [
                'activos' => Alumno::query()->where('estatus', EstatusAlumno::Activo->value)->count(),
                'altas' => (int) ($inscripciones->altas ?? 0),
                'bajas' => (int) ($inscripciones->bajas ?? 0),
            ];
        });
    }

    /**
     * @return array{inscritos: int, cupo: int, grupos: int, llenos: int, niveles: list<array{nivel: string, inscritos: int, cupo: int}>}
     */
    private function ocupacion(CicloEscolar $ciclo): array
    {
        return Cache::remember($this->contexto->claveCache('tablero:ocupacion:'.$ciclo->id), now()->addMinutes(5), function () use ($ciclo): array {
            $grupos = Grupo::query()
                ->where('ciclo_escolar_id', $ciclo->id)
                ->with('grado:id,nivel,orden')
                ->withCount('inscripcionesActivas')
                ->get(['id', 'grado_id', 'cupo']);

            $niveles = $grupos->groupBy(fn (Grupo $g): string => $g->grado->nivel->value)
                ->map(fn ($lista, string $nivel): array => [
                    'nivel' => $lista->first()->grado->nivel->etiqueta(),
                    'orden' => array_search($nivel, array_map(fn (NivelEducativo $n): string => $n->value, NivelEducativo::cases()), true),
                    'inscritos' => (int) $lista->sum('inscripciones_activas_count'),
                    'cupo' => (int) $lista->sum('cupo'),
                ])
                ->sortBy('orden')
                ->map(fn (array $n): array => ['nivel' => $n['nivel'], 'inscritos' => $n['inscritos'], 'cupo' => $n['cupo']])
                ->values()
                ->all();

            return [
                'inscritos' => (int) $grupos->sum('inscripciones_activas_count'),
                'cupo' => (int) $grupos->sum('cupo'),
                'grupos' => $grupos->count(),
                'llenos' => $grupos->filter(fn (Grupo $g): bool => $g->cupo > 0 && $g->getAttribute('inscripciones_activas_count') >= $g->cupo)->count(),
                'niveles' => $niveles,
            ];
        });
    }

    /**
     * @return array<string, mixed>
     */
    private function finanzas(?CicloEscolar $ciclo, CarbonImmutable $hoy): array
    {
        return $this->cacheFinanzas->recordar('tablero:'.($ciclo->id ?? 0), function () use ($ciclo, $hoy): array {
            $inicioMes = $hoy->startOfMonth();
            $anterior = $inicioMes->subMonth();
            $finAnterior = $anterior->addDays(min($hoy->day, $anterior->daysInMonth) - 1);
            $desdeSerie = $ciclo ? CarbonImmutable::parse($ciclo->inicia_en)->startOfMonth() : $hoy->subMonths(5)->startOfMonth();

            if ($desdeSerie->gt($hoy)) {
                $desdeSerie = $hoy->subMonths(5)->startOfMonth();
            }

            $cartera = $this->consultas->carteraPorAntiguedad($hoy);

            return [
                'mes' => $this->consultas->recaudacion($inicioMes, $hoy),
                'mesAnterior' => $this->consultas->recaudacion($anterior, $finAnterior),
                'ventas' => $this->consultas->ventasEnPeriodo($inicioMes, $hoy),
                'ventasAnterior' => $this->consultas->ventasEnPeriodo($anterior, $finAnterior),
                'hayVentas' => $this->consultas->hayVentas(),
                'cartera' => ['total' => $cartera['total'], 'alumnos' => $cartera['alumnos'], 'tramos' => $cartera['tramos']],
                'corriente' => $this->consultas->alumnosAlCorriente($hoy),
                'serie' => $this->consultas->serieMensual($desdeSerie, $hoy),
                'proximos' => $this->consultas->proximosVencimientos(7, $hoy),
            ];
        });
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function pagosRecientes(): array
    {
        return Pago::query()
            ->whereNull('cancelado_en')
            ->with('alumno:id,nombre,apellido_paterno,apellido_materno')
            ->orderByDesc('pagado_en')
            ->orderByDesc('id')
            ->limit(6)
            ->get()
            ->map(fn (Pago $p): array => [
                'id' => $p->id,
                'folio' => $p->folio,
                'monto' => (string) $p->monto,
                'metodo' => $p->metodo->etiqueta(),
                'pagado_en' => $p->pagado_en->toIso8601String(),
                'alumno' => ['id' => $p->alumno->id, 'nombre' => $p->alumno->nombreCompleto()],
            ])
            ->all();
    }
}
