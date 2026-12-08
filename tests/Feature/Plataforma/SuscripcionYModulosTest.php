<?php

namespace Tests\Feature\Plataforma;

use App\Enums\EstadoSuscripcion;
use App\Enums\Modulo;
use App\Models\Actividad;
use App\Models\Institucion;
use App\Models\PagoSuscripcion;
use App\Models\Plan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\ConInstitucion;
use Tests\TestCase;

class SuscripcionYModulosTest extends TestCase
{
    use ConInstitucion, RefreshDatabase;

    private function plan(): Plan
    {
        return Plan::query()->create([
            'clave' => 'esencial',
            'nombre' => 'Esencial',
            'modulos' => ['control_escolar', 'estructura_academica'],
        ]);
    }

    /**
     * @param  array<string, mixed>  $atributos
     * @return array{0: Institucion, 1: User}
     */
    private function colegio(array $atributos = []): array
    {
        return $this->institucionConUsuario('Dirección', ['plan_id' => $this->plan()->id, 'modulos' => null, ...$atributos]);
    }

    private function plataforma(): User
    {
        return User::factory()->plataforma()->create();
    }

    public function test_encender_un_modulo_extra_y_apagar_uno_del_plan(): void
    {
        [$colegio] = $this->colegio();
        $admin = $this->plataforma();

        $this->actingAs($admin)->patch(route('plataforma.instituciones.modulos.update', $colegio), ['modulo' => 'finanzas', 'activo' => true])
            ->assertSessionHasNoErrors()
            ->assertInertiaFlash('toast.type', 'success');
        $this->assertSame(['control_escolar', 'estructura_academica', 'finanzas'], $colegio->refresh()->modulos);

        $this->actingAs($admin)->patch(route('plataforma.instituciones.modulos.update', $colegio), ['modulo' => 'control_escolar', 'activo' => false])
            ->assertSessionHasNoErrors();
        $this->assertSame(['estructura_academica', 'finanzas'], $colegio->refresh()->modulos);
        $this->assertFalse($colegio->tieneModulo(Modulo::ControlEscolar));

        $this->assertSame(2, Actividad::query()->where('subject_id', $colegio->id)->where('event', 'modulos')->count());
    }

    public function test_si_coincide_con_el_plan_vuelve_a_seguir_al_plan(): void
    {
        [$colegio] = $this->colegio();
        $admin = $this->plataforma();

        $this->actingAs($admin)->patch(route('plataforma.instituciones.modulos.update', $colegio), ['modulo' => 'finanzas', 'activo' => true]);
        $this->actingAs($admin)->patch(route('plataforma.instituciones.modulos.update', $colegio), ['modulo' => 'finanzas', 'activo' => false]);

        $this->assertNull($colegio->refresh()->modulos);
    }

    public function test_restablecer_a_los_del_plan(): void
    {
        [$colegio] = $this->colegio(['modulos' => ['finanzas']]);

        $this->actingAs($this->plataforma())->delete(route('plataforma.instituciones.modulos.destroy', $colegio))
            ->assertSessionHasNoErrors();

        $colegio->refresh();
        $this->assertNull($colegio->modulos);
        $this->assertSame(['control_escolar', 'estructura_academica'], $colegio->modulosActivos());
        $this->assertTrue(Actividad::query()->where('subject_id', $colegio->id)->where('description', 'like', 'Restableció%')->exists());
    }

    public function test_modulo_en_preparacion_no_se_puede_encender(): void
    {
        [$colegio] = $this->colegio();

        $this->actingAs($this->plataforma())->patch(route('plataforma.instituciones.modulos.update', $colegio), ['modulo' => 'nomina', 'activo' => true])
            ->assertSessionHasErrors('modulo');
        $this->assertNull($colegio->refresh()->modulos);
    }

