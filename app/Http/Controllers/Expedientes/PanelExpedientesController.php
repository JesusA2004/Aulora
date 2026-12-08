<?php

namespace App\Http\Controllers\Expedientes;

use App\Enums\EstatusAlumno;
use App\Http\Controllers\Controller;
use App\Models\Alumno;
use App\Models\Documento;
use App\Models\Empleado;
use App\Models\User;
use App\Policies\DocumentoPolicy;
use App\Services\Expedientes\ResumenExpediente;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Tablero de completitud de expedientes y cola de revisión de documentos.
 */
class PanelExpedientesController extends Controller
{
    public function index(Request $request, ResumenExpediente $resumen): Response
    {
        /** @var User $usuario */
        $usuario = $request->user();
        $hoy = CarbonImmutable::today();
        $tipos = array_values(array_filter(['alumno', 'empleado'], fn (string $t) => DocumentoPolicy::puedeEnTipo($usuario, $t, 'expedientes.ver')));

        $filtros = [
            'estado' => (string) $request->string('estado', 'pendiente'),
            'tipo' => in_array($request->string('tipo')->toString(), $tipos, true) ? $request->string('tipo')->toString() : '',
            'buscar' => trim((string) $request->string('buscar')),
        ];

        $base = fn (): Builder => Documento::query()->whereIn('documentable_type', $tipos);

        $consulta = $base()
            ->with(['tipo', 'subidoPor', 'documentable'])
            ->when($filtros['tipo'] !== '', fn ($q) => $q->where('documentable_type', $filtros['tipo']))
            ->when($filtros['estado'] === 'vencido', fn ($q) => $q->whereNotNull('vence_en')->whereDate('vence_en', '<', $hoy))
            ->when(in_array($filtros['estado'], ['pendiente', 'rechazado', 'validado'], true), fn ($q) => $q->where('estado', $filtros['estado']))
            ->when($filtros['buscar'] !== '', function ($q) use ($filtros) {
                $like = '%'.str_replace(['%', '_'], ['\%', '\_'], $filtros['buscar']).'%';
                $q->where(fn ($w) => $w->where('nombre', 'like', $like)->orWhereHasMorph('documentable', [Alumno::class, Empleado::class], function ($d) use ($like) {
                    $d->where(fn ($x) => $x->where('nombre', 'like', $like)->orWhere('apellido_paterno', 'like', $like)->orWhere('apellido_materno', 'like', $like));
                }));
            })
            ->orderBy($filtros['estado'] === 'pendiente' ? 'created_at' : 'updated_at', $filtros['estado'] === 'pendiente' ? 'asc' : 'desc');

        $cola = $consulta->paginate(25)->withQueryString()->through(function (Documento $d) use ($resumen, $hoy): array {
            $dueno = $d->documentable;

            return [
                ...$resumen->documento($d, $hoy),
                'dueno' => [
                    'tipo' => $d->documentable_type,
                    'id' => $d->documentable_id,
                    'nombre' => $dueno?->nombreCompleto() ?? 'Registro eliminado',
                    'clave' => $dueno instanceof Alumno ? $dueno->matricula : ($dueno instanceof Empleado ? $dueno->numero_empleado : null),
                    'href' => $dueno instanceof Alumno ? "/alumnos/{$dueno->id}" : ($dueno instanceof Empleado ? "/personal/{$dueno->id}" : null),
                ],
            ];
        });

        $indicadores = [];

        if (in_array('alumno', $tipos, true)) {
            $activos = Alumno::query()->where('estatus', EstatusAlumno::Activo->value)->pluck('id');
            $indicadores['alumnos'] = ['total' => $activos->count(), 'completos' => $resumen->completos('alumno')->intersect($activos)->count()];
        }

        if (in_array('empleado', $tipos, true)) {
            $activos = Empleado::query()->where('estatus', 'activo')->pluck('id');
            $indicadores['empleados'] = ['total' => $activos->count(), 'completos' => $resumen->completos('empleado')->intersect($activos)->count()];
        }

        $indicadores['pendientes'] = $base()->where('estado', 'pendiente')->count();
        $indicadores['rechazados'] = $base()->where('estado', 'rechazado')->count();
        $indicadores['vencidos'] = $base()->whereNotNull('vence_en')->whereDate('vence_en', '<', $hoy)->count();

        return Inertia::render('expedientes/index', [
            'indicadores' => $indicadores,
            'cola' => $cola,
            'filtros' => $filtros,
            'tipos' => $tipos,
            'puedeValidar' => $usuario->can('expedientes.validar'),
        ]);
    }
}
