<?php

namespace Tests\Feature\Finanzas;

use App\Enums\EstadoCargo;
use App\Enums\MetodoPago;
use App\Models\Actividad;
use App\Models\Pago;
use App\Services\Finanzas\RegistrarPago;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Tests\Concerns\ConInstitucion;
use Tests\TestCase;

class RegistrarPagoTest extends TestCase
{
    use ConDatosFinancieros, ConInstitucion, RefreshDatabase;

    /**
     * @param  array<string, mixed>  $extra
     * @return array<string, mixed>
     */
    private function datos(int $alumnoId, array $extra = []): array
    {
        return [
            'alumno_id' => $alumnoId,
            'monto' => '1500.00',
            'metodo' => 'efectivo',
            'pagado_en' => now()->toDateString(),
            'clave_idempotencia' => (string) Str::uuid(),
            'modo' => 'automatico',
            ...$extra,
        ];
    }

    public function test_aplica_el_pago_por_antiguedad_y_actualiza_estados(): void
    {
        [$institucion, $usuario, $alumno, $viejo, $nuevo] = $this->escenario('Caja');

        $this->actingAs($usuario)
            ->from('/finanzas/pagos')
            ->post('/finanzas/pagos', $this->datos($alumno->id))
            ->assertSessionHasNoErrors()
            ->assertRedirect('/finanzas/pagos');

        $this->enInstitucion($institucion, function () use ($viejo, $nuevo, $usuario): void {
            $this->assertSame(EstadoCargo::Pagado, $viejo->refresh()->estado);
            $this->assertSame('1000.00', (string) $viejo->pagado);
            $this->assertSame(EstadoCargo::Parcial, $nuevo->refresh()->estado);
            $this->assertSame('500.00', (string) $nuevo->pagado);

            $pago = Pago::query()->sole();
            $this->assertSame('P-000001', $pago->folio);
            $this->assertSame($usuario->id, $pago->registrado_por);
            $this->assertCount(2, $pago->aplicaciones);
            $this->assertTrue(Actividad::query()->where('event', 'pago_registrado')->exists());
        });
    }

    public function test_aplicacion_manual_a_un_cargo_especifico(): void
    {
        [$institucion, $usuario, $alumno, $viejo, $nuevo] = $this->escenario('Caja');

        $this->actingAs($usuario)
            ->post('/finanzas/pagos', $this->datos($alumno->id, [
                'monto' => '400.00',
                'modo' => 'manual',
                'aplicaciones' => [$nuevo->id => '400.00'],
            ]))
            ->assertSessionHasNoErrors();

        $this->enInstitucion($institucion, function () use ($viejo, $nuevo): void {
            $this->assertSame('0.00', (string) $viejo->refresh()->pagado);
            $this->assertSame('400.00', (string) $nuevo->refresh()->pagado);
            $this->assertSame(EstadoCargo::Parcial, $nuevo->estado);
        });
    }

    public function test_el_mismo_uuid_dos_veces_registra_un_solo_pago(): void
    {
        [$institucion, $usuario, $alumno, $viejo] = $this->escenario('Caja');
        $datos = $this->datos($alumno->id, ['monto' => '300.00']);

        $this->actingAs($usuario)->post('/finanzas/pagos', $datos)->assertSessionHasNoErrors();
        $this->actingAs($usuario)->post('/finanzas/pagos', $datos)->assertSessionHasNoErrors();

        $this->enInstitucion($institucion, function () use ($viejo): void {
            $this->assertSame(1, Pago::query()->count());
            $this->assertSame('300.00', (string) $viejo->refresh()->pagado);
        });
    }

    public function test_no_permite_aplicar_mas_que_el_saldo(): void
    {
        [$institucion, $usuario, $alumno, $viejo] = $this->escenario('Caja');

        $this->actingAs($usuario)
            ->post('/finanzas/pagos', $this->datos($alumno->id, ['monto' => '2500.00']))
            ->assertSessionHasErrors('monto');

        $this->actingAs($usuario)
            ->post('/finanzas/pagos', $this->datos($alumno->id, [
                'monto' => '1200.00',
                'modo' => 'manual',
                'aplicaciones' => [$viejo->id => '1200.00'],
            ]))
            ->assertSessionHasErrors("aplicaciones.{$viejo->id}");

        $this->actingAs($usuario)
            ->post('/finanzas/pagos', $this->datos($alumno->id, [
                'monto' => '900.00',
                'modo' => 'manual',
                'aplicaciones' => [$viejo->id => '500.00'],
            ]))
            ->assertSessionHasErrors('aplicaciones');

        $this->enInstitucion($institucion, fn () => $this->assertSame(0, Pago::query()->count()));
    }

