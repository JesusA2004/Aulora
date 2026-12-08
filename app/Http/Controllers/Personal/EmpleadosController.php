<?php

namespace App\Http\Controllers\Personal;

use App\Http\Controllers\Controller;
use App\Http\Requests\Personal\EmpleadoRequest;
use App\Models\Documento;
use App\Models\Empleado;
use App\Models\Plantel;
use App\Models\User;
use App\Services\Expedientes\ResumenExpediente;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Personal docente, administrativo, directivo y de apoyo. RFC, CURP y NSS
 * solo viajan al navegador con el permiso personal.gestionar.
 */
class EmpleadosController extends Controller
{
    public function index(Request $request, ResumenExpediente $resumen): Response
    {
        /** @var User $usuario */
        $usuario = $request->user();
        $filtros = [
            'buscar' => trim((string) $request->string('buscar')),
            'tipo' => (string) $request->string('tipo'),
            'estatus' => (string) $request->string('estatus', 'activo'),
            'plantel' => $request->integer('plantel') ?: null,
        ];

        $empleados = Empleado::query()
            ->with('plantel:id,nombre')
            ->when(array_key_exists($filtros['tipo'], EmpleadoRequest::TIPOS), fn ($q) => $q->where('tipo', $filtros['tipo']))
            ->when(array_key_exists($filtros['estatus'], EmpleadoRequest::ESTATUS), fn ($q) => $q->where('estatus', $filtros['estatus']))
            ->when($filtros['plantel'], fn ($q) => $q->where('plantel_id', $filtros['plantel']))
            ->when($filtros['buscar'] !== '', function ($q) use ($filtros) {
                foreach (array_slice(preg_split('/\s+/', $filtros['buscar']) ?: [], 0, 4) as $p) {
                    $like = '%'.str_replace(['%', '_'], ['\%', '\_'], $p).'%';
                    $q->where(fn ($w) => $w->where('numero_empleado', 'like', $like)->orWhere('nombre', 'like', $like)
                        ->orWhere('apellido_paterno', 'like', $like)->orWhere('apellido_materno', 'like', $like)->orWhere('puesto', 'like', $like));
                }
            })
            ->orderBy('apellido_paterno')->orderBy('nombre')
            ->paginate(25)->withQueryString();

        $completos = $resumen->completos('empleado')->flip();
        $pendientes = Documento::query()->where('documentable_type', 'empleado')->where('estado', 'pendiente')
            ->whereIn('documentable_id', $empleados->pluck('id'))
            ->selectRaw('documentable_id, COUNT(*) as total')->groupBy('documentable_id')->pluck('total', 'documentable_id');

        $empleados->through(fn (Empleado $e): array => [
            ...$this->datos($e, false),
            'expediente_completo' => $completos->has($e->id),
            'pendientes' => (int) ($pendientes[$e->id] ?? 0),
        ]);

        return Inertia::render('personal/index', [
            'empleados' => $empleados,
            'filtros' => $filtros,
            'catalogos' => $this->catalogos(),
            'totales' => Empleado::query()->where('estatus', 'activo')->selectRaw('tipo, COUNT(*) as total')->groupBy('tipo')->pluck('total', 'tipo'),
            'puedeGestionar' => $usuario->can('personal.gestionar'),
            'siguienteNumero' => $this->siguienteNumero(),
        ]);
    }

    public function show(Request $request, int $empleado): Response
    {
        $empleado = Empleado::query()->findOrFail($empleado);
        /** @var User $usuario */
        $usuario = $request->user();
        $empleado->load('plantel:id,nombre');

        return Inertia::render('personal/show', [
            'empleado' => $this->datos($empleado, $usuario->can('personal.gestionar')),
            'catalogos' => $this->catalogos(),
            'puedeGestionar' => $usuario->can('personal.gestionar'),
            'puedeVerDocumentos' => $usuario->can('expedientes.ver'),
        ]);
    }

    public function store(EmpleadoRequest $request): RedirectResponse
    {
        $empleado = DB::transaction(function () use ($request): Empleado {
            $datos = $request->validated();
            $datos['numero_empleado'] = ($datos['numero_empleado'] ?? null) ?: $this->siguienteNumero();

            return Empleado::query()->create($datos);
        });

        activity('personal')->performedOn($empleado)->causedBy($request->user())->event('creado')->log('Empleado dado de alta');
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Empleado registrado']);

        return to_route('personal.show', $empleado);
    }

    public function update(EmpleadoRequest $request, int $empleado): RedirectResponse
    {
        $empleado = Empleado::query()->findOrFail($empleado);
        $datos = $request->validated();
        $datos['numero_empleado'] = ($datos['numero_empleado'] ?? null) ?: $empleado->numero_empleado;
        $empleado->update($datos);

        activity('personal')->performedOn($empleado)->causedBy($request->user())->event('editado')
            ->withProperties(['campos' => array_keys($empleado->getChanges())])->log('Datos del empleado actualizados');
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Cambios guardados']);

        return back();
    }

    /**
     * @return array<string, mixed>
     */
    private function datos(Empleado $e, bool $sensibles): array
    {
        return [
            'id' => $e->id,
            'numero_empleado' => $e->numero_empleado,
            'nombre' => $e->nombre,
            'apellido_paterno' => $e->apellido_paterno,
            'apellido_materno' => $e->apellido_materno,
            'nombre_completo' => $e->nombreCompleto(),
            'tipo' => $e->tipo,
            'puesto' => $e->puesto,
            'plantel_id' => $e->plantel_id,
            'plantel' => $e->plantel?->nombre,
            'correo' => $e->correo,
            'telefono' => $e->telefono,
            'fecha_ingreso' => $e->fecha_ingreso?->toDateString(),
            'fecha_baja' => $e->fecha_baja?->toDateString(),
            'estatus' => $e->estatus,
            'notas' => $sensibles ? $e->notas : null,
            'curp' => $sensibles ? $e->curp : null,
            'rfc' => $sensibles ? $e->rfc : null,
            'nss' => $sensibles ? $e->nss : null,
        ];
    }

    /**
     * @return array{tipos: list<array{valor: string, etiqueta: string}>, estatus: list<array{valor: string, etiqueta: string}>, planteles: list<array{valor: int, etiqueta: string}>}
     */
    private function catalogos(): array
    {
        $lista = fn (array $mapa): array => array_map(fn ($v, $e) => ['valor' => $v, 'etiqueta' => $e], array_keys($mapa), $mapa);

        return [
            'tipos' => $lista(EmpleadoRequest::TIPOS),
            'estatus' => $lista(EmpleadoRequest::ESTATUS),
            'planteles' => Plantel::query()->orderBy('nombre')->get(['id', 'nombre'])
                ->map(fn (Plantel $p) => ['valor' => $p->id, 'etiqueta' => $p->nombre])->values()->all(),
        ];
    }

    private function siguienteNumero(): string
    {
        $numeros = Empleado::withTrashed()->where('numero_empleado', 'like', 'E-%')->pluck('numero_empleado')
            ->map(fn (string $n) => (int) substr($n, 2));

        return sprintf('E-%04d', ((int) $numeros->max()) + 1);
    }
}
