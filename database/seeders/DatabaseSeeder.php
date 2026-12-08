<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seeders de demostración por módulo. Cada uno recorre las instituciones
     * con InstitucionActual::dentroDe(). Se ejecutan solo si existen.
     *
     * @var list<class-string<Seeder>>
     */
    private const DEMO_MODULOS = [
        Demo\ExpedientesDemoSeeder::class,
        Demo\PersonalDemoSeeder::class,
        Demo\FinanzasDemoSeeder::class,
        Demo\PuntoDeVentaDemoSeeder::class,
        Demo\ReportesDemoSeeder::class,
        Demo\AdministracionDemoSeeder::class,
        Demo\PlataformaDemoSeeder::class,
        Demo\StudioDemoSeeder::class,
    ];

    public function run(): void
    {
        $this->call(PlataformaSeeder::class);

        if (app()->environment(['local', 'testing'])) {
            $this->call(InstitucionesDemoSeeder::class);

            foreach (self::DEMO_MODULOS as $seeder) {
                if (class_exists($seeder)) {
                    $this->call($seeder);
                }
            }
        }
    }
}
