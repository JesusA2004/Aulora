<?php

namespace Tests\Feature\Finanzas;

use App\Models\Pago;
use App\Services\Pdf\GeneradorPdf;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;
use Mockery\MockInterface;
use Tests\Concerns\ConInstitucion;
use Tests\TestCase;

class PermisosYAislamientoTest extends TestCase
{
    use ConDatosFinancieros, ConInstitucion, RefreshDatabase;

    /**
     * @return array<string, mixed>
     */
    private function pago(int $alumnoId): array
    {
        return [
            'alumno_id' => $alumnoId,
            'monto' => '100.00',
            'metodo' => 'efectivo',
            'pagado_en' => now()->toDateString(),
            'clave_idempotencia' => (string) Str::uuid(),
            'modo' => 'automatico',
        ];
    }

    public function test_consulta_puede_ver_pero_no_cobrar(): void
    {
        [$institucion, $usuario, $alumno] = $this->escenario('Consulta');

        $this->actingAs($usuario)->get('/finanzas')->assertOk();
        $this->actingAs($usuario)->get('/finanzas/pagos')->assertOk();
        $this->actingAs($usuario)->get('/finanzas/cargos')->assertOk();
        $this->actingAs($usuario)->get('/finanzas/becas')->assertOk();
        $this->actingAs($usuario)->post('/finanzas/pagos', $this->pago($alumno->id))->assertForbidden();
        $this->actingAs($usuario)->post('/finanzas/cargos/recargos')->assertForbidden();
        $this->actingAs($usuario)->get('/finanzas/conceptos')->assertForbidden();

        $this->enInstitucion($institucion, fn () => $this->assertSame(0, Pago::query()->count()));
    }

    public function test_caja_no_puede_cancelar_pagos_ni_generar_cargos(): void
    {
        [$institucion, $usuario, $alumno] = $this->escenario('Caja');
        $this->actingAs($usuario)->post('/finanzas/pagos', $this->pago($alumno->id))->assertSessionHasNoErrors();
        $pago = $this->enInstitucion($institucion, fn () => Pago::query()->sole());

        $this->actingAs($usuario)->post("/finanzas/pagos/{$pago->id}/cancelar", ['motivo' => 'Error de captura'])->assertForbidden();
        $this->actingAs($usuario)->post('/finanzas/cargos/colegiaturas', [])->assertForbidden();
        $this->actingAs($usuario)->post('/finanzas/becas', [])->assertForbidden();
    }

    public function test_control_escolar_no_entra_a_finanzas(): void
    {
        [, $usuario] = $this->escenario('Control escolar');

        $this->actingAs($usuario)->get('/finanzas')->assertForbidden();
    }

    public function test_no_puede_pagar_ni_ver_cargos_de_alumno_de_otra_institucion(): void
    {
        [, $usuario] = $this->escenario('Dirección');
        [$otra, , $ajeno, $cargoAjeno] = $this->escenario('Dirección');

        $this->actingAs($usuario)->post('/finanzas/pagos', $this->pago($ajeno->id))->assertSessionHasErrors('alumno_id');
        $this->actingAs($usuario)->get("/finanzas/estado-cuenta/{$ajeno->id}")->assertNotFound();
        $this->actingAs($usuario)->get("/finanzas/alumnos/{$ajeno->id}/pendientes")->assertNotFound();
        $this->actingAs($usuario)->post("/finanzas/cargos/{$cargoAjeno->id}/cancelar", ['motivo' => 'Intento ajeno'])->assertNotFound();

        $this->actingAs($usuario)->getJson('/finanzas/alumnos/buscar?q='.urlencode($ajeno->apellido_paterno))
            ->assertOk()
            ->assertJsonMissing(['id' => $ajeno->id]);

        $this->enInstitucion($otra, fn () => $this->assertSame(0, Pago::query()->count()));
    }

    public function test_no_puede_aplicar_un_pago_a_cargo_de_otro_alumno(): void
    {
        [$institucion, $usuario, $alumno] = $this->escenario('Dirección');
        [, , , $cargoAjeno] = $this->escenario('Dirección');

        $this->actingAs($usuario)->post('/finanzas/pagos', [
            ...$this->pago($alumno->id),
            'modo' => 'manual',
            'aplicaciones' => [$cargoAjeno->id => '100.00'],
        ])->assertSessionHasErrors("aplicaciones.{$cargoAjeno->id}");

        $this->enInstitucion($institucion, fn () => $this->assertSame(0, Pago::query()->count()));
    }

    public function test_pago_de_otra_institucion_responde_404(): void
    {
        [, $usuario] = $this->escenario('Dirección');
        [$otra, $otroUsuario, $ajeno] = $this->escenario('Dirección');
        $this->actingAs($otroUsuario)->post('/finanzas/pagos', $this->pago($ajeno->id))->assertSessionHasNoErrors();
        $pago = $this->enInstitucion($otra, fn () => Pago::query()->sole());

        $this->actingAs($usuario)->get("/finanzas/pagos/{$pago->id}/recibo")->assertNotFound();
        $this->actingAs($usuario)->getJson("/finanzas/pagos/{$pago->id}")->assertNotFound();
        $this->actingAs($usuario)->post("/finanzas/pagos/{$pago->id}/cancelar", ['motivo' => 'Intento ajeno'])->assertNotFound();
    }

    public function test_busqueda_de_alumnos_devuelve_saldo(): void
    {
        [, $usuario, $alumno] = $this->escenario('Caja');

        $this->actingAs($usuario)->getJson('/finanzas/alumnos/buscar?q='.urlencode($alumno->matricula))
            ->assertOk()
            ->assertJsonPath('alumnos.0.id', $alumno->id)
            ->assertJsonPath('alumnos.0.saldo', 2000);

        $this->actingAs($usuario)->getJson("/finanzas/alumnos/{$alumno->id}/pendientes")
            ->assertOk()
            ->assertJsonCount(2, 'cargos');
    }

    public function test_recibo_y_estado_de_cuenta_en_pdf(): void
    {
        [$institucion, $usuario, $alumno] = $this->escenario('Dirección');
        $this->actingAs($usuario)->post('/finanzas/pagos', $this->pago($alumno->id))->assertSessionHasNoErrors();
        $pago = $this->enInstitucion($institucion, fn () => Pago::query()->sole());

        $this->mock(GeneradorPdf::class, function (MockInterface $mock): void {
            $mock->shouldReceive('desdeVista')->twice()->withArgs(function (string $vista, array $datos): bool {
                // Renderiza la vista para comprobar que compila con datos reales.
                view($vista, $datos)->render();

                return in_array($vista, ['pdf.recibo', 'pdf.estado-cuenta'], true);
            })->andReturn('%PDF-1.4 prueba');
        });

        $this->actingAs($usuario)->get("/finanzas/pagos/{$pago->id}/recibo")
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');
        $this->actingAs($usuario)->get("/finanzas/estado-cuenta/{$alumno->id}/pdf")->assertOk();
    }

    public function test_estado_de_cuenta_muestra_saldo(): void
    {
        [, $usuario, $alumno] = $this->escenario('Consulta');

        $this->actingAs($usuario)->get("/finanzas/estado-cuenta/{$alumno->id}")
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $p) => $p
                ->component('finanzas/estado-cuenta')
                ->where('resumen.saldo', '2000.00')
                ->where('resumen.vencido', '1000.00')
                ->has('cargos', 2)
                ->has('movimientos', 2));
    }
}
