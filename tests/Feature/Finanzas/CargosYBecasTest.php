<?php

namespace Tests\Feature\Finanzas;

use App\Enums\EstadoCargo;
use App\Enums\TipoBeca;
use App\Models\Beca;
use App\Models\Cargo;
use App\Models\ConceptoCobro;
use App\Models\Grupo;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;
use Tests\Concerns\ConInstitucion;
use Tests\TestCase;

class CargosYBecasTest extends TestCase
{
    use ConDatosFinancieros, ConInstitucion, RefreshDatabase;

    public function test_genera_colegiaturas_con_beca_como_descuento_sin_duplicar(): void
    {
        [$institucion, $usuario] = $this->institucionConUsuario('Contabilidad');
        $usuario->refresh(); // Carga los valores por omisión de la BD (activo).

        [$concepto, $becado, $grupo] = $this->enInstitucion($institucion, function (): array {
            $ciclo = $this->cicloActual();
            $grupo = Grupo::factory()->create(['ciclo_escolar_id' => $ciclo->id]);
            $concepto = $this->concepto(['monto' => '4600.00']);
            $becado = $this->alumnoInscrito($grupo);
            $this->alumnoInscrito($grupo);
            $this->alumnoInscrito(); // otro grupo
            Beca::query()->create(['alumno_id' => $becado->id, 'ciclo_escolar_id' => $ciclo->id, 'tipo' => TipoBeca::Academica, 'porcentaje' => '25.00']);

            return [$concepto, $becado, $grupo];
        });

        $datos = [
            'concepto_cobro_id' => $concepto->id,
            'periodo' => now()->format('Y-m'),
            'vence_en' => now()->addDays(5)->toDateString(),
            'alcance' => 'grupos',
            'grupos' => [$grupo->id],
        ];

        $this->actingAs($usuario)->post('/finanzas/cargos/colegiaturas', $datos)->assertSessionHasNoErrors();
        $this->actingAs($usuario)->post('/finanzas/cargos/colegiaturas', $datos)->assertSessionHasNoErrors();

        $this->enInstitucion($institucion, function () use ($becado): void {
            $this->assertSame(2, Cargo::query()->count());
            $cargo = Cargo::query()->where('alumno_id', $becado->id)->sole();
            $this->assertSame('1150.00', (string) $cargo->descuento);
            $this->assertSame('3450.00', $cargo->saldo());
            $this->assertSame(EstadoCargo::Pendiente, $cargo->estado);
        });

        $this->actingAs($usuario)->post('/finanzas/cargos/colegiaturas', [...$datos, 'alcance' => 'todos'])->assertSessionHasNoErrors();
        $this->enInstitucion($institucion, fn () => $this->assertSame(3, Cargo::query()->count()));
    }

    public function test_recargos_se_aplican_una_sola_vez_a_vencidos(): void
    {
        [$institucion, $usuario, , $viejo, $nuevo] = $this->escenario('Contabilidad');

        $this->actingAs($usuario)->post('/finanzas/cargos/recargos')->assertSessionHasNoErrors();
        $this->actingAs($usuario)->post('/finanzas/cargos/recargos')->assertSessionHasNoErrors();

        $this->enInstitucion($institucion, function () use ($viejo, $nuevo): void {
            $this->assertSame('100.00', (string) $viejo->refresh()->recargo);
            $this->assertSame('1100.00', $viejo->saldo());
            $this->assertSame('0.00', (string) $nuevo->refresh()->recargo);
        });
    }

