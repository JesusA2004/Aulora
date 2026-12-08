<?php

namespace Tests\Feature\Inventario;

use App\Models\MovimientoInventario;
use App\Models\Producto;
use App\Models\TurnoCaja;
use App\Models\Venta;
use Database\Seeders\Demo\PuntoDeVentaDemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\ConInstitucion;
use Tests\Feature\Caja\DatosDeCaja;
use Tests\TestCase;

class InventarioTest extends TestCase
{
    use ConInstitucion, DatosDeCaja, RefreshDatabase;

    public function test_alta_de_producto_con_existencia_inicial_crea_kardex(): void
    {
        [$colegio, $contador] = $this->institucionConUsuario('Contabilidad');

        $this->actingAs($contador)->post(route('inventario.productos.store'), [
            'nombre' => 'Cuaderno profesional raya',
            'codigo' => 'AUL:P:CUAD-01',
            'precio' => '45.50',
            'costo' => '30',
            'existencia_inicial' => 40,
            'existencia_minima' => 5,
            'controla_inventario' => true,
            'activo' => true,
        ])->assertSessionHasNoErrors()->assertRedirect();

        $this->enInstitucion($colegio, function (): void {
            $producto = Producto::query()->sole();
            $this->assertSame('CUAD-01', $producto->codigo);
            $this->assertSame(40, $producto->existencia);
            $this->assertSame(40, MovimientoInventario::query()->sole()->existencia_resultante);
        });
    }

    public function test_listado_filtra_stock_bajo_y_aislado_por_institucion(): void
    {
        [$colegio, $contador] = $this->institucionConUsuario('Contabilidad');
        [$otro] = $this->institucionConUsuario('Dirección');
        $this->producto($colegio, ['nombre' => 'Suéter', 'existencia' => 1, 'existencia_minima' => 3]);
        $this->producto($colegio, ['nombre' => 'Lápiz', 'existencia' => 100]);
        $ajeno = $this->producto($otro, ['nombre' => 'Ajeno']);

        $this->actingAs($contador)->get(route('inventario.index', ['stock' => 'bajo']))
            ->assertOk()
            ->assertInertia(fn (Assert $p) => $p->component('inventario/index')
                ->has('productos.data', 1)
                ->where('productos.data.0.nombre', 'Suéter')
                ->where('resumen.stock_bajo', 1));

        $this->actingAs($contador)->getJson(route('inventario.productos.kardex', $ajeno))->assertNotFound();
        $this->actingAs($contador)->put(route('inventario.productos.update', $ajeno), [])->assertNotFound();
    }

    public function test_entrada_y_ajuste_con_motivo(): void
    {
        [$colegio, $contador] = $this->institucionConUsuario('Contabilidad');
        $producto = $this->producto($colegio, ['existencia' => 5]);

        $this->actingAs($contador)->post(route('inventario.productos.entrada', $producto), ['cantidad' => 10, 'costo' => '120'])->assertSessionHasNoErrors();
        $this->actingAs($contador)->post(route('inventario.productos.ajuste', $producto), ['existencia' => 12])->assertSessionHasErrors('motivo');
        $this->actingAs($contador)->post(route('inventario.productos.ajuste', $producto), ['existencia' => 12, 'motivo' => 'Conteo físico'])->assertSessionHasNoErrors();

        $this->enInstitucion($colegio, function () use ($producto): void {
            $this->assertSame(12, $producto->fresh()->existencia);
            $this->assertSame([10, -3], MovimientoInventario::query()->orderBy('id')->pluck('cantidad')->all());
        });

        $this->actingAs($contador)->getJson(route('inventario.productos.kardex', $producto))->assertOk()->assertJsonCount(2, 'movimientos');
    }

    public function test_caja_ve_inventario_pero_no_lo_gestiona(): void
    {
        [$colegio, $cajero] = $this->institucionConUsuario('Caja');
        $producto = $this->producto($colegio);

        $this->actingAs($cajero)->get(route('inventario.index'))->assertOk();
        $this->actingAs($cajero)->post(route('inventario.productos.entrada', $producto), ['cantidad' => 3])->assertForbidden();
    }

    public function test_etiquetas_generan_pdf_con_qr(): void
    {
        $this->simularPdf();
        [$colegio, $contador] = $this->institucionConUsuario('Contabilidad');
        $producto = $this->producto($colegio);

        $this->actingAs($contador)->get(route('inventario.etiquetas', ['productos' => (string) $producto->id, 'copias' => 2]))
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');
    }

    public function test_seeder_de_demostracion_crea_catalogo_y_ventas(): void
    {
        [$colegio] = $this->institucionConUsuario('Caja');

        $this->seed(PuntoDeVentaDemoSeeder::class);
        $this->seed(PuntoDeVentaDemoSeeder::class); // No duplica.

        $this->enInstitucion($colegio, function (): void {
            $this->assertSame(25, Producto::query()->count());
            $this->assertSame(3, Venta::query()->count());
            $this->assertFalse(TurnoCaja::query()->sole()->abierto());
            $this->assertSame('0.00', (string) TurnoCaja::query()->sole()->diferencia);
        });
    }
}
