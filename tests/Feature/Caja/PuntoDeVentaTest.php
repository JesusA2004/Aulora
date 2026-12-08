<?php

namespace Tests\Feature\Caja;

use App\Enums\EstadoCargo;
use App\Models\CobroCaja;
use App\Models\FichaPago;
use App\Models\Inscripcion;
use App\Models\MovimientoInventario;
use App\Models\Pago;
use App\Models\TurnoCaja;
use App\Models\User;
use App\Models\Venta;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\Concerns\ConInstitucion;
use Tests\TestCase;

class PuntoDeVentaTest extends TestCase
{
    use ConInstitucion, DatosDeCaja, RefreshDatabase;

    private function abrirTurno(User $usuario, string $fondo = '500'): void
    {
        $this->actingAs($usuario)->post(route('caja.turnos.abrir'), ['fondo_inicial' => $fondo])->assertSessionHasNoErrors();
    }

    /**
     * @param  array<string, mixed>  $extra
     * @return array<string, mixed>
     */
    private function ticket(array $extra = []): array
    {
        return ['clave' => (string) Str::uuid(), 'productos' => [], 'cargos' => [], 'pagos' => [], ...$extra];
    }

    public function test_no_se_vende_sin_turno_abierto(): void
    {
        [$colegio, $cajero] = $this->institucionConUsuario('Caja');
        $producto = $this->producto($colegio);

        $this->actingAs($cajero)->postJson(route('caja.cobrar'), $this->ticket([
            'productos' => [['producto_id' => $producto->id, 'cantidad' => 1]],
            'pagos' => [['metodo' => 'efectivo', 'monto' => '250']],
        ]))->assertUnprocessable()->assertJsonValidationErrors('turno');
    }

    public function test_venta_descuenta_inventario_crea_kardex_y_calcula_cambio(): void
    {
        [$colegio, $cajero] = $this->institucionConUsuario('Caja');
        $producto = $this->producto($colegio, ['existencia' => 10, 'precio' => '250.00']);
        $this->abrirTurno($cajero);

        $respuesta = $this->actingAs($cajero)->postJson(route('caja.cobrar'), $this->ticket([
            'productos' => [['producto_id' => $producto->id, 'cantidad' => 3]],
            'descuento' => '50',
            'pagos' => [['metodo' => 'efectivo', 'monto' => '1000']],
        ]))->assertCreated();

        $respuesta->assertJsonPath('comprobante.venta.folio', 'V-000001')
            ->assertJsonPath('comprobante.total', '700.00')
            ->assertJsonPath('comprobante.cambio', '300.00');

        $this->enInstitucion($colegio, function () use ($producto): void {
            $this->assertSame(7, $producto->fresh()->existencia);
            $movimiento = MovimientoInventario::query()->sole();
            $this->assertSame(-3, $movimiento->cantidad);
            $this->assertSame(7, $movimiento->existencia_resultante);
            $this->assertNotNull($movimiento->venta_id);
        });
    }

    public function test_no_vende_sin_existencia(): void
    {
        [$colegio, $cajero] = $this->institucionConUsuario('Caja');
        $producto = $this->producto($colegio, ['existencia' => 2]);
        $sinControl = $this->producto($colegio, ['existencia' => 0, 'controla_inventario' => false, 'precio' => '10']);
        $this->abrirTurno($cajero);

        $this->actingAs($cajero)->postJson(route('caja.cobrar'), $this->ticket([
            'productos' => [['producto_id' => $producto->id, 'cantidad' => 3]],
            'pagos' => [['metodo' => 'efectivo', 'monto' => '1000']],
        ]))->assertUnprocessable()->assertJsonValidationErrors('productos');

        $this->enInstitucion($colegio, fn () => $this->assertSame(2, $producto->fresh()->existencia));
        $this->assertSame(0, Venta::query()->withoutGlobalScopes()->count());

        // Un servicio sin control de inventario sí se vende.
        $this->actingAs($cajero)->postJson(route('caja.cobrar'), $this->ticket([
            'productos' => [['producto_id' => $sinControl->id, 'cantidad' => 2]],
            'pagos' => [['metodo' => 'tarjeta_debito', 'monto' => '20']],
        ]))->assertCreated();
    }

