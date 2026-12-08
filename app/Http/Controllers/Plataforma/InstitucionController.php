<?php

namespace App\Http\Controllers\Plataforma;

use App\Enums\EstadoInstitucion;
use App\Enums\EstadoSuscripcion;
use App\Enums\MetodoPago;
use App\Enums\Modulo;
use App\Http\Controllers\Controller;
use App\Http\Requests\Plataforma\GuardarInstitucionRequest;
use App\Models\Actividad;
use App\Models\Institucion;
use App\Models\PagoSuscripcion;
use App\Models\Plan;
use App\Models\User;
use App\Services\Administracion\AccesoUsuarios;
use App\Services\Administracion\Bitacora;
use App\Services\Plataforma\ProvisionarInstitucion;
use App\Services\Plataforma\Suscripciones;
use App\Services\Plataforma\UsoInstituciones;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Clientes de la plataforma: alta con director inicial, plan, módulos,
 * límites, dominio y ciclo de vida (prueba, activa, suspendida, cancelada).
 */
class InstitucionController extends Controller
{
    public function __construct(
        private readonly UsoInstituciones $uso,
        private readonly AccesoUsuarios $acceso,
    ) {}

    public function index(Request $request): Response
    {
        $buscar = trim((string) $request->query('buscar', ''));
        $estado = (string) $request->query('estado', '');
        $suscripcion = (string) $request->query('suscripcion', '');
        $filtroSuscripcion = EstadoSuscripcion::tryFrom($suscripcion);

        $pagina = Institucion::query()
            ->with('plan:id,nombre')
            ->when($buscar !== '', fn (Builder $q) => $q->where(fn (Builder $q) => $q
                ->where('nombre', 'like', "%{$buscar}%")
                ->orWhere('nombre_corto', 'like', "%{$buscar}%")
                ->orWhere('slug', 'like', "%{$buscar}%")
                ->orWhere('correo_contacto', 'like', "%{$buscar}%")))
            ->when(EstadoInstitucion::tryFrom($estado) !== null, fn (Builder $q) => $q->where('estado', $estado))
            ->when($filtroSuscripcion !== null, fn (Builder $q) => $q->conSuscripcion($filtroSuscripcion))
            ->orderBy('nombre')
            ->paginate(25)
            ->withQueryString();

        $uso = $this->uso->deVarias($pagina->getCollection());
        $conteos = Institucion::query()->selectRaw('estado, count(*) as total')->groupBy('estado')->pluck('total', 'estado');

        return Inertia::render('plataforma/instituciones/index', [
            'instituciones' => $pagina->through(fn (Institucion $i): array => [
                'id' => $i->id,
                'nombre' => $i->nombre,
                'nombre_corto' => $i->nombre_corto,
                'slug' => $i->slug,
                'estado' => $i->estado->value,
                'estado_etiqueta' => $i->estado->etiqueta(),
                'plan' => $i->plan?->nombre,
                'prueba_hasta' => $i->prueba_hasta?->toDateString(),
                'creada_en' => $i->created_at?->toIso8601String(),
                'uso' => $uso[$i->id],
                'suscripcion' => Suscripciones::resumen($i),
            ]),
            'filtros' => ['buscar' => $buscar, 'estado' => $estado, 'suscripcion' => $filtroSuscripcion?->value ?? ''],
            'totalesSuscripcion' => collect(EstadoSuscripcion::cases())
                ->mapWithKeys(fn (EstadoSuscripcion $e): array => [$e->value => Institucion::query()->conSuscripcion($e)->count()])
                ->all(),
            'totales' => [
                'todas' => (int) $conteos->sum(),
                ...collect(EstadoInstitucion::cases())->mapWithKeys(fn (EstadoInstitucion $e): array => [$e->value => (int) ($conteos[$e->value] ?? 0)])->all(),
            ],
            'planes' => $this->planes(),
        ]);
    }

    public function store(GuardarInstitucionRequest $request, ProvisionarInstitucion $provisionar): RedirectResponse
    {
        $datos = $request->validated();
        $director = $datos['director'];
        $temporal = $this->acceso->contrasenaTemporal();

        $institucion = $provisionar->ejecutar([
            ...$this->atributos($datos),
            'estado' => EstadoInstitucion::from($datos['estado']),
            'prueba_hasta' => $datos['estado'] === 'prueba' ? ($datos['prueba_hasta'] ?? now()->addDays(30)->toDateString()) : ($datos['prueba_hasta'] ?? null),
        ], [
            'name' => $director['name'],
            'apellidos' => $director['apellidos'] ?? null,
            'email' => $director['email'],
            'password' => $temporal,
        ]);

        $usuario = User::query()->where('email', $director['email'])->firstOrFail();

        Bitacora::registrar('instituciones', sprintf('Dio de alta %s', $institucion->nombre), $institucion, 'created', propiedades: [
            'plan' => $institucion->plan?->nombre,
            'director' => $usuario->email,
        ]);

        if ($director['acceso'] === 'contrasena') {
            Inertia::flash('credenciales', ['nombre' => $usuario->nombreCompleto(), 'correo' => $usuario->email, 'contrasena' => $temporal]);
            Inertia::flash('toast', ['type' => 'success', 'message' => 'Institución creada. Comparte la contraseña temporal: no se volverá a mostrar.']);
        } else {
            $error = $this->acceso->enviarEnlace($usuario);
            Inertia::flash('toast', $error === null
                ? ['type' => 'success', 'message' => "Institución creada. Enviamos el enlace de acceso a {$usuario->email}."]
                : ['type' => 'warning', 'message' => "Institución creada, pero el enlace no se envió: {$error}"]);
        }

        return to_route('plataforma.instituciones.show', $institucion);
    }