    public function test_pago_con_vigencia_vencida_inicia_hoy(): void
    {
        [$colegio] = $this->colegio(['vigente_hasta' => today()->subDays(20)->toDateString()]);

        $this->actingAs($this->plataforma())->post(route('plataforma.instituciones.pagos.store', $colegio), [
            'monto' => 3500,
            'metodo' => 'efectivo',
            'meses' => 3,
            'fecha_pago' => today()->toDateString(),
        ])->assertSessionHasNoErrors()->assertInertiaFlash('toast.type', 'success');

        $pago = PagoSuscripcion::query()->sole();
        $this->assertSame(today()->toDateString(), $pago->periodo_inicio->toDateString());
        $this->assertSame(today()->addMonthsNoOverflow(3)->subDay()->toDateString(), $pago->periodo_fin->toDateString());
        $this->assertSame($pago->periodo_fin->toDateString(), $colegio->refresh()->vigente_hasta?->toDateString());
        $this->assertSame(EstadoSuscripcion::AlCorriente, $colegio->estadoSuscripcion());
        $this->assertTrue(Actividad::query()->where('subject_id', $colegio->id)->where('event', 'pago')->exists());
    }

    public function test_pago_sin_vigencia_previa_inicia_en_la_fecha_de_pago(): void
    {
        [$colegio] = $this->colegio();

        $this->actingAs($this->plataforma())->post(route('plataforma.instituciones.pagos.store', $colegio), [
            'monto' => 1200, 'metodo' => 'transferencia', 'meses' => 1, 'referencia' => 'SPEI 123',
        ])->assertSessionHasNoErrors();

        $this->assertSame(today()->addMonthNoOverflow()->subDay()->toDateString(), $colegio->refresh()->vigente_hasta?->toDateString());
    }

    public function test_pago_con_vigencia_futura_se_suma(): void
    {
        $vigencia = today()->addDays(10);
        [$colegio] = $this->colegio(['vigente_hasta' => $vigencia->toDateString()]);

        $this->actingAs($this->plataforma())->post(route('plataforma.instituciones.pagos.store', $colegio), [
            'monto' => 12000, 'metodo' => 'tarjeta', 'meses' => 12,
        ])->assertSessionHasNoErrors();

        $pago = PagoSuscripcion::query()->sole();
        $this->assertSame($vigencia->addDay()->toDateString(), $pago->periodo_inicio->toDateString());
        $this->assertSame($vigencia->addDay()->addMonthsNoOverflow(12)->subDay()->toDateString(), $colegio->refresh()->vigente_hasta?->toDateString());
    }

    public function test_pago_invalido_se_rechaza(): void
    {
        [$colegio] = $this->colegio();

        $this->actingAs($this->plataforma())->post(route('plataforma.instituciones.pagos.store', $colegio), [
            'monto' => -5, 'metodo' => 'bitcoin', 'meses' => 2, 'fecha_pago' => today()->addDay()->toDateString(),
        ])->assertSessionHasErrors(['monto', 'metodo', 'meses', 'fecha_pago']);

        $this->assertSame(0, PagoSuscripcion::query()->count());
    }

    public function test_cancelar_pago_recalcula_la_vigencia_sin_borrarlo(): void
    {
        [$colegio] = $this->colegio();
        $admin = $this->plataforma();

        $this->actingAs($admin)->post(route('plataforma.instituciones.pagos.store', $colegio), ['monto' => 1000, 'metodo' => 'efectivo', 'meses' => 1]);
        $primeraVigencia = $colegio->refresh()->vigente_hasta?->toDateString();
        $this->actingAs($admin)->post(route('plataforma.instituciones.pagos.store', $colegio), ['monto' => 3000, 'metodo' => 'efectivo', 'meses' => 3]);
        $segundo = PagoSuscripcion::query()->latest('id')->firstOrFail();

        $this->actingAs($admin)->patch(route('plataforma.instituciones.pagos.cancelar', [$colegio, $segundo]), [])
            ->assertSessionHasErrors('motivo');

        $this->actingAs($admin)->patch(route('plataforma.instituciones.pagos.cancelar', [$colegio, $segundo]), ['motivo' => 'Capturado dos veces'])
            ->assertSessionHasNoErrors();

        $segundo->refresh();
        $this->assertNotNull($segundo->cancelado_en);
        $this->assertSame('Capturado dos veces', $segundo->motivo_cancelacion);
        $this->assertSame($admin->id, $segundo->cancelado_por);
        $this->assertSame(2, PagoSuscripcion::query()->count());
        $this->assertSame($primeraVigencia, $colegio->refresh()->vigente_hasta?->toDateString());
        $this->assertTrue(Actividad::query()->where('subject_id', $colegio->id)->where('event', 'pago_cancelado')->exists());

        $this->actingAs($admin)->patch(route('plataforma.instituciones.pagos.cancelar', [$colegio, $segundo]), ['motivo' => 'Otra vez'])
            ->assertSessionHasErrors('motivo');
    }

