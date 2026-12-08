<?php

namespace Database\Seeders\Demo;

use App\Models\Actividad;
use App\Models\Institucion;
use App\Models\User;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/**
 * Administración de Colegio Valle Alto: un rol personalizado, una cuenta
 * desactivada y movimientos en la bitácora. Se puede ejecutar más de una vez.
 */
class AdministracionDemoSeeder extends Seeder
{
    public function run(InstitucionActual $contexto): void
    {
        $valle = Institucion::query()->where('slug', 'valle-alto')->first();

        if ($valle === null) {
            return;
        }

        $contexto->dentroDe($valle, function () use ($valle): void {
            $rol = Role::query()->firstOrCreate(['name' => 'Coordinación académica', 'guard_name' => 'web', 'institucion_id' => $valle->id]);
            $rol->syncPermissions(['alumnos.ver', 'alumnos.editar', 'inscripciones.gestionar', 'estructura.ver', 'expedientes.ver', 'reportes.ver']);
            app(PermissionRegistrar::class)->forgetCachedPermissions();

            $coordinadora = User::query()->firstOrNew(['email' => 'coordinacion@vallealto.test']);
            $coordinadora->forceFill([
                'name' => 'Teresa',
                'apellidos' => 'Luna Barragán',
                'password' => 'password',
                'institucion_id' => $valle->id,
                'email_verified_at' => now(),
            ])->save();
            $coordinadora->syncRoles([$rol]);

            $exempleado = User::query()->firstOrNew(['email' => 'prefectura@vallealto.test']);
            $exempleado->forceFill([
                'name' => 'Jorge',
                'apellidos' => 'Medina Solís',
                'password' => 'password',
                'institucion_id' => $valle->id,
                'activo' => false,
                'email_verified_at' => now(),
            ])->save();
            $exempleado->syncRoles(['Consulta']);

            if (Actividad::query()->whereIn('log_name', ['usuarios', 'roles', 'institucion'])->exists()) {
                return;
            }

            $directora = User::query()->where('email', 'direccion@vallealto.test')->first();
            $registros = [
                [20, 'roles', 'created', 'Creó el rol Coordinación académica', $rol, [], ['permisos' => $rol->permissions->pluck('name')->all()]],
                [19, 'usuarios', 'created', 'Dio de alta a Teresa Luna Barragán', $coordinadora, [], ['correo' => $coordinadora->email, 'roles' => ['Coordinación académica'], 'acceso' => 'Enlace por correo']],
                [12, 'institucion', 'updated', 'Actualizó los datos de la institución', $valle, ['attributes' => ['telefono' => '3331234567'], 'old' => ['telefono' => '3339876543']], []],
                [6, 'usuarios', 'updated', 'Desactivó a Jorge Medina Solís', $exempleado, ['attributes' => ['activo' => false], 'old' => ['activo' => true]], []],
                [2, 'usuarios', 'acceso', 'Envió enlace de acceso a Lucía Ortega Paz', User::query()->where('email', 'caja@vallealto.test')->first(), [], []],
            ];

            foreach ($registros as [$dias, $log, $evento, $descripcion, $sujeto, $cambios, $propiedades]) {
                $registro = activity($log)->event($evento)->withProperties($propiedades)->createdAt(now()->subDays($dias)->setTime(9, 30));

                if ($sujeto !== null) {
                    $registro->performedOn($sujeto);
                }

                if ($directora !== null) {
                    $registro->causedBy($directora);
                }

                if ($cambios !== []) {
                    $registro->withChanges($cambios);
                }

                $registro->log($descripcion);
            }
        });
    }
}
