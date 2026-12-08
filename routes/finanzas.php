<?php

use App\Http\Controllers\Finanzas\BecaController;
use App\Http\Controllers\Finanzas\CargoController;
use App\Http\Controllers\Finanzas\CobranzaController;
use App\Http\Controllers\Finanzas\ConceptoCobroController;
use App\Http\Controllers\Finanzas\CuentaAlumnoController;
use App\Http\Controllers\Finanzas\EstadoCuentaController;
use App\Http\Controllers\Finanzas\PagoController;
use Illuminate\Support\Facades\Route;

/*
| Módulo «finanzas». Todas las rutas exigen sesión, institución activa con el
| módulo contratado y, en cada ruta, el permiso correspondiente
| (middleware 'permiso:...' o Policies).
*/
Route::middleware(['auth', 'institucion:finanzas'])->prefix('finanzas')->name('finanzas.')->group(function () {
    Route::middleware('permiso:finanzas.ver')->group(function () {
        Route::get('/', CobranzaController::class)->name('cobranza');

        Route::get('pagos', [PagoController::class, 'index'])->name('pagos.index');
        Route::get('pagos/{pago}', [PagoController::class, 'show'])->name('pagos.show')->whereNumber('pago');
        Route::get('pagos/{pago}/recibo', [PagoController::class, 'recibo'])->name('pagos.recibo')->whereNumber('pago');

        Route::get('cargos', [CargoController::class, 'index'])->name('cargos.index');
        Route::get('becas', [BecaController::class, 'index'])->name('becas.index');

        Route::get('estado-cuenta/{alumno}', [EstadoCuentaController::class, 'show'])->name('estado-cuenta.show')->whereNumber('alumno');
        Route::get('estado-cuenta/{alumno}/pdf', [EstadoCuentaController::class, 'pdf'])->name('estado-cuenta.pdf')->whereNumber('alumno');

        // Búsqueda de alumnos y saldo pendiente para los formularios (JSON).
        Route::get('alumnos/buscar', [CuentaAlumnoController::class, 'buscar'])->middleware('throttle:120,1')->name('alumnos.buscar');
        Route::get('alumnos/{alumno}/pendientes', [CuentaAlumnoController::class, 'pendientes'])->name('alumnos.pendientes')->whereNumber('alumno');
    });

    Route::post('pagos', [PagoController::class, 'store'])->middleware('permiso:finanzas.cobrar')->name('pagos.store');
    Route::post('pagos/{pago}/cancelar', [PagoController::class, 'cancelar'])->middleware('permiso:finanzas.cancelar_pagos')->name('pagos.cancelar')->whereNumber('pago');

    Route::middleware('permiso:finanzas.cargos')->group(function () {
        Route::post('cargos', [CargoController::class, 'store'])->name('cargos.store');
        Route::post('cargos/colegiaturas', [CargoController::class, 'generarColegiaturas'])->name('cargos.colegiaturas');
        Route::post('cargos/recargos', [CargoController::class, 'aplicarRecargos'])->name('cargos.recargos');
        Route::post('cargos/{cargo}/cancelar', [CargoController::class, 'cancelar'])->name('cargos.cancelar')->whereNumber('cargo');
    });

    Route::middleware('permiso:finanzas.becas')->group(function () {
        Route::post('becas', [BecaController::class, 'store'])->name('becas.store');
        Route::put('becas/{beca}', [BecaController::class, 'update'])->name('becas.update')->whereNumber('beca');
    });

    Route::middleware('permiso:finanzas.conceptos')->group(function () {
        Route::get('conceptos', [ConceptoCobroController::class, 'index'])->name('conceptos.index');
        Route::post('conceptos', [ConceptoCobroController::class, 'store'])->name('conceptos.store');
        Route::put('conceptos/{concepto}', [ConceptoCobroController::class, 'update'])->name('conceptos.update')->whereNumber('concepto');
        Route::delete('conceptos/{concepto}', [ConceptoCobroController::class, 'destroy'])->name('conceptos.destroy')->whereNumber('concepto');
    });
});
