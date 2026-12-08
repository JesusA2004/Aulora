<?php

namespace App\Http\Controllers\Escolar;

use App\Enums\EstadoInscripcion;
use App\Enums\EstatusAlumno;
use App\Enums\TipoInscripcion;
use App\Http\Controllers\Controller;
use App\Http\Requests\Escolar\BajaInscripcionRequest;
use App\Http\Requests\Escolar\InscribirRequest;
use App\Http\Requests\Escolar\ReinscribirRequest;
use App\Models\Alumno;
use App\Models\CicloEscolar;
use App\Models\Grupo;
use App\Models\Inscripcion;
use App\Models\User;
use App\Services\Escolar\GestionInscripciones;
use App\Services\Escolar\OpcionesEscolares;
use App\Services\Escolar\PresentadorAlumno;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class InscripcionController extends Controller
{
    public function index(Request $request): Response
    {
        $presentador = PresentadorAlumno::para($request->user());
        $actual = CicloEscolar::actual();
        $cicloId = $request->filled('ciclo') ? $request->integer('ciclo') : $actual?->id;
        $ciclo = $cicloId !== null ? CicloEscolar::query()->find($cicloId) : null;

        $filtros = [
            'ciclo' => $ciclo !== null ? (string) $ciclo->id : '',
            'grupo' => $request->string('grupo')->toString(),
            'estado' => EstadoInscripcion::tryFrom($request->string('estado')->toString())?->value ?? '',
            'tipo' => TipoInscripcion::tryFrom($request->string('tipo')->toString())?->value ?? '',
            'buscar' => trim($request->string('buscar')->toString()),
        ];

        $base = fn (): Builder => Inscripcion::query()->where('ciclo_escolar_id', $ciclo?->id ?? 0);
        $like = fn (string $p): string => '%'.str_replace(['%', '_'], ['\%', '\_'], $p).'%';

        $inscripciones = $base()
            ->when($filtros['grupo'] !== '', fn (Builder $q) => $q->where('grupo_id', (int) $filtros['grupo']))
            ->when($filtros['estado'] !== '', fn (Builder $q) => $q->where('estado', $filtros['estado']))
            ->when($filtros['tipo'] !== '', fn (Builder $q) => $q->where('tipo', $filtros['tipo']))
            ->when($filtros['buscar'] !== '', function (Builder $q) use ($filtros, $like): void {
                foreach (array_slice(preg_split('/\s+/', $filtros['buscar'], -1, PREG_SPLIT_NO_EMPTY) ?: [], 0, 5) as $p) {
                    $q->whereHas('alumno', fn (Builder $a) => $a->where(fn (Builder $w) => $w->where('matricula', 'like', $like($p))
                        ->orWhere('nombre', 'like', $like($p))
                        ->orWhere('apellido_paterno', 'like', $like($p))
                        ->orWhere('apellido_materno', 'like', $like($p))));
                }
            })
            ->with(['alumno', 'grupo.grado', 'cicloEscolar'])
            ->latest('fecha')
            ->latest('id')
            ->paginate(25)
            ->withQueryString()
            ->through(fn (Inscripcion $i): array => [
                ...$presentador->inscripcion($i),
                'alumno' => [
                    'id' => $i->alumno->id,
                    'nombre' => $i->alumno->nombreCompleto(),
                    'matricula' => $i->alumno->matricula,
                    'estatus' => $i->alumno->estatus->value,
                ],
            ]);

        $conteos = $base()->toBase()->selectRaw('estado, tipo, count(*) as total')->groupBy('estado', 'tipo')->get();
        $suma = fn (?string $estado = null, ?string $tipo = null): int => (int) $conteos
            ->filter(fn ($c): bool => ($estado === null || $c->estado === $estado) && ($tipo === null || $c->tipo === $tipo))
            ->sum('total');

        return Inertia::render('inscripciones/index', [
            'inscripciones' => $inscripciones,
            'filtros' => $filtros,
            'ciclo' => $ciclo?->only(['id', 'nombre', 'actual']),
            'resumen' => [
                'activas' => $suma('activa'),
                'nuevo_ingreso' => $suma('activa', 'nuevo_ingreso'),
                'reinscripciones' => $suma('activa', 'reinscripcion'),
                'bajas' => $suma('baja'),
                'cupo' => (int) Grupo::query()->where('ciclo_escolar_id', $ciclo?->id ?? 0)->sum('cupo'),
            ],
            'opciones' => [
                'ciclos' => OpcionesEscolares::ciclos(),
                'grupos' => OpcionesEscolares::gruposDelCiclo($ciclo),
                'todosLosGrupos' => CicloEscolar::query()->orderByDesc('inicia_en')->get()
                    ->flatMap(fn (CicloEscolar $c): array => array_map(fn (array $g): array => [...$g, 'grupo' => $c->nombre.' — '.$g['grupo']], OpcionesEscolares::gruposDelCiclo($c)))
                    ->values(),
                'tipos' => TipoInscripcion::opciones(),
                'estados' => EstadoInscripcion::opciones(),
            ],
        ]);
    }

    /**
     * Alumnos con inscripción activa en un grupo (para elegir a quién reinscribir).
     */
    public function alumnosDelGrupo(Grupo $grupo): JsonResponse
    {
        return response()->json($grupo->inscripcionesActivas()->with('alumno')->get()
            ->sortBy(fn (Inscripcion $i): string => $i->alumno->apellido_paterno.' '.$i->alumno->nombre)
            ->map(fn (Inscripcion $i): array => [
                'id' => $i->alumno->id,
                'nombre' => $i->alumno->nombreCompleto(),
                'matricula' => $i->alumno->matricula,
            ])->values());
    }

    public function store(InscribirRequest $request, GestionInscripciones $gestion): RedirectResponse
    {
        /** @var User $usuario */
        $usuario = $request->user();
        $alumno = Alumno::query()->findOrFail($request->integer('alumno_id'));
        $grupo = Grupo::query()->with('grado')->findOrFail($request->integer('grupo_id'));

        if ($alumno->estatus === EstatusAlumno::Baja || $alumno->estatus === EstatusAlumno::Egresado) {
            return back()->withErrors(['alumno_id' => 'El alumno está dado de baja o egresado. Reactívalo desde su expediente antes de inscribirlo.']);
        }

        $gestion->inscribir($alumno, $grupo, TipoInscripcion::from($request->string('tipo')->toString()), $usuario, $request->input('fecha'));

        Inertia::flash('toast', ['type' => 'success', 'message' => sprintf('%s inscrito en %s.', $alumno->nombreCompleto(), $grupo->etiqueta())]);

        return back();
    }

    public function reinscribir(ReinscribirRequest $request, GestionInscripciones $gestion): RedirectResponse
    {
        /** @var User $usuario */
        $usuario = $request->user();
        $origen = Grupo::query()->with('grado')->findOrFail($request->integer('grupo_origen_id'));
        $destino = Grupo::query()->with(['grado', 'cicloEscolar'])->findOrFail($request->integer('grupo_destino_id'));
        $ids = $request->has('alumnos') ? array_map('intval', $request->array('alumnos')) : null;

        $resultado = $gestion->reinscribir($origen, $destino, $ids, $usuario);

        $mensaje = sprintf('%d %s en %s.', $resultado['reinscritos'], $resultado['reinscritos'] === 1 ? 'alumno reinscrito' : 'alumnos reinscritos', $destino->etiqueta());

        if ($resultado['omitidos'] > 0) {
            $mensaje .= sprintf(' %d ya tenían inscripción en %s.', $resultado['omitidos'], $destino->cicloEscolar->nombre);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => $mensaje]);

        return back();
    }

    public function baja(BajaInscripcionRequest $request, Inscripcion $inscripcion): RedirectResponse
    {
        if ($inscripcion->estado !== EstadoInscripcion::Activa) {
            return back()->withErrors(['motivo' => 'La inscripción ya no está activa.']);
        }

        DB::transaction(function () use ($request, $inscripcion): void {
            $inscripcion->update([
                'estado' => EstadoInscripcion::Baja,
                'fecha_baja' => $request->string('fecha')->toString(),
                'motivo_baja' => $request->string('motivo')->toString(),
            ]);

            activity()->performedOn($inscripcion->alumno)->causedBy($request->user())
                ->withProperties(['inscripcion_id' => $inscripcion->id])
                ->log(sprintf('Baja de inscripción en %s: %s', $inscripcion->grupo->etiqueta(), $request->string('motivo')->toString()));
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Inscripción dada de baja.']);

        return back();
    }
}
