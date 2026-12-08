<?php

use App\Http\Controllers\Caja\CajaController;
use App\Http\Controllers\Caja\FichaPagoController;
use App\Http\Controllers\Caja\IngresosController;
use App\Http\Controllers\Caja\TurnoController;
use App\Http\Controllers\Caja\VentaController;
use App\Http\Controllers\Inventario\CategoriaController;
use App\Http\Controllers\Inventario\ProductoController;
use Illuminate\Support\Facades\Route;

/*
| Inventario (módulo «inventario») y punto de venta (módulo «punto_venta»).
*/
Route::middleware(['auth', 'institucion:inventario'])->prefix('inventario')->name('inventario.')->group(function () {
    Route::middleware('permiso:inventario.ver')->group(function () {
        Route::get('/', [ProductoController::class, 'index'])->name('index');
        Route::get('etiquetas', [ProductoController::class, 'etiquetas'])->name('etiquetas');
        Route::get('productos/{producto}/kardex', [ProductoController::class, 'kardex'])->name('productos.kardex');
    });

    Route::middleware('permiso:inventario.gestionar')->group(function () {
        Route::post('productos', [ProductoController::class, 'store'])->name('productos.store');
        Route::put('productos/{producto}', [ProductoController::class, 'update'])->name('productos.update');
        Route::post('productos/{producto}/entradas', [ProductoController::class, 'entrada'])->name('productos.entrada');
        Route::post('productos/{producto}/ajustes', [ProductoController::class, 'ajuste'])->name('productos.ajuste');

        Route::post('categorias', [CategoriaController::class, 'store'])->name('categorias.store');
        Route::put('categorias/{categoria}', [CategoriaController::class, 'update'])->name('categorias.update');
        Route::delete('categorias/{categoria}', [CategoriaController::class, 'destroy'])->name('categorias.destroy');
    });
});

Route::middleware(['auth', 'institucion:punto_venta'])->prefix('caja')->name('caja.')->group(function () {
    Route::middleware('permiso:caja.operar')->group(function () {
        Route::get('/', [CajaController::class, 'index'])->name('index');
        Route::get('escanear', [CajaController::class, 'escanear'])->middleware('throttle:240,1')->name('escanear');
        Route::get('productos/buscar', [CajaController::class, 'buscarProductos'])->middleware('throttle:240,1')->name('productos.buscar');
        Route::get('alumnos/buscar', [CajaController::class, 'buscarAlumnos'])->middleware('throttle:120,1')->name('alumnos.buscar');
        Route::get('alumnos/{alumno}/pendientes', [CajaController::class, 'pendientes'])->name('alumnos.pendientes');
        Route::post('cobrar', [CajaController::class, 'cobrar'])->middleware('throttle:60,1')->name('cobrar');
        Route::get('comprobantes/{clave}', [CajaController::class, 'comprobante'])->name('comprobantes.show');
        Route::get('comprobantes/{clave}/pdf', [CajaController::class, 'comprobantePdf'])->name('comprobantes.pdf');

        Route::get('turnos', [TurnoController::class, 'index'])->name('turnos.index');
        Route::post('turnos', [TurnoController::class, 'abrir'])->name('turnos.abrir');
        Route::get('turnos/{turno}', [TurnoController::class, 'show'])->name('turnos.show');
        Route::post('turnos/{turno}/cerrar', [TurnoController::class, 'cerrar'])->name('turnos.cerrar');
        Route::get('turnos/{turno}/corte', [TurnoController::class, 'corte'])->name('turnos.corte');

        Route::get('ventas', [VentaController::class, 'index'])->name('ventas.index');
        Route::get('ventas/{venta}', [VentaController::class, 'show'])->name('ventas.show');
    });

    Route::post('ventas/{venta}/cancelar', [VentaController::class, 'cancelar'])->middleware('permiso:caja.cancelar')->name('ventas.cancelar');

    Route::get('ingresos', IngresosController::class)->middleware('permiso:caja.supervisar|finanzas.ver')->name('ingresos');
});

/*
| Fichas de pago de colegiatura (QR). Son datos de finanzas: basta el módulo
| «finanzas» y que el usuario cobre en caja o consulte finanzas.
*/
Route::middleware(['auth', 'institucion:finanzas'])->prefix('caja/fichas')->name('caja.fichas.')->group(function () {
    Route::middleware('permiso:caja.operar|finanzas.ver')->group(function () {
        Route::get('resumen', [FichaPagoController::class, 'resumen'])->middleware('throttle:120,1')->name('resumen');
        Route::get('imprimir', [FichaPagoController::class, 'imprimir'])->middleware('throttle:60,1')->name('imprimir');
        Route::get('{cargo}', [FichaPagoController::class, 'show'])->whereNumber('cargo')->name('show');
        Route::post('/', [FichaPagoController::class, 'store'])->name('store');
    });

    Route::post('colegiaturas', [FichaPagoController::class, 'colegiaturas'])->middleware(['permiso:finanzas.cargos', 'throttle:20,1'])->name('colegiaturas');
});
