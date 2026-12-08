<?php

namespace Database\Seeders\Demo;

use App\Enums\Modulo;
use App\Enums\TipoMovimientoInventario;
use App\Models\CategoriaProducto;
use App\Models\Institucion;
use App\Models\Producto;
use App\Models\User;
use App\Services\Caja\GestionTurnos;
use App\Services\Caja\ProcesarCobro;
use App\Services\Inventario\Kardex;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * Catálogo de muestra (uniformes, papelería, libros) con existencias y un
 * turno de caja cerrado con algunas ventas, en cada institución que tenga
 * el punto de venta contratado. No se repite si ya hay productos.
 */
class PuntoDeVentaDemoSeeder extends Seeder
{
    /**
     * [categoría, nombre, precio, costo, existencia, mínima, controla inventario]
     *
     * @var list<array{0: string, 1: string, 2: string, 3: string|null, 4: int, 5: int, 6?: bool}>
     */
    private const PRODUCTOS = [
        ['Uniformes', 'Playera deportiva talla 6', '240.00', '150.00', 18, 5],
        ['Uniformes', 'Playera deportiva talla 8', '240.00', '150.00', 22, 5],
        ['Uniformes', 'Playera deportiva talla 10', '250.00', '155.00', 15, 5],
        ['Uniformes', 'Playera deportiva talla 12', '250.00', '155.00', 4, 5],
        ['Uniformes', 'Pants deportivo talla 8', '420.00', '260.00', 12, 4],
        ['Uniformes', 'Pants deportivo talla 10', '430.00', '265.00', 9, 4],
        ['Uniformes', 'Suéter escolar talla 8', '480.00', '300.00', 10, 3],
        ['Uniformes', 'Suéter escolar talla 10', '490.00', '305.00', 2, 3],
        ['Uniformes', 'Falda tableada talla 10', '390.00', '230.00', 7, 3],
        ['Uniformes', 'Pantalón escolar talla 12', '410.00', '245.00', 8, 3],
        ['Uniformes', 'Chamarra con escudo talla 10', '720.00', '450.00', 6, 2],
        ['Papelería', 'Cuaderno profesional raya 100 hojas', '48.00', '29.00', 120, 30],
        ['Papelería', 'Cuaderno profesional cuadro chico 100 hojas', '48.00', '29.00', 95, 30],
        ['Papelería', 'Juego de geometría', '65.00', '38.00', 40, 10],
        ['Papelería', 'Caja de colores 24 piezas', '115.00', '70.00', 35, 10],
        ['Papelería', 'Lápiz del número 2 (pieza)', '8.00', '3.50', 300, 50],
        ['Papelería', 'Bata de laboratorio', '260.00', '160.00', 14, 4],
        ['Libros', 'Libro de inglés Kids Level 3', '680.00', '520.00', 25, 5],
        ['Libros', 'Libro de inglés Teens Level 1', '720.00', '560.00', 20, 5],
        ['Libros', 'Cuadernillo de matemáticas 4.º', '210.00', '140.00', 30, 8],
        ['Libros', 'Antología de lecturas 2.º de secundaria', '260.00', '180.00', 18, 5],
        ['Otros', 'Credencial de reposición', '80.00', null, 0, 0, false],
        ['Otros', 'Agenda escolar', '150.00', '85.00', 45, 10],
        ['Otros', 'Termo con escudo', '180.00', '95.00', 3, 5],
        ['Otros', 'Gorra deportiva', '160.00', '80.00', 0, 4],
    ];

    public function run(InstitucionActual $contexto, Kardex $kardex, GestionTurnos $turnos, ProcesarCobro $cobro): void
    {
        foreach (Institucion::all() as $institucion) {
            if (! $institucion->tieneModulo(Modulo::Inventario) || ! $institucion->tieneModulo(Modulo::PuntoDeVenta)) {
                continue;
            }

            $contexto->dentroDe($institucion, function () use ($institucion, $kardex, $turnos, $cobro): void {
                if (Producto::query()->exists()) {
                    return;
                }

                $cajero = User::query()->where('institucion_id', $institucion->id)->where('activo', true)->orderBy('id')->first();
                $categorias = [];

                foreach (['Uniformes', 'Papelería', 'Libros', 'Otros'] as $i => $nombre) {
                    $categorias[$nombre] = CategoriaProducto::query()->create(['nombre' => $nombre, 'orden' => $i]);
                }

                $productos = [];

                foreach (self::PRODUCTOS as $i => $p) {
                    $producto = Producto::query()->create([
                        'categoria_producto_id' => $categorias[$p[0]]->id,
                        'nombre' => $p[1],
                        'sku' => sprintf('%s-%03d', Str::upper(Str::substr(Str::ascii($p[0]), 0, 3)), $i + 1),
                        'codigo' => sprintf('750%010d', 1000 + $i),
                        'precio' => $p[2],
                        'costo' => $p[3],
                        'existencia' => 0,
                        'existencia_minima' => $p[5],
                        'controla_inventario' => $p[6] ?? true,
                        'activo' => true,
                    ]);

                    if ($producto->controla_inventario && $p[4] > 0) {
                        $kardex->aplicar($producto, TipoMovimientoInventario::Entrada, $p[4], $cajero, 'Inventario inicial', null, $p[3]);
                    }

                    $productos[] = $producto;
                }

                if ($cajero === null) {
                    return;
                }

                // Un turno cerrado con ventas de muestra.
                $turno = $turnos->abrir($cajero, '500.00', 'Turno de muestra');
                $ventas = [
                    [[1, 2], [11, 3], [15, 1]],
                    [[17, 1], [13, 1]],
                    [[6, 1], [22, 1]],
                ];

                foreach ($ventas as $n => $renglones) {
                    $total = 0.0;
                    $lineas = [];

                    foreach ($renglones as [$indice, $cantidad]) {
                        $lineas[] = ['producto_id' => $productos[$indice]->id, 'cantidad' => $cantidad];
                        $total += (float) $productos[$indice]->precio * $cantidad;
                    }

                    $metodo = ['efectivo', 'tarjeta_debito', 'tarjeta_credito'][$n % 3];
                    $cobro->ejecutar([
                        'clave' => (string) Str::uuid(),
                        'productos' => $lineas,
                        'cargos' => [],
                        'pagos' => [['metodo' => $metodo, 'monto' => $metodo === 'efectivo' ? (string) (ceil($total / 100) * 100) : number_format($total, 2, '.', '')]],
                    ], $cajero);
                }

                $resumen = $turnos->resumen($turno);
                $turnos->cerrar($turno, $resumen['efectivo_esperado'], null, $cajero);
            });
        }
    }
}