    public function show(Institucion $institucion): Response
    {
        $institucion->load('plan');
        $usuarios = User::query()->where('institucion_id', $institucion->id)->orderByDesc('activo')->orderBy('name')->get();
        $roles = DB::table('model_has_roles')
            ->join('roles', 'roles.id', '=', 'model_has_roles.role_id')
            ->where('model_has_roles.institucion_id', $institucion->id)
            ->where('model_has_roles.model_type', (new User)->getMorphClass())
            ->get(['model_has_roles.model_id', 'roles.name'])
            ->groupBy('model_id');

        $historial = Actividad::query()
            ->where('subject_type', $institucion->getMorphClass())
            ->where('subject_id', $institucion->id)
            ->with('causer')
            ->latest('id')
            ->limit(20)
            ->get()
            ->map(fn (Actividad $a): array => [
                'id' => $a->id,
                'descripcion' => $a->description,
                'fecha' => $a->created_at?->toIso8601String(),
                'usuario' => $a->causer instanceof User ? $a->causer->nombreCompleto() : null,
                'motivo' => $a->properties?->get('motivo'),
            ]);

        return Inertia::render('plataforma/instituciones/show', [
            'ficha' => [
                ...$institucion->only([
                    'id', 'nombre', 'nombre_corto', 'slug', 'razon_social', 'rfc', 'correo_contacto', 'telefono', 'dominio',
                    'plan_id', 'limite_alumnos', 'limite_usuarios', 'limite_planteles', 'motivo_suspension', 'color_primario', 'color_acento',
                ]),
                'estado' => $institucion->estado->value,
                'estado_etiqueta' => $institucion->estado->etiqueta(),
                'prueba_hasta' => $institucion->prueba_hasta?->toDateString(),
                'suspendida_en' => $institucion->suspendida_en?->toIso8601String(),
                'creada_en' => $institucion->created_at?->toIso8601String(),
                'modulos' => $institucion->modulos,
                'modulos_activos' => $institucion->modulosActivos(),
                'plan' => $institucion->plan?->only(['id', 'nombre', 'limite_alumnos', 'limite_usuarios', 'limite_planteles', 'modulos']),
                'logo_url' => $institucion->logoUrl(),
            ],
            'uso' => $this->uso->deVarias([$institucion])[$institucion->id],
            'usuarios' => $usuarios->map(fn (User $u): array => [
                'id' => $u->id,
                'nombre' => $u->nombreCompleto(),
                'email' => $u->email,
                'activo' => $u->activo,
                'roles' => $roles->get($u->id)?->pluck('name')->values() ?? [],
                'dos_pasos' => $u->two_factor_confirmed_at !== null,
                'ultimo_acceso_en' => $u->ultimo_acceso_en?->toIso8601String(),
            ]),
            'historial' => $historial,
            'planes' => $this->planes(),
            'catalogo' => Modulo::catalogo(),
            'suscripcion' => Suscripciones::resumen($institucion),
            'pagos' => PagoSuscripcion::query()
                ->where('institucion_id', $institucion->id)
                ->with(['registrador', 'cancelador'])
                ->latest('fecha_pago')
                ->latest('id')
                ->limit(50)
                ->get()
                ->map(fn (PagoSuscripcion $p): array => [
                    'id' => $p->id,
                    'monto' => (float) $p->monto,
                    'metodo' => $p->metodo->value,
                    'metodo_etiqueta' => $p->metodo->etiqueta(),
                    'fecha_pago' => $p->fecha_pago->toDateString(),
                    'meses' => $p->meses,
                    'periodo_inicio' => $p->periodo_inicio->toDateString(),
                    'periodo_fin' => $p->periodo_fin->toDateString(),
                    'referencia' => $p->referencia,
                    'notas' => $p->notas,
                    'registrado_por' => $p->registrador?->nombreCompleto(),
                    'cancelado_en' => $p->cancelado_en?->toIso8601String(),
                    'cancelado_por' => $p->cancelador?->nombreCompleto(),
                    'motivo_cancelacion' => $p->motivo_cancelacion,
                ]),
            'metodosPago' => array_values(array_filter(MetodoPago::opciones(), fn (array $m): bool => in_array($m['valor'], ['efectivo', 'transferencia', 'tarjeta', 'deposito', 'cheque'], true))),
        ]);
    }

