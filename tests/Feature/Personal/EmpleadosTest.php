<?php

namespace Tests\Feature\Personal;

use App\Models\Empleado;
use App\Services\Pdf\GeneradorPdf;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Concerns\ConInstitucion;
use Tests\Feature\Expedientes\AyudasExpedientes;
use Tests\TestCase;

class EmpleadosTest extends TestCase
{
    use AyudasExpedientes, ConInstitucion, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
    }

    private function datos(array $extra = []): array
    {
        return [
            'nombre' => 'Rosa', 'apellido_paterno' => 'Méndez', 'apellido_materno' => 'Luna', 'tipo' => 'docente',
            'puesto' => 'Docente de inglés', 'estatus' => 'activo', 'rfc' => 'MELR850101AB1', 'curp' => 'MELR850101MJCNNS09',
            'nss' => '12345678901', 'telefono' => '33 1234 5678', 'correo' => 'rosa@colegio.test', ...$extra,
        ];
    }

    public function test_direccion_da_de_alta_y_edita_empleados(): void
    {
        [$colegio, $director] = $this->institucionYUsuario('Dirección');

        $this->actingAs($director)->post('/personal', $this->datos())->assertRedirect()->assertSessionHasNoErrors();
        $empleado = $this->enInstitucion($colegio, fn () => Empleado::query()->sole());
        $this->assertSame('E-0001', $empleado->numero_empleado);
        $this->assertSame('3312345678', $empleado->telefono);

        $this->put("/personal/{$empleado->id}", $this->datos(['puesto' => 'Coordinadora']))->assertSessionHasNoErrors();
        $this->assertSame('Coordinadora', $empleado->refresh()->puesto);

        $this->get("/personal/{$empleado->id}")->assertOk()->assertInertia(fn ($p) => $p
            ->component('personal/show')->where('empleado.rfc', 'MELR850101AB1'));

        $this->post('/personal', $this->datos(['curp' => 'MALA']))->assertSessionHasErrors('curp');
    }

    public function test_sin_personal_gestionar_no_ve_datos_sensibles_ni_edita(): void
    {
        [$colegio, $escolar] = $this->institucionYUsuario('Control escolar');
        $empleado = $this->enInstitucion($colegio, fn () => Empleado::query()->create([
            'numero_empleado' => 'E-0001', 'nombre' => 'Ana', 'apellido_paterno' => 'Ruiz', 'tipo' => 'docente', 'rfc' => 'RUAA850101AB1', 'nss' => '12345678901',
        ]));

        $this->actingAs($escolar)->get("/personal/{$empleado->id}")->assertOk()->assertInertia(fn ($p) => $p
            ->where('empleado.rfc', null)->where('empleado.nss', null)->where('puedeGestionar', false));
        $this->put("/personal/{$empleado->id}", $this->datos())->assertForbidden();
        $this->post('/personal', $this->datos())->assertForbidden();
    }

    public function test_caja_no_ve_personal(): void
    {
        [, $caja] = $this->institucionYUsuario('Caja');

        $this->actingAs($caja)->get('/personal')->assertForbidden();
    }

    public function test_aislamiento_de_personal_y_sus_documentos(): void
    {
        Storage::fake('local');
        app()->instance(GeneradorPdf::class, new class extends GeneradorPdf
        {
            public function desdeVista(string $vista, array $datos, array $opciones = []): string
            {
                return '%PDF-1.4 falso';
            }
        });

        [, $directorA] = $this->institucionYUsuario('Dirección');
        [$colegioB, $directorB] = $this->institucionYUsuario('Dirección');
        $empleadoB = $this->enInstitucion($colegioB, fn () => Empleado::query()->create([
            'numero_empleado' => 'E-0001', 'nombre' => 'Beto', 'apellido_paterno' => 'Sosa', 'tipo' => 'docente',
        ]));

        $idDoc = $this->actingAs($directorB)->postJson("/expedientes/empleado/{$empleadoB->id}/documentos", [
            'nombre' => 'Currículum vitae', 'fotos' => [UploadedFile::fake()->image('cv1.jpg'), UploadedFile::fake()->image('cv2.jpg')],
        ])->assertCreated()->json('documento.id');

        $this->actingAs($directorA);
        $this->get("/personal/{$empleadoB->id}")->assertNotFound();
        $this->put("/personal/{$empleadoB->id}", $this->datos())->assertNotFound();
        $this->getJson("/expedientes/empleado/{$empleadoB->id}/documentos")->assertNotFound();
        $this->get("/expedientes/documentos/{$idDoc}/ver")->assertNotFound();
        $this->get('/personal')->assertOk()->assertInertia(fn ($p) => $p->component('personal/index')->where('empleados.total', 0));
    }
}
