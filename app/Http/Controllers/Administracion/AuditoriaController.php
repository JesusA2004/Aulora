<?php

namespace App\Http\Controllers\Administracion;

use App\Http\Controllers\Controller;
use App\Models\Actividad;
use App\Models\User;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Bitácora de auditoría de la institución. Actividad ya está aislada por
 * institución con su scope global.
 */
class AuditoriaController extends Controller
{
    /**
     * Nombres legibles de las bitácoras conocidas. Las demás se muestran con
     * su clave capitalizada.
     */
    private const MODULOS = [
        'default' => 'General',
        'usuarios' => 'Usuarios',
        'roles' => 'Roles y permisos',
        'institucion' => 'Institución',
        'alumnos' => 'Alumnos',
        'expedientes' => 'Expedientes',
        'consentimientos' => 'Consentimientos',
        'finanzas' => 'Finanzas',
        'pagos' => 'Pagos',
        'cargos' => 'Cargos',
        'personal' => 'Personal',
        'estructura' => 'Estructura académica',
        'reportes' => 'Reportes',
        'inscripciones' => 'Inscripciones',
    ];

    private const SUJETOS = [
        'User' => 'Usuario',
        'Role' => 'Rol',
        'Institucion' => 'Institución',
        'alumno' => 'Alumno',
        'empleado' => 'Empleado',
    ];

    public function __invoke(Request $request, InstitucionActual $contexto): Response
    {
        $filtros = [
            'buscar' => trim((string) $request->query('buscar', '')),
            'usuario' => $request->integer('usuario') ?: null,
            'modulo' => (string) $request->query('modulo', ''),
            'desde' => $this->fecha($request->query('desde')),
            'hasta' => $this->fecha($request->query('hasta')),
        ];
        $tipoUsuario = (new User)->getMorphClass();

        $actividades = Actividad::query()
            ->with('causer')
            ->when($filtros['buscar'] !== '', fn (Builder $q) => $q->where('description', 'like', "%{$filtros['buscar']}%"))
            ->when($filtros['usuario'] !== null, fn (Builder $q) => $q->where('causer_type', $tipoUsuario)->where('causer_id', $filtros['usuario']))
            ->when($filtros['modulo'] !== '', fn (Builder $q) => $q->where('log_name', $filtros['modulo']))
            ->when($filtros['desde'] !== null, fn (Builder $q) => $q->where('created_at', '>=', Carbon::parse($filtros['desde'])->startOfDay()))
            ->when($filtros['hasta'] !== null, fn (Builder $q) => $q->where('created_at', '<=', Carbon::parse($filtros['hasta'])->endOfDay()))
            ->latest('id')
            ->paginate(30)
            ->withQueryString()
            ->through(fn (Actividad $a): array => $this->presentar($a));

        $modulos = Actividad::query()->whereNotNull('log_name')->distinct()->orderBy('log_name')->pluck('log_name')
            ->map(fn (string $clave): array => ['valor' => $clave, 'etiqueta' => $this->modulo($clave)])
            ->values();

        $usuarios = User::query()
            ->where('institucion_id', $contexto->obtenerOFallar()->id)
            ->orderBy('name')
            ->get(['id', 'name', 'apellidos', 'email'])
            ->map(fn (User $u): array => ['valor' => $u->id, 'etiqueta' => $u->nombreCompleto(), 'detalle' => $u->email]);

        return Inertia::render('administracion/auditoria', [
            'actividades' => $actividades,
            'filtros' => $filtros,
            'modulos' => $modulos,
            'usuarios' => $usuarios,
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function presentar(Actividad $actividad): array
    {
        $causante = $actividad->causer;
        $tipo = $actividad->subject_type !== null ? class_basename($actividad->subject_type) : null;

        return [
            'id' => $actividad->id,
            'descripcion' => $actividad->description,
            'modulo' => $actividad->log_name,
            'modulo_etiqueta' => $this->modulo($actividad->log_name),
            'evento' => $actividad->event,
            'fecha' => $actividad->created_at?->toIso8601String(),
            'usuario' => $causante instanceof User ? ['nombre' => $causante->nombreCompleto(), 'email' => $causante->email] : null,
            'sujeto' => $tipo !== null ? ['tipo' => self::SUJETOS[$tipo] ?? Str::headline($tipo), 'id' => $actividad->subject_id] : null,
            'cambios' => $actividad->attribute_changes?->toArray() ?? [],
            'propiedades' => $actividad->properties?->toArray() ?? [],
        ];
    }

    private function modulo(?string $clave): string
    {
        return $clave === null ? 'General' : (self::MODULOS[$clave] ?? Str::ucfirst(str_replace(['_', '-'], ' ', $clave)));
    }

    private function fecha(mixed $valor): ?string
    {
        return is_string($valor) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $valor) === 1 ? $valor : null;
    }
}
