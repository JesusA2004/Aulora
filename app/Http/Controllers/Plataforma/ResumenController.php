<?php

namespace App\Http\Controllers\Plataforma;

use App\Enums\EstadoInstitucion;
use App\Enums\EstadoSuscripcion;
use App\Enums\EstatusAlumno;
use App\Http\Controllers\Controller;
use App\Models\Alumno;
use App\Models\Institucion;
use App\Models\SolicitudDemo;
use App\Models\User;
use App\Services\Plataforma\Suscripciones;
use App\Support\Tenancy\InstitucionActual;
use Carbon\CarbonImmutable;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Resumen de la plataforma: cartera de instituciones, alumnos atendidos,
 * pruebas por vencer y solicitudes comerciales.
 */
class ResumenController extends Controller
{
    public function __invoke(InstitucionActual $contexto): Response
    {
        $hoy = CarbonImmutable::today();
        $conteos = Institucion::query()->selectRaw('estado, count(*) as total')->groupBy('estado')->pluck('total', 'estado');

        $alumnos = $contexto->sinAislamiento(fn (): int => Alumno::query()
            ->whereIn('institucion_id', Institucion::query()->whereIn('estado', [EstadoInstitucion::Activa, EstadoInstitucion::Prueba])->select('id'))
            ->where('estatus', EstatusAlumno::Activo)
            ->count());

        $inicio = $hoy->startOfMonth()->subMonths(11);
        $altas = Institucion::query()->withTrashed()->where('created_at', '>=', $inicio)->pluck('created_at')
            ->countBy(fn ($fecha): string => CarbonImmutable::parse($fecha)->format('Y-m'));
        $porMes = [];

        for ($mes = $inicio; $mes->lte($hoy); $mes = $mes->addMonth()) {
            $porMes[] = [
                'mes' => $mes->format('Y-m'),
                'etiqueta' => $mes->translatedFormat('M y'),
                'altas' => (int) ($altas[$mes->format('Y-m')] ?? 0),
            ];
        }

        $porVencer = Institucion::query()
            ->with('plan:id,nombre')
            ->where('estado', EstadoInstitucion::Prueba)
            ->whereNotNull('prueba_hasta')
            ->whereDate('prueba_hasta', '<=', $hoy->addDays(14))
            ->orderBy('prueba_hasta')
            ->limit(8)
            ->get()
            ->map(fn (Institucion $i): array => [
                'id' => $i->id,
                'nombre' => $i->nombre,
                'plan' => $i->plan?->nombre,
                'prueba_hasta' => $i->prueba_hasta?->toDateString(),
                'dias' => (int) $hoy->diffInDays($i->prueba_hasta, false),
            ]);

        $solicitudes = SolicitudDemo::query()->where('estado', 'nueva')->latest('id')->limit(6)->get()
            ->map(fn (SolicitudDemo $s): array => [
                'id' => $s->id,
                'nombre' => $s->nombre,
                'institucion' => $s->institucion,
                'numero_alumnos' => $s->numero_alumnos,
                'recibida_en' => $s->created_at?->toIso8601String(),
            ]);

        $cobro = fn (EstadoSuscripcion $estado) => Institucion::query()
            ->with('plan:id,nombre')
            ->where('estado', '!=', EstadoInstitucion::Cancelada)
            ->conSuscripcion($estado)
            ->orderBy('vigente_hasta')
            ->limit(8)
            ->get()
            ->map(fn (Institucion $i): array => [
                'id' => $i->id,
                'nombre' => $i->nombre,
                'plan' => $i->plan?->nombre,
                ...Suscripciones::resumen($i),
            ]);

        return Inertia::render('plataforma/inicio', [
            'estados' => collect(EstadoInstitucion::cases())->map(fn (EstadoInstitucion $e): array => [
                'valor' => $e->value,
                'etiqueta' => $e->etiqueta(),
                'total' => (int) ($conteos[$e->value] ?? 0),
            ])->values(),
            'indicadores' => [
                'instituciones' => (int) $conteos->sum(),
                'operando' => (int) (($conteos[EstadoInstitucion::Activa->value] ?? 0) + ($conteos[EstadoInstitucion::Prueba->value] ?? 0)),
                'alumnos' => $alumnos,
                'usuarios' => User::query()->whereNotNull('institucion_id')->where('activo', true)->count(),
                'solicitudes_nuevas' => SolicitudDemo::query()->where('estado', 'nueva')->count(),
            ],
            'altasPorMes' => $porMes,
            'pruebasPorVencer' => $porVencer,
            'solicitudesNuevas' => $solicitudes,
            'cobros' => [
                'por_vencer' => $cobro(EstadoSuscripcion::PorVencer),
                'vencidas' => $cobro(EstadoSuscripcion::Vencida),
            ],
        ]);
    }
}
