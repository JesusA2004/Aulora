<?php

namespace Tests\Feature\Expedientes;

use App\Models\AvisoPrivacidad;
use App\Models\Empleado;
use App\Models\Institucion;
use App\Models\TipoDocumento;
use App\Support\Tenancy\InstitucionActual;
use Database\Seeders\Demo\ExpedientesDemoSeeder;
use Database\Seeders\Demo\PersonalDemoSeeder;
use Database\Seeders\InstitucionesDemoSeeder;
use Database\Seeders\PlataformaSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class SeedersDemoTest extends TestCase
{
    use RefreshDatabase;

    public function test_los_seeders_de_expedientes_y_personal_son_repetibles(): void
    {
        Storage::fake('local');
        $this->seed([PlataformaSeeder::class, InstitucionesDemoSeeder::class, ExpedientesDemoSeeder::class, PersonalDemoSeeder::class]);
        $this->seed([ExpedientesDemoSeeder::class, PersonalDemoSeeder::class]);

        $institucion = Institucion::query()->firstOrFail();
        app(InstitucionActual::class)->dentroDe($institucion, function (): void {
            $this->assertSame(7, TipoDocumento::query()->where('aplica_a', 'alumno')->count());
            $this->assertSame(9, TipoDocumento::query()->where('aplica_a', 'empleado')->count());
            $this->assertTrue(AvisoPrivacidad::vigente()?->version === '1.0');
            $this->assertSame(16, Empleado::query()->count());
        });
    }
}
