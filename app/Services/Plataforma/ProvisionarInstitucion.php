<?php

namespace App\Services\Plataforma;

use App\Enums\EstadoInstitucion;
use App\Models\Institucion;
use App\Models\User;
use App\Support\Permisos;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/**
 * Alta completa de una institución: registro, roles base y usuario de
 * Dirección. Todo en una transacción.
 */
class ProvisionarInstitucion
{
    public function __construct(private readonly InstitucionActual $contexto) {}

    /**
     * @param  array<string, mixed>  $datos  Atributos de la institución.
     * @param  array{name: string, apellidos?: string|null, email: string, password: string}|null  $director
     */
    public function ejecutar(array $datos, ?array $director = null): Institucion
    {
        return DB::transaction(function () use ($datos, $director): Institucion {
            $institucion = Institucion::query()->create([
                'estado' => EstadoInstitucion::Prueba,
                'prueba_hasta' => now()->addDays(30)->toDateString(),
                ...$datos,
                'slug' => $datos['slug'] ?? $this->slugDisponible((string) ($datos['nombre_corto'] ?? $datos['nombre'])),
            ]);

            self::asegurarPermisos();
            $this->crearRolesBase($institucion);

            if ($director !== null) {
                $this->contexto->dentroDe($institucion, function () use ($institucion, $director): void {
                    $usuario = User::query()->create([...$director, 'institucion_id' => $institucion->id]);
                    $usuario->forceFill(['email_verified_at' => now()])->save();
                    $usuario->assignRole('Dirección');
                });
            }

            return $institucion;
        });
    }

    public static function asegurarPermisos(): void
    {
        foreach (Permisos::todos() as $permiso) {
            Permission::findOrCreate($permiso, 'web');
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function crearRolesBase(Institucion $institucion): void
    {
        $this->contexto->dentroDe($institucion, function () use ($institucion): void {
            foreach (Permisos::ROLES_BASE as $nombre => $permisos) {
                $rol = Role::query()->firstOrCreate(['name' => $nombre, 'guard_name' => 'web', 'institucion_id' => $institucion->id]);
                $rol->syncPermissions($permisos === '*' ? Permisos::todos() : $permisos);
            }
        });

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    private function slugDisponible(string $base): string
    {
        $slug = Str::slug($base) ?: 'institucion';
        $candidato = $slug;
        $n = 2;

        while (Institucion::withTrashed()->where('slug', $candidato)->exists()) {
            $candidato = sprintf('%s-%d', $slug, $n++);
        }

        return $candidato;
    }
}
