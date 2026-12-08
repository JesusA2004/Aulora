<?php

namespace App\Http\Controllers\Escolar;

use App\Enums\EstatusAlumno;
use App\Enums\NivelEducativo;
use App\Http\Controllers\Controller;
use App\Http\Requests\Escolar\ActualizarAlumnoRequest;
use App\Http\Requests\Escolar\BajaAlumnoRequest;
use App\Http\Requests\Escolar\CambiarGrupoRequest;
use App\Http\Requests\Escolar\GuardarAlumnoRequest;
use App\Http\Requests\Escolar\ReactivarAlumnoRequest;
use App\Models\Actividad;
use App\Models\Alumno;
use App\Models\CicloEscolar;
use App\Models\Grupo;
use App\Models\Inscripcion;
use App\Models\Plantel;
use App\Models\User;
use App\Services\Escolar\GestionAlumnos;
use App\Services\Escolar\GestionInscripciones;
use App\Services\Escolar\OpcionesEscolares;
use App\Services\Escolar\PresentadorAlumno;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AlumnoController extends Controller
{
    private const ORDENES = ['matricula', 'apellido_paterno', 'fecha_ingreso'];

    public function index(Request $request): Response
    {
        $presentador = PresentadorAlumno::para($request->user());
        $filtros = $this->filtros($request);

        $alumnos = $this->consulta($filtros, $presentador->sensibles())
            ->with(['plantel', 'inscripcionActual.grupo.grado', 'tutores'])
            ->orderBy($filtros['orden'], $filtros['dir'])
            ->orderBy('apellido_paterno')
            ->orderBy('id')
            ->paginate(25)
            ->withQueryString()
            ->through(fn (Alumno $a): array => $presentador->fila($a));

        $conteos = $this->consulta([...$filtros, 'estatus' => 'todos'], $presentador->sensibles())
            ->toBase()
            ->selectRaw('estatus, count(*) as total')
            ->groupBy('estatus')
            ->pluck('total', 'estatus');

        return Inertia::render('alumnos/index', [
            'alumnos' => $alumnos,
            'filtros' => $filtros,
            'conteos' => [
                'activo' => (int) ($conteos[EstatusAlumno::Activo->value] ?? 0),
                'baja_temporal' => (int) ($conteos[EstatusAlumno::BajaTemporal->value] ?? 0),
                'baja' => (int) ($conteos[EstatusAlumno::Baja->value] ?? 0),
                'egresado' => (int) ($conteos[EstatusAlumno::Egresado->value] ?? 0),
                'todos' => (int) $conteos->sum(),
            ],
            'opciones' => [
                'planteles' => OpcionesEscolares::planteles(),
                'niveles' => NivelEducativo::opciones(),
                'grupos' => OpcionesEscolares::gruposDelCiclo(CicloEscolar::actual()),
            ],
            'datosSensibles' => $presentador->sensibles(),
        ]);
    }

    /**
     * Resumen para el panel lateral del listado.
     */
    public function resumen(Request $request, Alumno $alumno): JsonResponse
    {
        $presentador = PresentadorAlumno::para($request->user());
        $alumno->load(['plantel', 'inscripcionActual.grupo.grado', 'tutores']);

        return response()->json([
            ...$presentador->detalle($alumno),
            'inscripciones' => $alumno->inscripciones()->with(['grupo.grado', 'cicloEscolar'])->latest('fecha')->limit(4)->get()
                ->map(fn (Inscripcion $i): array => $presentador->inscripcion($i))->all(),
        ]);
    }

    public function create(): Response
    {
        $ciclo = CicloEscolar::actual();

        return Inertia::render('alumnos/nuevo', [
            'ciclo' => $ciclo?->only(['id', 'nombre']),
            'opciones' => [
                'planteles' => OpcionesEscolares::planteles(soloActivos: true),
                'grupos' => OpcionesEscolares::gruposDelCiclo($ciclo),
                ...OpcionesEscolares::catalogosAlumno(),
            ],
            'matriculaSugerida' => app(GestionAlumnos::class)->siguienteMatricula(),
        ]);
    }

    public function store(GuardarAlumnoRequest $request, GestionAlumnos $gestion): RedirectResponse
    {
        /** @var User $usuario */
        $usuario = $request->user();
        $alumno = $gestion->alta($request->validated(), $usuario);

        Inertia::flash('toast', ['type' => 'success', 'message' => sprintf('Alumno dado de alta con matrícula %s.', $alumno->matricula)]);

        return to_route('alumnos.show', $alumno);
    }

    public function show(Request $request, Alumno $alumno): Response
    {
        $presentador = PresentadorAlumno::para($request->user());
        $alumno->load(['plantel', 'inscripcionActual.grupo.grado', 'tutores']);
        $ciclo = CicloEscolar::actual();

        $actividad = Actividad::query()
            ->where('subject_type', $alumno->getMorphClass())
            ->where('subject_id', $alumno->id)
            ->with('causer')
            ->latest('id')
            ->limit(20)
            ->get()
            ->map(fn (Actividad $a): array => [
                'id' => $a->id,
                'descripcion' => $a->description,
                'fecha' => $a->created_at?->toIso8601String(),
                'usuario' => $a->causer instanceof User ? trim($a->causer->name.' '.($a->causer->apellidos ?? '')) : null,
            ]);

        return Inertia::render('alumnos/show', [
            'alumno' => $presentador->detalle($alumno),
            'inscripciones' => $alumno->inscripciones()->with(['grupo.grado', 'cicloEscolar'])->orderByDesc('fecha')->orderByDesc('id')->get()
                ->map(fn (Inscripcion $i): array => $presentador->inscripcion($i)),
            'actividad' => $actividad,
            'ciclo' => $ciclo?->only(['id', 'nombre']),
            'opciones' => [
                'planteles' => OpcionesEscolares::planteles(),
                'grupos' => OpcionesEscolares::gruposDelCiclo($ciclo, $alumno->plantel_id),
                ...OpcionesEscolares::catalogosAlumno(),
            ],
            'datosSensibles' => $presentador->sensibles(),
        ]);
    }

    public function update(ActualizarAlumnoRequest $request, Alumno $alumno): RedirectResponse
    {
        $datos = $request->validated();

        if (isset($datos['plantel_id']) && (int) $datos['plantel_id'] !== $alumno->plantel_id && $alumno->inscripcionActual !== null) {
            return back()->withErrors(['plantel_id' => 'El alumno tiene una inscripción activa en otro plantel. Cámbialo de grupo o dale de baja antes de cambiar el plantel.']);
        }

        $alumno->fill($datos);
        $cambios = array_keys($alumno->getDirty());
        $alumno->save();

        if ($cambios !== []) {
            activity()->performedOn($alumno)->causedBy($request->user())
                ->withProperties(['campos' => $cambios])
                ->log('Expediente actualizado');
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Cambios guardados.']);

        return back();
    }

    public function baja(BajaAlumnoRequest $request, Alumno $alumno, GestionAlumnos $gestion): RedirectResponse
    {
        if ($alumno->estatus !== EstatusAlumno::Activo) {
            return back()->withErrors(['tipo' => 'El alumno ya no está activo.']);
        }

        /** @var User $usuario */
        $usuario = $request->user();
        $tipo = EstatusAlumno::from($request->string('tipo')->toString());
        $gestion->baja($alumno, $tipo, $request->string('fecha')->toString(), $request->string('motivo')->toString(), $usuario);

        Inertia::flash('toast', ['type' => 'success', 'message' => $tipo === EstatusAlumno::BajaTemporal ? 'Baja temporal registrada.' : 'Alumno dado de baja.']);

        return back();
    }

    public function reactivar(ReactivarAlumnoRequest $request, Alumno $alumno, GestionAlumnos $gestion): RedirectResponse
    {
        if ($alumno->estatus === EstatusAlumno::Activo) {
            return back()->withErrors(['grupo_id' => 'El alumno ya está activo.']);
        }

        /** @var User $usuario */
        $usuario = $request->user();
        $grupo = $request->filled('grupo_id') ? Grupo::query()->findOrFail($request->integer('grupo_id')) : null;
        $gestion->reactivar($alumno, $grupo, $usuario);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Alumno reactivado.']);

        return back();
    }

    public function cambiarGrupo(CambiarGrupoRequest $request, GestionInscripciones $inscripciones): RedirectResponse
    {
        /** @var User $usuario */
        $usuario = $request->user();
        $grupo = Grupo::query()->with(['grado', 'cicloEscolar'])->findOrFail($request->integer('grupo_id'));
        $alumnos = Alumno::query()->whereIn('id', $request->array('alumnos'))->get();

        $movidos = $inscripciones->cambiarGrupo($alumnos, $grupo, $usuario);

        Inertia::flash('toast', ['type' => 'success', 'message' => $movidos === 0
            ? 'Los alumnos ya estaban en ese grupo.'
            : sprintf('%d %s de grupo a %s.', $movidos, $movidos === 1 ? 'alumno cambiado' : 'alumnos cambiados', $grupo->etiqueta())]);

        return back();
    }

    /**
     * Exporta a CSV la selección (ids[]) o, sin selección, todo lo filtrado.
     */
    public function exportar(Request $request): StreamedResponse
    {
        $presentador = PresentadorAlumno::para($request->user());
        $ids = array_values(array_filter(array_map('intval', Arr::wrap($request->input('ids', [])))));
        $consulta = $ids !== []
            ? Alumno::query()->whereIn('id', $ids)
            : $this->consulta($this->filtros($request), $presentador->sensibles());

        $alumnos = $consulta->with(['plantel', 'inscripcionActual.grupo.grado', 'tutores'])
            ->orderBy('apellido_paterno')->orderBy('nombre')->limit(5000)->get();

        activity()->causedBy($request->user())->withProperties(['total' => $alumnos->count()])->log('Exportación de alumnos a CSV');

        return response()->streamDownload(function () use ($alumnos, $presentador): void {
            $salida = fopen('php://output', 'w');
            fwrite($salida, "\xEF\xBB\xBF");
            fputcsv($salida, ['Matrícula', 'Apellido paterno', 'Apellido materno', 'Nombre', 'CURP', 'Estatus', 'Plantel', 'Nivel', 'Grupo', 'Fecha de ingreso', 'Tutor responsable', 'Teléfono del tutor'], escape: '');

            foreach ($alumnos as $alumno) {
                $grupo = $alumno->inscripcionActual?->grupo;
                $responsable = $alumno->tutores->firstWhere('pivot.responsable_pago', true) ?? $alumno->tutores->first();

                fputcsv($salida, [
                    $alumno->matricula,
                    $alumno->apellido_paterno,
                    $alumno->apellido_materno,
                    $alumno->nombre,
                    $presentador->curp($alumno->curp),
                    $alumno->estatus->etiqueta(),
                    $alumno->plantel->nombre,
                    $grupo?->grado->nivel->etiqueta(),
                    $grupo?->etiqueta(),
                    $alumno->fecha_ingreso?->format('d/m/Y'),
                    $responsable?->nombreCompleto(),
                    $presentador->telefono($responsable?->telefono),
                ], escape: '');
            }

            fclose($salida);
        }, 'alumnos-'.now()->format('Y-m-d').'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /**
     * Búsqueda rápida para selectores (inscribir, vincular).
     */
    public function buscar(Request $request): JsonResponse
    {
        $q = trim($request->string('q')->toString());

        if (mb_strlen($q) < 2) {
            return response()->json([]);
        }

        $resultado = $this->consulta(['buscar' => $q, 'estatus' => 'todos'], false)
            ->with(['plantel', 'inscripcionActual.grupo.grado'])
            ->orderBy('apellido_paterno')
            ->limit(12)
            ->get()
            ->map(fn (Alumno $a): array => [
                'id' => $a->id,
                'nombre' => $a->nombreCompleto(),
                'matricula' => $a->matricula,
                'plantel_id' => $a->plantel_id,
                'plantel' => $a->plantel->nombre,
                'estatus' => $a->estatus->value,
                'estatus_etiqueta' => $a->estatus->etiqueta(),
                'grupo' => $a->inscripcionActual?->grupo?->etiqueta(),
            ]);

        return response()->json($resultado);
    }

    /**
     * @return array{buscar: string, plantel: string, nivel: string, grupo: string, estatus: string, orden: string, dir: string}
     */
    private function filtros(Request $request): array
    {
        $orden = $request->string('orden')->toString();
        $estatus = $request->string('estatus')->toString();

        return [
            'buscar' => trim($request->string('buscar')->toString()),
            'plantel' => $request->string('plantel')->toString(),
            'nivel' => $request->string('nivel')->toString(),
            'grupo' => $request->string('grupo')->toString(),
            'estatus' => $estatus === 'todos' || EstatusAlumno::tryFrom($estatus) !== null ? $estatus : '',
            'orden' => in_array($orden, self::ORDENES, true) ? $orden : 'apellido_paterno',
            'dir' => $request->string('dir')->toString() === 'desc' ? 'desc' : 'asc',
        ];
    }

    /**
     * @param  array<string, string>  $filtros
     * @return Builder<Alumno>
     */
    private function consulta(array $filtros, bool $buscarCurp): Builder
    {
        $like = fn (string $p): string => '%'.str_replace(['%', '_'], ['\%', '\_'], $p).'%';
        $palabras = array_slice(preg_split('/\s+/', $filtros['buscar'] ?? '', -1, PREG_SPLIT_NO_EMPTY) ?: [], 0, 5);
        $estatus = $filtros['estatus'] ?? '';
        $nivel = NivelEducativo::tryFrom($filtros['nivel'] ?? '');

        return Alumno::query()
            ->when($palabras !== [], function (Builder $q) use ($palabras, $like, $buscarCurp): void {
                foreach ($palabras as $p) {
                    $q->where(function (Builder $w) use ($p, $like, $buscarCurp): void {
                        $w->where('matricula', 'like', $like($p))
                            ->orWhere('nombre', 'like', $like($p))
                            ->orWhere('apellido_paterno', 'like', $like($p))
                            ->orWhere('apellido_materno', 'like', $like($p));

                        // Buscar por CURP solo con permiso: si no, serviría para adivinarla.
                        if ($buscarCurp) {
                            $w->orWhere('curp', 'like', $like(mb_strtoupper($p)));
                        }
                    });
                }
            })
            ->when(($filtros['plantel'] ?? '') !== '', fn (Builder $q) => $q->where('plantel_id', (int) $filtros['plantel']))
            ->when($nivel !== null || ($filtros['grupo'] ?? '') !== '', function (Builder $q) use ($nivel, $filtros): void {
                $q->whereHas('inscripciones', function (Builder $i) use ($nivel, $filtros): void {
                    $i->where('estado', 'activa')
                        ->when(($filtros['grupo'] ?? '') !== '', fn (Builder $g) => $g->where('grupo_id', (int) $filtros['grupo']))
                        ->when($nivel !== null, fn (Builder $g) => $g->whereHas('grupo.grado', fn (Builder $gr) => $gr->where('nivel', $nivel->value)));
                });
            })
            ->when($estatus === '', fn (Builder $q) => $q->where('estatus', EstatusAlumno::Activo->value))
            ->when(! in_array($estatus, ['', 'todos'], true), fn (Builder $q) => $q->where('estatus', $estatus));
    }
}
