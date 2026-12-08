<?php

namespace App\Http\Controllers\Administracion;

use App\Http\Controllers\Controller;
use App\Http\Requests\Administracion\GuardarUsuarioRequest;
use App\Models\Institucion;
use App\Models\User;
use App\Services\Administracion\AccesoUsuarios;
use App\Services\Administracion\Bitacora;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\Models\Role;

/**
 * Usuarios de la institución: alta por invitación, roles, activación y
 * recuperación de acceso. Los usuarios no tienen scope global, así que toda
 * consulta se limita aquí a la institución activa.
 */
class UsuarioController extends Controller
{
    public function __construct(
        private readonly InstitucionActual $contexto,
        private readonly AccesoUsuarios $acceso,
    ) {}

    public function index(Request $request): Response
    {
        $institucion = $this->contexto->obtenerOFallar();
        $buscar = trim((string) $request->query('buscar', ''));
        $estado = (string) $request->query('estado', '');
        $rol = $request->integer('rol') ?: null;

        $usuarios = $this->consulta()
            ->with('roles:id,name')
            ->when($buscar !== '', fn (Builder $q) => $q->where(fn (Builder $q) => $q
                ->where('name', 'like', "%{$buscar}%")
                ->orWhere('apellidos', 'like', "%{$buscar}%")
                ->orWhere('email', 'like', "%{$buscar}%")))
            ->when($estado === 'activos', fn (Builder $q) => $q->where('activo', true))
            ->when($estado === 'inactivos', fn (Builder $q) => $q->where('activo', false))
            ->when($rol !== null, fn (Builder $q) => $q->whereHas('roles', fn (Builder $r) => $r->where('roles.id', $rol)))
            ->orderByDesc('activo')
            ->orderBy('name')
            ->paginate(25)
            ->withQueryString()
            ->through(fn (User $u): array => $this->presentar($u, $request->user()));

        return Inertia::render('administracion/usuarios/index', [
            'usuarios' => $usuarios,
            'filtros' => ['buscar' => $buscar, 'estado' => $estado, 'rol' => $rol],
            'roles' => $this->roles(),
            'totales' => [
                'todos' => $this->consulta()->count(),
                'activos' => $this->consulta()->where('activo', true)->count(),
                'inactivos' => $this->consulta()->where('activo', false)->count(),
            ],
            'limite' => $institucion->limite('usuarios'),
        ]);
    }

    public function store(GuardarUsuarioRequest $request): RedirectResponse
    {
        $institucion = $this->contexto->obtenerOFallar();
        $this->verificarLimite($institucion);

        $datos = $request->validated();
        $temporal = $this->acceso->contrasenaTemporal();

        $usuario = DB::transaction(function () use ($datos, $institucion, $temporal): User {
            $usuario = User::query()->create([
                'name' => $datos['name'],
                'apellidos' => $datos['apellidos'] ?? null,
                'email' => $datos['email'],
                'telefono' => $datos['telefono'] ?? null,
                'password' => $temporal,
                'institucion_id' => $institucion->id,
            ]);
            $usuario->forceFill(['email_verified_at' => now()])->save();
            $usuario->syncRoles($this->rolesPorId($datos['roles']));

            return $usuario;
        });

        Bitacora::registrar('usuarios', sprintf('Dio de alta a %s', $usuario->nombreCompleto()), $usuario, 'created', propiedades: [
            'correo' => $usuario->email,
            'roles' => $usuario->getRoleNames()->all(),
            'acceso' => $datos['acceso'] === 'enlace' ? 'Enlace por correo' : 'Contraseña temporal',
        ]);

        if ($datos['acceso'] === 'contrasena') {
            Inertia::flash('credenciales', ['nombre' => $usuario->nombreCompleto(), 'correo' => $usuario->email, 'contrasena' => $temporal]);
            Inertia::flash('toast', ['type' => 'success', 'message' => 'Usuario creado. Comparte la contraseña temporal: no se volverá a mostrar.']);
        } else {
            $error = $this->acceso->enviarEnlace($usuario);
            Inertia::flash('toast', $error === null
                ? ['type' => 'success', 'message' => "Usuario creado. Enviamos el enlace de acceso a {$usuario->email}."]
                : ['type' => 'warning', 'message' => "Usuario creado, pero el enlace no se envió: {$error}"]);
        }

        return back();
    }