    public function test_pago_insuficiente_y_tarjeta_excedida_se_rechazan(): void
    {
        [$colegio, $cajero] = $this->institucionConUsuario('Caja');
        $producto = $this->producto($colegio);
        $this->abrirTurno($cajero);

        $this->actingAs($cajero)->postJson(route('caja.cobrar'), $this->ticket([
            'productos' => [['producto_id' => $producto->id, 'cantidad' => 1]],
            'pagos' => [['metodo' => 'efectivo', 'monto' => '200']],
        ]))->assertUnprocessable()->assertJsonValidationErrors('pagos');

        $this->actingAs($cajero)->postJson(route('caja.cobrar'), $this->ticket([
            'productos' => [['producto_id' => $producto->id, 'cantidad' => 1]],
            'pagos' => [['metodo' => 'tarjeta_credito', 'monto' => '300']],
        ]))->assertUnprocessable()->assertJsonValidationErrors('pagos');

        $this->actingAs($cajero)->postJson(route('caja.cobrar'), $this->ticket([
            'productos' => [['producto_id' => $producto->id, 'cantidad' => 1]],
            'pagos' => [['metodo' => 'transferencia', 'monto' => '250']],
        ]))->assertUnprocessable()->assertJsonValidationErrors('pagos.0.referencia');
    }

    public function test_idempotencia_misma_clave_no_duplica(): void
    {
        [$colegio, $cajero] = $this->institucionConUsuario('Caja');
        $producto = $this->producto($colegio, ['existencia' => 10]);
        $this->abrirTurno($cajero);
        $ticket = $this->ticket([
            'productos' => [['producto_id' => $producto->id, 'cantidad' => 1]],
            'pagos' => [['metodo' => 'efectivo', 'monto' => '250']],
        ]);

        $this->actingAs($cajero)->postJson(route('caja.cobrar'), $ticket)->assertCreated();
        $this->actingAs($cajero)->postJson(route('caja.cobrar'), $ticket)->assertOk()->assertJsonPath('comprobante.repetido', true);

        $this->enInstitucion($colegio, function () use ($producto): void {
            $this->assertSame(1, Venta::query()->count());
            $this->assertSame(9, $producto->fresh()->existencia);
        });
    }

    public function test_cancelar_venta_regresa_inventario(): void
    {
        [$colegio, $contador] = $this->institucionConUsuario('Contabilidad');
        $producto = $this->producto($colegio, ['existencia' => 10]);
        $this->abrirTurno($contador);
        $this->actingAs($contador)->postJson(route('caja.cobrar'), $this->ticket([
            'productos' => [['producto_id' => $producto->id, 'cantidad' => 4]],
            'pagos' => [['metodo' => 'efectivo', 'monto' => '1000']],
        ]))->assertCreated();
        $venta = $this->enInstitucion($colegio, fn () => Venta::query()->sole());

        $this->actingAs($contador)->post(route('caja.ventas.cancelar', $venta), ['motivo' => 'Talla equivocada'])->assertSessionHasNoErrors();
        $this->actingAs($contador)->post(route('caja.ventas.cancelar', $venta), ['motivo' => 'Otra vez'])->assertSessionHasErrors('motivo');

        $this->enInstitucion($colegio, function () use ($producto, $venta): void {
            $this->assertSame(10, $producto->fresh()->existencia);
            $this->assertTrue($venta->fresh()->cancelada());
            $this->assertSame([-4, 4], MovimientoInventario::query()->orderBy('id')->pluck('cantidad')->all());
        });
    }

    public function test_cajero_sin_permiso_no_cancela(): void
    {
        [$colegio, $cajero] = $this->institucionConUsuario('Caja');
        $producto = $this->producto($colegio);
        $this->abrirTurno($cajero);
        $this->actingAs($cajero)->postJson(route('caja.cobrar'), $this->ticket([
            'productos' => [['producto_id' => $producto->id, 'cantidad' => 1]],
            'pagos' => [['metodo' => 'efectivo', 'monto' => '250']],
        ]))->assertCreated();
        $venta = $this->enInstitucion($colegio, fn () => Venta::query()->sole());

        $this->actingAs($cajero)->post(route('caja.ventas.cancelar', $venta), ['motivo' => 'No debería'])->assertForbidden();
    }

    public function test_escanear_producto_por_qr_y_por_codigo_de_barras(): void
    {
        [$colegio, $cajero] = $this->institucionConUsuario('Caja');
        $this->producto($colegio, ['codigo' => '7501234567890', 'nombre' => 'Libro de inglés']);

        $this->actingAs($cajero)->getJson(route('caja.escanear', ['codigo' => 'AUL:P:7501234567890']))
            ->assertOk()->assertJsonPath('tipo', 'producto')->assertJsonPath('producto.nombre', 'Libro de inglés');
        $this->actingAs($cajero)->getJson(route('caja.escanear', ['codigo' => '7501234567890']))
            ->assertOk()->assertJsonPath('tipo', 'producto');
        $this->actingAs($cajero)->getJson(route('caja.escanear', ['codigo' => 'NOEXISTE']))->assertNotFound();
    }