    public function test_no_se_cancela_un_pago_de_otra_institucion(): void
    {
        [$colegio] = $this->colegio();
        [$otro] = $this->institucionConUsuario('Dirección');
        $admin = $this->plataforma();
        $this->actingAs($admin)->post(route('plataforma.instituciones.pagos.store', $colegio), ['monto' => 1000, 'metodo' => 'efectivo', 'meses' => 1]);
        $pago = PagoSuscripcion::query()->sole();

        $this->actingAs($admin)->patch(route('plataforma.instituciones.pagos.cancelar', [$otro, $pago]), ['motivo' => 'x'])->assertNotFound();
    }

    public function test_estados_de_la_suscripcion(): void
    {
        $this->assertSame(EstadoSuscripcion::SinPagos, EstadoSuscripcion::para(null));
        $this->assertSame(EstadoSuscripcion::Vencida, EstadoSuscripcion::para(today()->subDay()));
        $this->assertSame(EstadoSuscripcion::PorVencer, EstadoSuscripcion::para(today()));
        $this->assertSame(EstadoSuscripcion::PorVencer, EstadoSuscripcion::para(today()->addDays(7)));
        $this->assertSame(EstadoSuscripcion::AlCorriente, EstadoSuscripcion::para(today()->addDays(8)));
    }

    public function test_listado_filtra_por_suscripcion_y_resumen_muestra_cobros(): void
    {
        $this->colegio(['vigente_hasta' => today()->addMonths(2)->toDateString()]);
        $this->institucionConUsuario('Dirección', ['vigente_hasta' => today()->addDays(3)->toDateString()]);
        $this->institucionConUsuario('Dirección', ['vigente_hasta' => today()->subDays(4)->toDateString()]);
        $admin = $this->plataforma();

        $this->actingAs($admin)->get(route('plataforma.instituciones.index', ['suscripcion' => 'por_vencer']))->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('instituciones.data', 1)
                ->where('instituciones.data.0.suscripcion.estado', 'por_vencer')
                ->where('instituciones.data.0.suscripcion.dias', 3)
                ->where('totalesSuscripcion.al_corriente', 1)
                ->where('totalesSuscripcion.vencida', 1)
                ->where('filtros.suscripcion', 'por_vencer'));

