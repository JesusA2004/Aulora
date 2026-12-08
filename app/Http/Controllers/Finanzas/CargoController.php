<?php

namespace App\Http\Controllers\Finanzas;

use App\Enums\EstadoCargo;
use App\Enums\NivelEducativo;
use App\Enums\TipoConcepto;
use App\Http\Controllers\Controller;
use App\Http\Requests\Finanzas\CancelarConMotivoRequest;
use App\Http\Requests\Finanzas\GenerarColegiaturasRequest;
use App\Http\Requests\Finanzas\GuardarCargoRequest;
use App\Models\Cargo;
use App\Models\CicloEscolar;
use App\Models\ConceptoCobro;
use App\Models\Grado;
use App\Models\Grupo;
use App\Models\User;
use App\Services\Finanzas\EstadoCuenta;
use App\Services\Finanzas\FiltroAlumno;
use App\Services\Finanzas\GestionCargos;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CargoController extends Controller
{
    public function index(Request $request, EstadoCuenta $estadoCuenta, GestionCargos $gestion): Response
    {
        $filtros = [
            'buscar' => trim((string) $request->query('buscar', '')),
            'estado' => (string) $request->query('estado', ''),
            'concepto' => $request->integer('concepto') ?: null,
            'periodo' => preg_match('/^\d{4}-\d{2}$/', (string) $request->query('periodo')) ? (string) $request->query('periodo') : null,
        ];

        $base = Cargo::query()
            ->when($filtros['buscar'] !== '', function (Builder $q) use ($filtros): void {
                $texto = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\%', '\_'], $filtros['buscar']).'%';
                $q->where(fn (Builder $q) => $q->where('descripcion', 'like', $texto)
                    ->orWhereHas('alumno', fn (Builder $a) => FiltroAlumno::aplicar($a, $filtros['buscar'])));
            })
            ->when($filtros['concepto'], fn (Builder $q, int $id) => $q->where('concepto_cobro_id', $id))
            ->when($filtros['periodo'], fn (Builder $q, string $p) => $q->where('periodo', $p));

        $conteos = (clone $base)->selectRaw('estado, COUNT(*) as total')->groupBy('estado')->toBase()->pluck('total', 'estado');

        $cargos = (clone $base)
            ->when(EstadoCargo::tryFrom($filtros['estado']), fn (Builder $q, EstadoCargo $e) => $q->where('estado', $e->value))
            ->with(['alumno:id,nombre,apellido_paterno,apellido_materno,matricula', 'concepto:id,nombre,tipo'])
            ->orderByDesc('vence_en')
            ->orderByDesc('id')
            ->paginate(30)
            ->withQueryString()
            ->through(fn (Cargo $c): array => [
                ...$estadoCuenta->cargo($c),
                'alumno' => ['id' => $c->alumno->id, 'nombre' => $c->alumno->nombreCompleto(), 'matricula' => $c->alumno->matricula],
            ]);

        /** @var User $usuario */
        $usuario = $request->user();
        $gestiona = $usuario->can('finanzas.cargos');

        return Inertia::render('finanzas/cargos', [
            'cargos' => $cargos,
            'filtros' => $filtros,
            'conteos' => collect(EstadoCargo::cases())->mapWithKeys(fn (EstadoCargo $e): array => [$e->value => (int) ($conteos[$e->value] ?? 0)]),
            'estados' => EstadoCargo::opciones(),
            'conceptos' => ConceptoCobro::query()->orderBy('nombre')->get(['id', 'nombre', 'tipo', 'monto', 'dia_vencimiento', 'activo', 'recurrente'])
                ->map(fn (ConceptoCobro $c): array => [
                    'id' => $c->id,
                    'nombre' => $c->nombre,
                    'tipo' => $c->tipo->value,
                    'monto' => (string) $c->monto,
                    'dia_vencimiento' => $c->dia_vencimiento,
                    'activo' => $c->activo,
                    'colegiatura' => $c->tipo === TipoConcepto::Colegiatura,
                ]),
            'niveles' => $gestiona ? $this->niveles() : [],
            'grupos' => $gestiona ? $this->grupos() : [],
            'recargos' => Inertia::optional(fn (): array => $gestiona ? $gestion->vistaPreviaRecargos() : ['cargos' => 0, 'total' => '0.00']),
        ]);
    }

    public function store(GuardarCargoRequest $request, GestionCargos $gestion): RedirectResponse
    {
        /** @var User $usuario */
        $usuario = $request->user();
        $cargo = $gestion->crearIndividual($request->validated(), $usuario);

        Inertia::flash('toast', ['type' => 'success', 'message' => sprintf('Cargo «%s» creado', $cargo->descripcion)]);

        return back();
    }

    public function generarColegiaturas(GenerarColegiaturasRequest $request, GestionCargos $gestion): RedirectResponse
    {
        /** @var User $usuario */
        $usuario = $request->user();
        $datos = $request->validated();

        /** @var ConceptoCobro $concepto */
        $concepto = ConceptoCobro::query()->findOrFail($datos['concepto_cobro_id']);
        $resultado = $gestion->generarColegiaturas(
            $concepto,
            $datos['periodo'],
            $datos['vence_en'],
            $datos['alcance'] === 'nivel' ? $datos['nivel'] : null,
            $datos['alcance'] === 'grupos' ? array_map('intval', $datos['grupos']) : [],
            $usuario,
        );

        $mensaje = $resultado['generados'] === 0
            ? sprintf('No se generaron cargos: los %d alumnos ya tenían ese mes', $resultado['omitidos'])
            : sprintf('Colegiaturas generadas: %d cargos', $resultado['generados']).($resultado['omitidos'] > 0 ? sprintf(' (%d ya existían)', $resultado['omitidos']) : '');

        Inertia::flash('toast', ['type' => $resultado['generados'] === 0 ? 'info' : 'success', 'message' => $mensaje]);

        return back();
    }

    public function aplicarRecargos(Request $request, GestionCargos $gestion): RedirectResponse
    {
        /** @var User $usuario */
        $usuario = $request->user();
        $resultado = $gestion->aplicarRecargos($usuario);

        Inertia::flash('toast', $resultado['cargos'] === 0
            ? ['type' => 'info', 'message' => 'No hay cargos vencidos pendientes de recargo']
            : ['type' => 'success', 'message' => sprintf('Recargos aplicados a %d cargos', $resultado['cargos'])]);

        return back();
    }

    public function cancelar(CancelarConMotivoRequest $request, int $cargo, GestionCargos $gestion): RedirectResponse
    {
        $cargo = Cargo::query()->findOrFail($cargo);
        /** @var User $usuario */
        $usuario = $request->user();
        $gestion->cancelar($cargo, (string) $request->validated('motivo'), $usuario);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Cargo cancelado']);

        return back();
    }

    /**
     * @return list<array{valor: string, etiqueta: string}>
     */
    private function niveles(): array
    {
        $presentes = Grado::query()->distinct()->pluck('nivel')->map(fn ($n) => $n instanceof NivelEducativo ? $n->value : (string) $n)->all();

        return array_values(array_filter(NivelEducativo::opciones(), fn (array $o): bool => in_array($o['valor'], $presentes, true)));
    }

    /**
     * @return list<array{valor: int, etiqueta: string, grupo: string}>
     */
    private function grupos(): array
    {
        $ciclo = CicloEscolar::actual();

        if ($ciclo === null) {
            return [];
        }

        return Grupo::query()
            ->where('ciclo_escolar_id', $ciclo->id)
            ->with(['grado', 'plantel:id,nombre'])
            ->get()
            ->sortBy(fn (Grupo $g): string => sprintf('%s-%02d-%s', $g->grado->nivel->value, $g->grado->orden, $g->nombre))
            ->map(fn (Grupo $g): array => [
                'valor' => $g->id,
                'etiqueta' => sprintf('%s %s', $g->grado->nombre, $g->nombre),
                'detalle' => $g->plantel->nombre,
                'grupo' => $g->grado->nivel->etiqueta(),
            ])
            ->values()
            ->all();
    }
}