    public function update(GuardarUsuarioRequest $request, int $usuario): RedirectResponse
    {
        $modelo = $this->encontrar($usuario);
        $datos = $request->validated();
        $roles = $this->rolesPorId($datos['roles']);

        if ($this->esDireccion($modelo) && ! collect($roles)->contains('name', 'Dirección') && ! $this->quedaOtraDireccion($modelo)) {
            throw ValidationException::withMessages(['roles' => 'Debe quedar al menos una persona activa con el rol Dirección.']);
        }

        $anteriores = $modelo->getRoleNames()->sort()->values()->all();
        $modelo->fill([
            'name' => $datos['name'],
            'apellidos' => $datos['apellidos'] ?? null,
            'email' => $datos['email'],
            'telefono' => $datos['telefono'] ?? null,
        ]);
        $cambios = Bitacora::cambios($modelo);

        DB::transaction(function () use ($modelo, $roles): void {
            $modelo->save();
            $modelo->syncRoles($roles);
        });

        $nuevos = $modelo->getRoleNames()->sort()->values()->all();

        if ($anteriores !== $nuevos) {
            $cambios['attributes']['roles'] = implode(', ', $nuevos);
            $cambios['old']['roles'] = implode(', ', $anteriores);
        }

        if ($cambios !== []) {
            Bitacora::registrar('usuarios', sprintf('Editó a %s', $modelo->nombreCompleto()), $modelo, 'updated', $cambios);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Usuario actualizado.']);

        return back();
    }

    public function estado(Request $request, int $usuario): RedirectResponse
    {
        $modelo = $this->encontrar($usuario);
        $activar = $request->boolean('activo');

        if ($modelo->is($request->user()) && ! $activar) {
            throw ValidationException::withMessages(['activo' => 'No puedes desactivar tu propia cuenta.']);
        }

        if (! $activar && $this->esDireccion($modelo) && ! $this->quedaOtraDireccion($modelo)) {
            throw ValidationException::withMessages(['activo' => 'Debe quedar al menos una persona activa con el rol Dirección.']);
        }

        if ($activar && ! $modelo->activo) {
            $this->verificarLimite($this->contexto->obtenerOFallar());
        }

        if ($modelo->activo !== $activar) {
            $modelo->forceFill(['activo' => $activar])->save();

            if (! $activar) {
                DB::table('sessions')->where('user_id', $modelo->id)->delete();
            }

            Bitacora::registrar('usuarios', sprintf('%s a %s', $activar ? 'Reactivó' : 'Desactivó', $modelo->nombreCompleto()), $modelo, 'updated', [
                'attributes' => ['activo' => $activar],
                'old' => ['activo' => ! $activar],
            ]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => $activar ? 'Usuario reactivado.' : 'Usuario desactivado. Ya no puede iniciar sesión.']);

        return back();
    }

    public function reenviarAcceso(int $usuario): RedirectResponse
    {
        $modelo = $this->encontrar($usuario);

        if (! $modelo->activo) {
            throw ValidationException::withMessages(['acceso' => 'Reactiva al usuario antes de enviarle acceso.']);
        }

        $error = $this->acceso->enviarEnlace($modelo);

        if ($error !== null) {
            throw ValidationException::withMessages(['acceso' => $error]);
        }

        Bitacora::registrar('usuarios', sprintf('Envió enlace de acceso a %s', $modelo->nombreCompleto()), $modelo, 'acceso');
        Inertia::flash('toast', ['type' => 'success', 'message' => "Enlace de acceso enviado a {$modelo->email}."]);

        return back();
    }

    public function restablecerDosPasos(int $usuario): RedirectResponse
    {
        $modelo = $this->encontrar($usuario);
        $this->acceso->restablecerDosPasos($modelo);

        Bitacora::registrar('usuarios', sprintf('Restableció la verificación en dos pasos de %s', $modelo->nombreCompleto()), $modelo, 'seguridad');
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Verificación en dos pasos restablecida. La persona podrá configurarla de nuevo.']);

        return back();
    }

    /**
     * @return Builder<User>
     */
    private function consulta(): Builder
    {
        return User::query()->where('institucion_id', $this->contexto->obtenerOFallar()->id);
    }

    private function encontrar(int $id): User
    {
        return $this->consulta()->findOrFail($id);
    }

    /**
     * @return list<array{id: int, nombre: string}>
     */
    private function roles(): array
    {
        return Role::query()
            ->where('institucion_id', $this->contexto->id())
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (Role $r): array => ['id' => $r->id, 'nombre' => $r->name])
            ->all();
    }

    /**
     * @param  list<int>  $ids
     * @return list<Role>
     */
    private function rolesPorId(array $ids): array
    {
        return Role::query()->where('institucion_id', $this->contexto->id())->whereIn('id', $ids)->get()->all();
    }

    private function esDireccion(User $usuario): bool
    {
        return $usuario->activo && $usuario->hasRole('Dirección');
    }

    private function quedaOtraDireccion(User $excluir): bool
    {
        return $this->consulta()
            ->where('activo', true)
            ->whereKeyNot($excluir->id)
            ->whereHas('roles', fn (Builder $r) => $r->where('roles.name', 'Dirección'))
            ->exists();
    }

    private function verificarLimite(Institucion $institucion): void
    {
        $limite = $institucion->limite('usuarios');

        if ($limite !== null && $this->consulta()->where('activo', true)->count() >= $limite) {
            throw ValidationException::withMessages([
                'limite' => "Tu plan permite {$limite} usuarios activos. Desactiva a alguien o pide a Aulora ampliar el plan.",
            ]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function presentar(User $usuario, ?User $actual): array
    {
        return [
            'id' => $usuario->id,
            'name' => $usuario->name,
            'apellidos' => $usuario->apellidos,
            'nombre' => $usuario->nombreCompleto(),
            'email' => $usuario->email,
            'telefono' => $usuario->telefono,
            'activo' => $usuario->activo,
            'roles' => $usuario->roles->map(fn (Role $r): array => ['id' => $r->id, 'nombre' => $r->name])->values(),
            'dos_pasos' => $usuario->two_factor_confirmed_at !== null,
            'ultimo_acceso_en' => $usuario->ultimo_acceso_en?->toIso8601String(),
            'creado_en' => $usuario->created_at?->toIso8601String(),
            'es_tu' => $actual !== null && $usuario->is($actual),
        ];
    }
}