    public function test_escanear_ficha_resuelve_el_cargo_y_no_el_de_otra_institucion(): void
    {
        [$colegio, $cajero] = $this->institucionConUsuario('Caja');
        [$otro] = $this->institucionConUsuario('Caja');
        $cargo = $this->colegiatura($colegio);
        $ajeno = $this->colegiatura($otro);
        $ficha = $this->enInstitucion($colegio, fn () => FichaPago::para($cargo));
        $fichaAjena = $this->enInstitucion($otro, fn () => FichaPago::para($ajeno));

        $this->assertMatchesRegularExpression('/^AUL:F:[a-z0-9]{32}$/', $ficha->contenidoQr());

        $this->actingAs($cajero)->getJson(route('caja.escanear', ['codigo' => $ficha->contenidoQr()]))
            ->assertOk()
            ->assertJsonPath('tipo', 'colegiatura')
            ->assertJsonPath('cargo.id', $cargo->id)
            ->assertJsonPath('cargo.saldo', '2880.00')
            ->assertJsonPath('cargo.grupo', 'B')
            ->assertJsonPath('cargo.cobrable', true);

        $this->actingAs($cajero)->getJson(route('caja.escanear', ['codigo' => $fichaAjena->contenidoQr()]))->assertNotFound();
    }

    public function test_cobro_de_colegiatura_en_caja_marca_pagado_y_liga_al_turno(): void
    {
        [$colegio, $cajero] = $this->institucionConUsuario('Caja');
        $cargo = $this->colegiatura($colegio);
        $producto = $this->producto($colegio, ['precio' => '120.00']);
        $this->enInstitucion($colegio, fn () => FichaPago::para($cargo));
        $this->abrirTurno($cajero, '0');

        // Colegiatura + producto en un solo ticket, pago mixto: tarjeta 2000 + efectivo.
        $this->actingAs($cajero)->postJson(route('caja.cobrar'), $this->ticket([
            'cargos' => [$cargo->id],
            'productos' => [['producto_id' => $producto->id, 'cantidad' => 1]],
            'pagos' => [['metodo' => 'tarjeta_debito', 'monto' => '2000'], ['metodo' => 'efectivo', 'monto' => '1100']],
        ]))->assertCreated()
            ->assertJsonPath('comprobante.total', '3000.00')
            ->assertJsonPath('comprobante.total_colegiaturas', '2880.00')
            ->assertJsonPath('comprobante.cambio', '100.00');

        $this->enInstitucion($colegio, function () use ($cargo): void {
            $this->assertSame(EstadoCargo::Pagado, $cargo->fresh()->estado);
            $this->assertSame(2, Pago::query()->count()); // tarjeta 2000 + efectivo 880
            $this->assertSame(2, CobroCaja::query()->count());
            $turno = TurnoCaja::query()->sole();
            $this->assertSame([$turno->id], CobroCaja::query()->pluck('turno_caja_id')->unique()->values()->all());
            $this->assertNotNull(FichaPago::query()->sole()->usada_en);
            $this->assertSame('120.00', (string) Venta::query()->sole()->total);
        });

        // Ya pagada: escanear avisa y cobrar de nuevo se rechaza.
        $ficha = $this->enInstitucion($colegio, fn () => FichaPago::query()->sole());
        $this->actingAs($cajero)->getJson(route('caja.escanear', ['codigo' => $ficha->contenidoQr()]))->assertOk()->assertJsonPath('cargo.cobrable', false);
        $this->actingAs($cajero)->postJson(route('caja.cobrar'), $this->ticket([
            'cargos' => [$cargo->id],
            'pagos' => [['metodo' => 'efectivo', 'monto' => '5000']],
        ]))->assertUnprocessable()->assertJsonValidationErrors('cargos');
    }