    public function test_cancelar_cargo_exige_motivo_y_sin_pagos(): void
    {
        [$institucion, $usuario, $alumno, $viejo, $nuevo] = $this->escenario('Dirección');

        $this->actingAs($usuario)->post("/finanzas/cargos/{$nuevo->id}/cancelar", ['motivo' => ''])->assertSessionHasErrors('motivo');
        $this->actingAs($usuario)->post("/finanzas/cargos/{$nuevo->id}/cancelar", ['motivo' => 'Cobro duplicado'])->assertSessionHasNoErrors();

        $this->actingAs($usuario)->post('/finanzas/pagos', [
            'alumno_id' => $alumno->id, 'monto' => '10.00', 'metodo' => 'efectivo', 'pagado_en' => now()->toDateString(),
            'clave_idempotencia' => (string) Str::uuid(), 'modo' => 'automatico',
        ])->assertSessionHasNoErrors();
        $this->actingAs($usuario)->post("/finanzas/cargos/{$viejo->id}/cancelar", ['motivo' => 'No procede'])->assertSessionHasErrors('motivo');

        $this->enInstitucion($institucion, function () use ($nuevo, $viejo): void {
            $this->assertSame(EstadoCargo::Cancelado, $nuevo->refresh()->estado);
            $this->assertSame('Cobro duplicado', $nuevo->motivo_cancelacion);
            $this->assertSame(EstadoCargo::Parcial, $viejo->refresh()->estado);
        });
    }

    public function test_cargo_individual_y_listado(): void
    {
        [$institucion, $usuario, $alumno] = $this->escenario('Contabilidad');
        $concepto = $this->enInstitucion($institucion, fn () => $this->concepto(['nombre' => 'Uniforme', 'tipo' => 'material', 'monto' => '850.00']));

        $this->actingAs($usuario)->post('/finanzas/cargos', [
            'alumno_id' => $alumno->id,
            'concepto_cobro_id' => $concepto->id,
            'monto' => '850.00',
            'vence_en' => now()->addDays(3)->toDateString(),
        ])->assertSessionHasNoErrors();

        $this->actingAs($usuario)->get('/finanzas/cargos?estado=pendiente')
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $p) => $p->component('finanzas/cargos')->has('cargos.data', 2)->where('conteos.vencido', 1));
    }

    public function test_beca_y_conceptos(): void
    {
        [$institucion, $usuario, $alumno, , $nuevo] = $this->escenario('Contabilidad');
        $ciclo = $this->enInstitucion($institucion, fn () => $this->cicloActual());

        $this->actingAs($usuario)->post('/finanzas/becas', [
            'alumno_id' => $alumno->id,
            'ciclo_escolar_id' => $ciclo->id,
            'tipo' => 'hermanos',
            'porcentaje' => '50',
            'aplicar_pendientes' => true,
        ])->assertSessionHasNoErrors();

        $this->enInstitucion($institucion, fn () => $this->assertSame('500.00', (string) $nuevo->refresh()->descuento));

        $this->actingAs($usuario)->post('/finanzas/becas', [
            'alumno_id' => $alumno->id, 'ciclo_escolar_id' => $ciclo->id, 'tipo' => 'academica', 'porcentaje' => '10',
        ])->assertSessionHasErrors('alumno_id');

        $this->actingAs($usuario)->post('/finanzas/conceptos', [
            'nombre' => 'Transporte', 'tipo' => 'servicio', 'monto' => '900', 'recurrente' => true, 'recargo_porcentaje' => '0', 'activo' => true,
        ])->assertSessionHasNoErrors();
        $transporte = $this->enInstitucion($institucion, fn () => ConceptoCobro::query()->where('nombre', 'Transporte')->sole());
        $this->actingAs($usuario)->delete("/finanzas/conceptos/{$transporte->id}")->assertSessionHasNoErrors();
        $this->enInstitucion($institucion, fn () => $this->assertNull(ConceptoCobro::query()->find($transporte->id)));

        // Un concepto con cargos solo se desactiva.
        $this->actingAs($usuario)->delete("/finanzas/conceptos/{$nuevo->concepto_cobro_id}");
        $this->enInstitucion($institucion, fn () => $this->assertFalse(ConceptoCobro::query()->findOrFail($nuevo->concepto_cobro_id)->activo));
    }

    public function test_cobranza_agrega_cartera_por_antiguedad(): void
    {
        [, $usuario] = $this->escenario('Consulta');

        $this->actingAs($usuario)->get('/finanzas')
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $p) => $p
                ->component('finanzas/index')
                ->where('cartera.total', '1000.00')
                ->where('cartera.tramos.1.total', '1000.00')
                ->where('corriente.conAdeudo', 1)
                ->has('deudores.data', 1));
    }
}
