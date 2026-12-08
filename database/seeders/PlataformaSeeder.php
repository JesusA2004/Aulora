<?php

namespace Database\Seeders;

use App\Enums\Modulo;
use App\Models\Plan;
use App\Models\User;
use App\Services\Plataforma\ProvisionarInstitucion;
use Illuminate\Database\Seeder;

/**
 * Datos mínimos de la plataforma: permisos, planes y un administrador global.
 * Los precios quedan vacíos (se cotizan) hasta que se definan en la
 * administración global.
 */
class PlataformaSeeder extends Seeder
{
    public function run(): void
    {
        ProvisionarInstitucion::asegurarPermisos();

        $base = [Modulo::ControlEscolar->value, Modulo::EstructuraAcademica->value];
        $todos = array_map(fn (Modulo $m): string => $m->value, Modulo::cases());

        $planes = [
            ['clave' => 'esencial', 'nombre' => 'Esencial', 'descripcion' => 'Control escolar y estructura académica para un plantel.', 'limite_alumnos' => 400, 'limite_usuarios' => 10, 'limite_planteles' => 1, 'modulos' => $base, 'orden' => 1],
            ['clave' => 'institucional', 'nombre' => 'Institucional', 'descripcion' => 'Control escolar, cobranza, punto de venta, personal y reportes para colegios con varios niveles.', 'limite_alumnos' => 1500, 'limite_usuarios' => 40, 'limite_planteles' => 3, 'modulos' => [...$base, Modulo::Finanzas->value, Modulo::Reportes->value, Modulo::RecursosHumanos->value, Modulo::Inventario->value, Modulo::PuntoDeVenta->value], 'orden' => 2],
            ['clave' => 'red', 'nombre' => 'Red educativa', 'descripcion' => 'Todos los módulos, planteles ilimitados y acompañamiento dedicado.', 'limite_alumnos' => null, 'limite_usuarios' => null, 'limite_planteles' => null, 'modulos' => $todos, 'orden' => 3],
        ];

        foreach ($planes as $plan) {
            Plan::query()->updateOrCreate(['clave' => $plan['clave']], $plan);
        }

        $admin = User::query()->firstOrNew(['email' => 'plataforma@aulora.test']);
        $admin->forceFill([
            'name' => 'Equipo',
            'apellidos' => 'Aulora',
            'password' => 'password',
            'institucion_id' => null,
            'es_admin_plataforma' => true,
            'email_verified_at' => now(),
        ])->save();
    }
}
