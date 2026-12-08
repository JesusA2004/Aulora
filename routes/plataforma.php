<?php

use App\Http\Controllers\Plataforma\InstitucionController;
use App\Http\Controllers\Plataforma\PlanController;
use App\Http\Controllers\Plataforma\ResumenController;
use App\Http\Controllers\Plataforma\SolicitudDemoController;
use Illuminate\Support\Facades\Route;

/*
| Administración global (personal de la plataforma): instituciones, planes,
| módulos, límites, solicitudes de demostración y estadísticas.
*/
Route::middleware(['auth', 'plataforma'])->prefix('plataforma')->name('plataforma.')->group(function () {
    Route::get('/', ResumenController::class)->name('inicio');

    Route::get('instituciones', [InstitucionController::class, 'index'])->name('instituciones.index');
    Route::post('instituciones', [InstitucionController::class, 'store'])->name('instituciones.store');
    Route::get('instituciones/{institucion}', [InstitucionController::class, 'show'])->whereNumber('institucion')->name('instituciones.show');
    Route::put('instituciones/{institucion}', [InstitucionController::class, 'update'])->whereNumber('institucion')->name('instituciones.update');
    Route::patch('instituciones/{institucion}/estado', [InstitucionController::class, 'estado'])->whereNumber('institucion')->name('instituciones.estado');

    Route::get('planes', [PlanController::class, 'index'])->name('planes.index');
    Route::post('planes', [PlanController::class, 'store'])->name('planes.store');
    Route::put('planes/{plan}', [PlanController::class, 'update'])->name('planes.update');
    Route::delete('planes/{plan}', [PlanController::class, 'destroy'])->name('planes.destroy');

    Route::get('solicitudes', [SolicitudDemoController::class, 'index'])->name('solicitudes.index');
    Route::patch('solicitudes/{solicitud}', [SolicitudDemoController::class, 'update'])->name('solicitudes.update');
    Route::post('solicitudes/{solicitud}/notas', [SolicitudDemoController::class, 'nota'])->name('solicitudes.notas.store');
});