        $this->actingAs($admin)->get(route('plataforma.inicio'))->assertOk()
            ->assertInertia(fn (Assert $page) => $page->has('cobros.por_vencer', 1)->has('cobros.vencidas', 1));
    }

    public function test_ficha_incluye_suscripcion_y_pagos(): void
    {
        [$colegio] = $this->colegio();
        $admin = $this->plataforma();
        $this->actingAs($admin)->post(route('plataforma.instituciones.pagos.store', $colegio), ['monto' => 1000, 'metodo' => 'efectivo', 'meses' => 1]);

        $this->actingAs($admin)->get(route('plataforma.instituciones.show', $colegio))->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('plataforma/instituciones/show')
                ->where('suscripcion.estado', 'al_corriente')
                ->has('pagos', 1)
                ->where('pagos.0.metodo', 'efectivo')
                ->has('metodosPago'));
    }

    public function test_aviso_al_admin_del_colegio_solo_por_vencer_o_vencida(): void
    {
        [$colegio, $director] = $this->colegio(['vigente_hasta' => today()->addDays(2)->toDateString()]);

        $this->actingAs($director)->get(route('inicio'))->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('avisoSuscripcion.estado', 'por_vencer')->where('avisoSuscripcion.dias', 2));

        [, $cajero] = $this->institucionConUsuario('Caja', ['vigente_hasta' => today()->subDay()->toDateString()]);
        $this->actingAs($cajero)->get(route('inicio'))->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('avisoSuscripcion', null));

        $colegio->forceFill(['vigente_hasta' => today()->addMonths(3)])->save();
        $director->unsetRelation('institucion');
        $this->actingAs($director)->get(route('inicio'))->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('avisoSuscripcion', null));
    }

    public function test_vencer_no_suspende_el_servicio(): void
    {
        [, $director] = $this->colegio(['vigente_hasta' => today()->subMonths(2)->toDateString()]);

        $this->actingAs($director)->get(route('inicio'))->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('avisoSuscripcion.estado', 'vencida'));
    }

    public function test_admin_del_colegio_no_puede_tocar_modulos_ni_pagos(): void
    {
        [$colegio, $director] = $this->colegio();
        $this->actingAs($this->plataforma())->post(route('plataforma.instituciones.pagos.store', $colegio), ['monto' => 1000, 'metodo' => 'efectivo', 'meses' => 1]);
        $pago = PagoSuscripcion::query()->sole();
        $vigencia = $colegio->refresh()->vigente_hasta?->toDateString();

        $this->actingAs($director)->patch(route('plataforma.instituciones.modulos.update', $colegio), ['modulo' => 'finanzas', 'activo' => true])->assertForbidden();
        $this->actingAs($director)->delete(route('plataforma.instituciones.modulos.destroy', $colegio))->assertForbidden();
        $this->actingAs($director)->post(route('plataforma.instituciones.pagos.store', $colegio), ['monto' => 1, 'metodo' => 'efectivo', 'meses' => 12])->assertForbidden();
        $this->actingAs($director)->patch(route('plataforma.instituciones.pagos.cancelar', [$colegio, $pago]), ['motivo' => 'x'])->assertForbidden();
        $this->actingAs($director)->put(route('plataforma.instituciones.update', $colegio), ['nombre' => 'X', 'nombre_corto' => 'X', 'plan_id' => $colegio->plan_id])->assertForbidden();
        $this->actingAs($director)->patch(route('plataforma.instituciones.estado', $colegio), ['accion' => 'suspender', 'motivo' => 'x'])->assertForbidden();

        // La configuración de la propia institución ignora plan, módulos, límites y vigencia.
        $otroPlan = Plan::query()->create(['clave' => 'total', 'nombre' => 'Total', 'modulos' => ['finanzas']]);
        $this->actingAs($director)->put(route('administracion.institucion.update'), [
            'nombre' => 'Colegio Editado',
            'nombre_corto' => 'Editado',
            'color_primario' => '#193F35',
            'color_acento' => '#D7A76B',
            'plan_id' => $otroPlan->id,
            'modulos' => ['finanzas', 'nomina'],
            'limite_alumnos' => 999999,
            'limite_usuarios' => 999,
            'limite_planteles' => 99,
            'vigente_hasta' => '2099-12-31',
            'estado' => 'activa',
            'prueba_hasta' => '2099-12-31',
        ])->assertSessionHasNoErrors();

        $colegio->refresh();
        $this->assertSame('Colegio Editado', $colegio->nombre);
        $this->assertNotSame($otroPlan->id, $colegio->plan_id);
        $this->assertNull($colegio->modulos);
        $this->assertNull($colegio->limite_alumnos);
        $this->assertNull($colegio->limite_usuarios);
        $this->assertNull($colegio->limite_planteles);
        $this->assertNull($colegio->prueba_hasta);
        $this->assertSame($vigencia, $colegio->vigente_hasta?->toDateString());
        $this->assertSame(1, PagoSuscripcion::query()->count());
    }

    public function test_editar_datos_en_plataforma_no_pisa_los_modulos(): void
    {
        [$colegio] = $this->colegio(['modulos' => ['finanzas']]);

        $this->actingAs($this->plataforma())->put(route('plataforma.instituciones.update', $colegio), [
            'nombre' => 'Nuevo nombre',
            'nombre_corto' => 'Nuevo',
            'plan_id' => $colegio->plan_id,
        ])->assertSessionHasNoErrors();

        $this->assertSame(['finanzas'], $colegio->refresh()->modulos);
    }
}