    public function update(GuardarInstitucionRequest $request, Institucion $institucion): RedirectResponse
    {
        $datos = $request->validated();
        $institucion->fill([...$this->atributos($datos), 'prueba_hasta' => $datos['prueba_hasta'] ?? null]);
        $cambios = Bitacora::cambios($institucion);
        $institucion->save();

        if ($cambios !== []) {
            Bitacora::registrar('instituciones', sprintf('Editó %s', $institucion->nombre), $institucion, 'updated', $cambios);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Institución actualizada.']);

        return back();
    }

    public function estado(Request $request, Institucion $institucion): RedirectResponse
    {
        $datos = $request->validate([
            'accion' => ['required', Rule::in(['activar', 'suspender', 'reactivar', 'cancelar'])],
            'motivo' => ['required_if:accion,suspender,cancelar', 'nullable', 'string', 'max:300'],
        ], ['motivo.required_if' => 'Escribe el motivo: queda en el historial de la institución.']);

        $actual = $institucion->estado;
        $permitidas = match ($datos['accion']) {
            'activar' => [EstadoInstitucion::Prueba],
            'suspender' => [EstadoInstitucion::Prueba, EstadoInstitucion::Activa],
            'reactivar' => [EstadoInstitucion::Suspendida, EstadoInstitucion::Cancelada],
            'cancelar' => [EstadoInstitucion::Prueba, EstadoInstitucion::Activa, EstadoInstitucion::Suspendida],
        };

        if (! in_array($actual, $permitidas, true)) {
            throw ValidationException::withMessages(['accion' => "No se puede {$datos['accion']} una institución {$actual->etiqueta()}."]);
        }

        $cambios = match ($datos['accion']) {
            'activar', 'reactivar' => ['estado' => EstadoInstitucion::Activa, 'suspendida_en' => null, 'motivo_suspension' => null],
            'suspender' => ['estado' => EstadoInstitucion::Suspendida, 'suspendida_en' => now(), 'motivo_suspension' => $datos['motivo']],
            'cancelar' => ['estado' => EstadoInstitucion::Cancelada, 'suspendida_en' => $institucion->suspendida_en ?? now(), 'motivo_suspension' => $datos['motivo']],
        };

        $institucion->forceFill($cambios)->save();

        if (in_array($datos['accion'], ['suspender', 'cancelar'], true)) {
            // Cierra las sesiones abiertas; ResolverInstitucion bloquea las siguientes.
            DB::table('sessions')->whereIn('user_id', User::query()->where('institucion_id', $institucion->id)->select('id'))->delete();
        }

        $verbo = ['activar' => 'Activó', 'suspender' => 'Suspendió', 'reactivar' => 'Reactivó', 'cancelar' => 'Canceló'][$datos['accion']];
        Bitacora::registrar('instituciones', sprintf('%s %s', $verbo, $institucion->nombre), $institucion, 'estado', [
            'attributes' => ['estado' => $institucion->estado->value],
            'old' => ['estado' => $actual->value],
        ], array_filter(['motivo' => $datos['motivo'] ?? null]));

        $mensajes = [
            'activar' => 'Institución activada.',
            'suspender' => 'Institución suspendida. Sus usuarios ya no pueden entrar.',
            'reactivar' => 'Institución reactivada. Sus usuarios pueden volver a entrar.',
            'cancelar' => 'Institución cancelada.',
        ];
        Inertia::flash('toast', ['type' => 'success', 'message' => $mensajes[$datos['accion']]]);

        return back();
    }

    /**
     * @param  array<string, mixed>  $datos
     * @return array<string, mixed>
     */
    private function atributos(array $datos): array
    {
        $modulos = array_key_exists('modulos_propios', $datos)
            ? ['modulos' => $datos['modulos_propios'] ? array_values($datos['modulos'] ?? []) : null]
            : [];

        return [
            ...$modulos,
            'nombre' => $datos['nombre'],
            'nombre_corto' => $datos['nombre_corto'],
            'razon_social' => $datos['razon_social'] ?? null,
            'rfc' => $datos['rfc'] ?? null,
            'correo_contacto' => $datos['correo_contacto'] ?? null,
            'telefono' => $datos['telefono'] ?? null,
            'dominio' => $datos['dominio'] ?? null,
            'plan_id' => $datos['plan_id'],
            'limite_alumnos' => $datos['limite_alumnos'] ?? null,
            'limite_usuarios' => $datos['limite_usuarios'] ?? null,
            'limite_planteles' => $datos['limite_planteles'] ?? null,
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function planes(): array
    {
        return Plan::query()->orderBy('orden')->get()->map(fn (Plan $p): array => [
            'id' => $p->id,
            'nombre' => $p->nombre,
            'activo' => $p->activo,
            'limite_alumnos' => $p->limite_alumnos,
            'limite_usuarios' => $p->limite_usuarios,
            'limite_planteles' => $p->limite_planteles,
            'modulos' => $p->modulos,
        ])->all();
    }
}
