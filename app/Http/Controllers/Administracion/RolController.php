<?php

namespace App\Http\Controllers\Administracion;

use App\Http\Controllers\Controller;
use App\Http\Requests\Administracion\GuardarRolRequest;
use App\Services\Administracion\Bitacora;
use App\Support\Permisos;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/**
 * Roles de la institución con su matriz de permisos. Los roles base no se
 * eliminan ni se renombran; Dirección conserva siempre todos los permisos.
 */
class RolController extends Controller
{
    private const DIRECCION = 'Dirección';

    public function __construct(private readonly InstitucionActual $contexto) {}

    public function index(): Response
    {
        $usuariosPorRol = DB::table('model_has_roles')
            ->where('institucion_id', $this->contexto->id())
            ->selectRaw('role_id, count(*) as total')
            ->groupBy('role_id')
            ->pluck('total', 'role_id');

        $roles = $this->consulta()
            ->with('permissions:id,name')
            ->orderBy('id')
            ->get()
            ->map(fn (Role $rol): array => [
                'id' => $rol->id,
                'nombre' => $rol->name,
                'base' => array_key_exists($rol->name, Permisos::ROLES_BASE),
                'bloqueado' => $rol->name === self::DIRECCION,
                'permisos' => $rol->permissions->pluck('name')->values(),
                'usuarios' => (int) ($usuariosPorRol[$rol->id] ?? 0),
            ]);

        return Inertia::render('administracion/roles/index', [
            'roles' => $roles,
            'catalogo' => Permisos::paraInterfaz(),
        ]);
    }

    public function store(GuardarRolRequest $request): RedirectResponse
    {
        $datos = $request->validated();

        $rol = Role::create(['name' => $datos['nombre'], 'guard_name' => 'web', 'institucion_id' => $this->contexto->id()]);
        $rol->syncPermissions($this->permisos($datos['permisos']));
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        Bitacora::registrar('roles', sprintf('Creó el rol %s', $rol->name), $rol, 'created', propiedades: ['permisos' => $datos['permisos']]);
        Inertia::flash('toast', ['type' => 'success', 'message' => "Rol «{$rol->name}» creado."]);

        return back();
    }

    public function update(GuardarRolRequest $request, int $rol): RedirectResponse
    {
        $modelo = $this->encontrar($rol);
        $datos = $request->validated();

        if ($modelo->name === self::DIRECCION) {
            throw ValidationException::withMessages(['permisos' => 'Dirección conserva todos los permisos para que la institución nunca quede sin administración.']);
        }

        $base = array_key_exists($modelo->name, Permisos::ROLES_BASE);

        if ($base && $datos['nombre'] !== $modelo->name) {
            throw ValidationException::withMessages(['nombre' => 'Los roles base no se pueden renombrar.']);
        }

        $antes = $modelo->permissions->pluck('name')->sort()->values()->all();
        $nombreAnterior = $modelo->name;

        $modelo->name = $datos['nombre'];
        $modelo->save();
        $modelo->syncPermissions($this->permisos($datos['permisos']));
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $despues = collect($datos['permisos'])->sort()->values()->all();

        Bitacora::registrar('roles', sprintf('Editó el rol %s', $modelo->name), $modelo, 'updated', [
            'attributes' => array_filter(['nombre' => $nombreAnterior !== $modelo->name ? $modelo->name : null]),
        ], [
            'agregados' => array_values(array_diff($despues, $antes)),
            'quitados' => array_values(array_diff($antes, $despues)),
        ]);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Rol actualizado.']);

        return back();
    }

    public function destroy(int $rol): RedirectResponse
    {
        $modelo = $this->encontrar($rol);

        if (array_key_exists($modelo->name, Permisos::ROLES_BASE)) {
            throw ValidationException::withMessages(['rol' => 'Los roles base no se pueden eliminar.']);
        }

        $asignados = DB::table('model_has_roles')->where('institucion_id', $this->contexto->id())->where('role_id', $modelo->id)->count();

        if ($asignados > 0) {
            throw ValidationException::withMessages(['rol' => sprintf('El rol está asignado a %d %s. Cámbiales el rol antes de eliminarlo.', $asignados, $asignados === 1 ? 'usuario' : 'usuarios')]);
        }

        $nombre = $modelo->name;
        $modelo->delete();
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        Bitacora::registrar('roles', sprintf('Eliminó el rol %s', $nombre), null, 'deleted');
        Inertia::flash('toast', ['type' => 'success', 'message' => "Rol «{$nombre}» eliminado."]);

        return back();
    }

    /**
     * @return Builder<Role>
     */
    private function consulta(): Builder
    {
        return Role::query()->where('institucion_id', $this->contexto->obtenerOFallar()->id);
    }

    private function encontrar(int $id): Role
    {
        /** @var Role */
        return $this->consulta()->findOrFail($id);
    }

    /**
     * @param  list<string>  $nombres
     * @return list<Permission>
     */
    private function permisos(array $nombres): array
    {
        return Permission::query()->whereIn('name', $nombres)->where('guard_name', 'web')->get()->all();
    }
}
