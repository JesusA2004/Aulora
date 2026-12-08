<?php

use App\Http\Controllers\Reportes\EjecucionReportesController;
use App\Http\Controllers\Reportes\ReportesController;
use Illuminate\Support\Facades\Route;

/*
| Módulo «reportes». Todas las rutas exigen sesión, institución activa con el
| módulo contratado y, en cada ruta, el permiso correspondiente
| (middleware 'permiso:...' o Policies).
|
| reportes.ver: tablero, constructor, vista previa y reportes guardados.
| reportes.exportar: descargas y vista previa del PDF (se revisa en el
| controlador para responder con un mensaje claro).
*/
Route::middleware(['auth', 'institucion:reportes'])->group(function () {
    Route::middleware('permiso:reportes.ver')->prefix('reportes')->name('reportes.')->group(function () {
        Route::get('/', [ReportesController::class, 'index'])->name('index');
        Route::get('constructor', [ReportesController::class, 'constructor'])->name('constructor');
        Route::post('/', [ReportesController::class, 'store'])->name('store');

        Route::post('vista-previa', [EjecucionReportesController::class, 'vistaPrevia'])->middleware('throttle:60,1')->name('vista-previa');
        Route::post('vista-previa/pdf', [EjecucionReportesController::class, 'vistaPreviaPdf'])->middleware('throttle:20,1')->name('vista-previa-pdf');
        Route::post('exportar', [EjecucionReportesController::class, 'exportar'])->middleware('throttle:20,1')->name('exportar');
        Route::get('opciones/{fuente}/{campo}', [EjecucionReportesController::class, 'opciones'])->name('opciones');
        Route::get('predefinidos/{clave}/exportar/{formato}', [EjecucionReportesController::class, 'exportarPredefinido'])
            ->whereIn('formato', ['pdf', 'excel'])->middleware('throttle:20,1')->name('predefinidos.exportar');

        Route::put('{reporte}', [ReportesController::class, 'update'])->whereNumber('reporte')->name('update');
        Route::delete('{reporte}', [ReportesController::class, 'destroy'])->whereNumber('reporte')->name('destroy');
        Route::post('{reporte}/duplicar', [ReportesController::class, 'duplicar'])->whereNumber('reporte')->name('duplicar');
        Route::get('{reporte}/exportar/{formato}', [EjecucionReportesController::class, 'exportarGuardado'])
            ->whereNumber('reporte')->whereIn('formato', ['pdf', 'excel'])->middleware('throttle:20,1')->name('guardados.exportar');
    });
});