    public function test_corte_calcula_esperado_por_metodo(): void
    {
        [$colegio, $cajero] = $this->institucionConUsuario('Caja');
        $cargo = $this->colegiatura($colegio);
        $producto = $this->producto($colegio, ['precio' => '100.00']);
        $this->abrirTurno($cajero, '500');

        $this->actingAs($cajero)->postJson(route('caja.cobrar'), $this->ticket([
            'productos' => [['producto_id' => $producto->id, 'cantidad' => 2]],
            'pagos' => [['metodo' => 'efectivo', 'monto' => '500']],
        ]))->assertCreated();
        $this->actingAs($cajero)->postJson(route('caja.cobrar'), $this->ticket([
            'cargos' => [$cargo->id],
            'pagos' => [['metodo' => 'transferencia', 'monto' => '2880', 'referencia' => 'SPEI 123']],
        ]))->assertCreated();

        $turno = $this->enInstitucion($colegio, fn () => TurnoCaja::query()->sole());

        $this->actingAs($cajero)->getJson(route('caja.turnos.show', $turno))
            ->assertOk()
            ->assertJsonPath('resumen.efectivo_esperado', '700.00')
            ->assertJsonPath('resumen.total_ventas', '200.00')
            ->assertJsonPath('resumen.total_colegiaturas', '2880.00');

        $this->actingAs($cajero)->post(route('caja.turnos.cerrar', $turno), ['efectivo_contado' => '690'])->assertSessionHasNoErrors();

        $this->enInstitucion($colegio, function () use ($turno): void {
            $cerrado = $turno->fresh();
            $this->assertFalse($cerrado->abierto());
            $this->assertSame('-10.00', (string) $cerrado->diferencia);
            $this->assertSame('2880.00', $cerrado->esperado_por_metodo['transferencia']);
            $this->assertSame('700.00', $cerrado->esperado_por_metodo['efectivo_en_caja']);
        });

        $this->simularPdf();
        $this->actingAs($cajero)->get(route('caja.turnos.corte', $turno))->assertOk()->assertHeader('Content-Type', 'application/pdf');
    }

    public function test_consulta_no_puede_vender(): void
    {
        [$colegio, $consulta] = $this->institucionConUsuario('Consulta');
        $producto = $this->producto($colegio);

        $this->actingAs($consulta)->get(route('caja.index'))->assertForbidden();
        $this->actingAs($consulta)->post(route('caja.turnos.abrir'), ['fondo_inicial' => '0'])->assertForbidden();
        $this->actingAs($consulta)->postJson(route('caja.cobrar'), $this->ticket([
            'productos' => [['producto_id' => $producto->id, 'cantidad' => 1]],
            'pagos' => [['metodo' => 'efectivo', 'monto' => '250']],
        ]))->assertForbidden();
    }

    public function test_aislamiento_de_ventas_y_turnos_entre_instituciones(): void
    {
        [$colegio, $cajero] = $this->institucionConUsuario('Contabilidad');
        [$otro, $ajeno] = $this->institucionConUsuario('Contabilidad');
        $producto = $this->producto($otro);
        $this->abrirTurno($ajeno);
        $this->actingAs($ajeno)->postJson(route('caja.cobrar'), $this->ticket([
            'productos' => [['producto_id' => $producto->id, 'cantidad' => 1]],
            'pagos' => [['metodo' => 'efectivo', 'monto' => '250']],
        ]))->assertCreated();
        [$venta, $turno] = $this->enInstitucion($otro, fn () => [Venta::query()->sole(), TurnoCaja::query()->sole()]);

        $this->actingAs($cajero)->getJson(route('caja.ventas.show', $venta))->assertNotFound();
        $this->actingAs($cajero)->post(route('caja.ventas.cancelar', $venta), ['motivo' => 'Intento ajeno'])->assertNotFound();
        $this->actingAs($cajero)->getJson(route('caja.turnos.show', $turno))->assertNotFound();
        $this->actingAs($cajero)->getJson(route('caja.comprobantes.show', $venta->clave_idempotencia))->assertNotFound();

        // Un producto ajeno no se puede vender.
        $this->abrirTurno($cajero);
        $this->actingAs($cajero)->postJson(route('caja.cobrar'), $this->ticket([
            'productos' => [['producto_id' => $producto->id, 'cantidad' => 1]],
            'pagos' => [['metodo' => 'efectivo', 'monto' => '250']],
        ]))->assertUnprocessable();
    }

    public function test_ficha_de_pago_pdf_individual_y_por_grupo(): void
    {
        $this->simularPdf();
        [$colegio, $cajero] = $this->institucionConUsuario('Caja');
        $cargo = $this->colegiatura($colegio);

        $this->actingAs($cajero)->get(route('caja.fichas.show', $cargo))->assertOk()->assertHeader('Content-Type', 'application/pdf');
        $this->enInstitucion($colegio, fn () => $this->assertSame(1, FichaPago::query()->count()));

        $grupoId = $this->enInstitucion($colegio, fn () => Inscripcion::query()->sole()->grupo_id);
        $this->actingAs($cajero)->post(route('caja.fichas.store'), ['periodo' => '2026-03', 'grupo_id' => $grupoId])
            ->assertOk()->assertHeader('Content-Type', 'application/pdf');
        $this->actingAs($cajero)->postJson(route('caja.fichas.store'), ['periodo' => '2025-01', 'grupo_id' => $grupoId])->assertUnprocessable();
    }
}