    public function test_folios_consecutivos_por_institucion(): void
    {
        [$institucion, $usuario, $alumno] = $this->escenario('Caja');
        [$otra, $otroUsuario, $otroAlumno] = $this->escenario('Caja');

        foreach (['100.00', '100.00', '100.00'] as $monto) {
            $this->actingAs($usuario)->post('/finanzas/pagos', $this->datos($alumno->id, ['monto' => $monto]))->assertSessionHasNoErrors();
        }
        $this->actingAs($otroUsuario)->post('/finanzas/pagos', $this->datos($otroAlumno->id, ['monto' => '50.00']))->assertSessionHasNoErrors();

        $this->enInstitucion($institucion, fn () => $this->assertSame(['P-000001', 'P-000002', 'P-000003'], Pago::query()->orderBy('id')->pluck('folio')->all()));
        $this->enInstitucion($otra, fn () => $this->assertSame(['P-000001'], Pago::query()->pluck('folio')->all()));
    }

    public function test_cancelar_pago_revierte_aplicaciones_y_conserva_el_registro(): void
    {
        [$institucion, , $alumno, $viejo, $nuevo] = $this->escenario();
        $contador = $this->usuarioCon($institucion, 'Contabilidad');

        $this->actingAs($contador)->post('/finanzas/pagos', $this->datos($alumno->id))->assertSessionHasNoErrors();
        $pago = $this->enInstitucion($institucion, fn () => Pago::query()->sole());

        $this->actingAs($contador)->post("/finanzas/pagos/{$pago->id}/cancelar", ['motivo' => ''])->assertSessionHasErrors('motivo');
        $this->actingAs($contador)->post("/finanzas/pagos/{$pago->id}/cancelar", ['motivo' => 'Cheque sin fondos'])->assertSessionHasNoErrors();

        $this->enInstitucion($institucion, function () use ($pago, $viejo, $nuevo, $contador): void {
            $pago->refresh();
            $this->assertNotNull($pago->cancelado_en);
            $this->assertSame('Cheque sin fondos', $pago->motivo_cancelacion);
            $this->assertSame($contador->id, $pago->cancelado_por);
            $this->assertSame('0.00', (string) $viejo->refresh()->pagado);
            $this->assertSame(EstadoCargo::Vencido, $viejo->estado);
            $this->assertSame(EstadoCargo::Pendiente, $nuevo->refresh()->estado);
            $this->assertCount(2, $pago->aplicaciones()->get());
            $this->assertTrue(Actividad::query()->where('event', 'pago_cancelado')->exists());
        });

        // Cancelar dos veces no vuelve a revertir.
        $this->actingAs($contador)->post("/finanzas/pagos/{$pago->id}/cancelar", ['motivo' => 'Otra vez'])->assertSessionHasErrors('motivo');
    }

    public function test_contrato_del_servicio_para_punto_de_venta(): void
    {
        [$institucion, $usuario, $alumno, $viejo] = $this->escenario('Caja');

        $this->enInstitucion($institucion, function () use ($alumno, $viejo, $usuario): void {
            $servicio = app(RegistrarPago::class);
            $clave = (string) Str::uuid();
            $pago = $servicio->ejecutar($alumno, '250.50', MetodoPago::TarjetaDebito, $clave, now(), 'POS-1', [$viejo->id => '250.50'], $usuario);
            $repetido = $servicio->ejecutar($alumno, '250.50', MetodoPago::TarjetaDebito, $clave, now(), 'POS-1', [$viejo->id => '250.50'], $usuario);

            $this->assertSame($pago->id, $repetido->id);
            $this->assertSame('250.50', (string) $viejo->refresh()->pagado);

            $this->expectException(ValidationException::class);
            $servicio->ejecutar($alumno, '0', MetodoPago::Efectivo, (string) Str::uuid(), now());
        });
    }
}
