<?php

namespace App\Http\Controllers\Finanzas;

use App\Enums\TipoBeca;
use App\Http\Controllers\Controller;
use App\Http\Requests\Finanzas\GuardarBecaRequest;
use App\Models\Beca;
use App\Models\CicloEscolar;
use App\Models\User;
use App\Services\Finanzas\FiltroAlumno;
use App\Services\Finanzas\GestionCargos;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class BecaController extends Controller
{
    public function index(Request $request): Response
    {
        $cicloActual = CicloEscolar::actual();
        $filtros = [
            'buscar' => trim((string) $request->query('buscar', '')),
            'ciclo' => $request->integer('ciclo') ?: $cicloActual?->id,
            'estado' => in_array($request->query('estado'), ['activas', 'inactivas'], true) ? (string) $request->query('estado') : '',
        ];

        $base = Beca::query()
            ->when($filtros['ciclo'], fn (Builder $q, int $c) => $q->where('ciclo_escolar_id', $c))
            ->when($filtros['buscar'] !== '', fn (Builder $q) => $q->whereHas('alumno', fn (Builder $a) => FiltroAlumno::aplicar($a, $filtros['buscar'])));

        $resumen = (clone $base)->where('activa', true)->selectRaw('COUNT(*) as total, COALESCE(AVG(porcentaje), 0) as promedio')->toBase()->first();

        $becas = (clone $base)
            ->when($filtros['estado'] === 'activas', fn (Builder $q) => $q->where('activa', true))
            ->when($filtros['estado'] === 'inactivas', fn (Builder $q) => $q->where('activa', false))
            ->with(['alumno' => fn ($q) => $q->select(['id', 'nombre', 'apellido_paterno', 'apellido_materno', 'matricula'])->with('inscripcionActual.grupo.grado')])
            ->orderByDesc('activa')
            ->orderByDesc('porcentaje')
            ->orderBy('id')
            ->paginate(30)
            ->withQueryString()
            ->through(fn (Beca $b): array => [
                'id' => $b->id,
                'tipo' => $b->tipo->value,
                'tipo_etiqueta' => $b->tipo->etiqueta(),
                'porcentaje' => (float) $b->porcentaje,
                'observaciones' => $b->observaciones,
                'activa' => $b->activa,
                'alumno' => [
                    'id' => $b->alumno->id,
                    'nombre' => $b->alumno->nombreCompleto(),
                    'matricula' => $b->alumno->matricula,
                    'grupo' => ($g = $b->alumno->inscripcionActual?->grupo) ? sprintf('%s %s', $g->grado->nombreCompleto(), $g->nombre) : null,
                ],
            ]);

        return Inertia::render('finanzas/becas', [
            'becas' => $becas,
            'filtros' => $filtros,
            'resumen' => ['activas' => (int) ($resumen->total ?? 0), 'promedio' => round((float) ($resumen->promedio ?? 0), 1)],
            'ciclos' => CicloEscolar::query()->orderByDesc('inicia_en')->get(['id', 'nombre', 'actual'])
                ->map(fn (CicloEscolar $c): array => ['valor' => $c->id, 'etiqueta' => $c->nombre, 'detalle' => $c->actual ? 'Ciclo actual' : null]),
            'tipos' => TipoBeca::opciones(),
        ]);
    }

    public function store(GuardarBecaRequest $request, GestionCargos $gestion): RedirectResponse
    {
        /** @var User $usuario */
        $usuario = $request->user();
        $datos = $request->validated();

        $duplicada = Beca::query()
            ->where('alumno_id', $datos['alumno_id'])
            ->where('ciclo_escolar_id', $datos['ciclo_escolar_id'])
            ->where('activa', true)
            ->exists();

        if ($duplicada) {
            throw ValidationException::withMessages(['alumno_id' => 'El alumno ya tiene una beca activa en ese ciclo. Edítala en lugar de otorgar otra.']);
        }

        $beca = Beca::query()->create([...$datos, 'activa' => true]);
        $actualizados = $request->boolean('aplicar_pendientes') ? $gestion->aplicarBecaACargosPendientes($beca) : 0;

        activity('finanzas')
            ->performedOn($beca)
            ->causedBy($usuario)
            ->event('beca_otorgada')
            ->withProperties(['alumno_id' => $beca->alumno_id, 'porcentaje' => (string) $beca->porcentaje, 'tipo' => $beca->tipo->value, 'cargos_actualizados' => $actualizados])
            ->log(sprintf('Otorgó beca de %s%%', $beca->porcentaje));

        Inertia::flash('toast', ['type' => 'success', 'message' => $actualizados > 0
            ? sprintf('Beca otorgada y aplicada a %d colegiaturas pendientes', $actualizados)
            : 'Beca otorgada']);

        return back();
    }

    public function update(GuardarBecaRequest $request, int $beca, GestionCargos $gestion): RedirectResponse
    {
        $beca = Beca::query()->findOrFail($beca);
        /** @var User $usuario */
        $usuario = $request->user();
        $antes = $beca->only(['tipo', 'porcentaje', 'activa']);
        $beca->fill($request->safe()->only(['tipo', 'porcentaje', 'observaciones', 'activa']))->save();
        $actualizados = $request->boolean('aplicar_pendientes') ? $gestion->aplicarBecaACargosPendientes($beca) : 0;

        activity('finanzas')
            ->performedOn($beca)
            ->causedBy($usuario)
            ->event('beca_actualizada')
            ->withProperties(['antes' => $antes, 'despues' => $beca->only(['tipo', 'porcentaje', 'activa']), 'cargos_actualizados' => $actualizados])
            ->log('Actualizó una beca');

        Inertia::flash('toast', ['type' => 'success', 'message' => $beca->activa ? 'Beca actualizada' : 'Beca desactivada']);

        return back();
    }
}
