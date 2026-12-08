<?php

use App\Http\Controllers\Expedientes\AvisoPrivacidadController;
use App\Http\Controllers\Expedientes\ConsentimientosController;
use App\Http\Controllers\Expedientes\DocumentosController;
use App\Http\Controllers\Expedientes\PanelExpedientesController;
use App\Http\Controllers\Expedientes\TiposDocumentoController;
use Illuminate\Support\Facades\Route;

/*
| Expedientes digitales (alumnos y personal) y consentimientos de tratamiento
| de datos. Los archivos se sirven solo por estas rutas, que verifican
| institución (scope global → 404 para otra institución) y permiso.
*/
Route::middleware(['auth', 'institucion'])->group(function () {
    // Documentos de un expediente (alumno o empleado). El módulo se verifica en el controlador según el tipo.
    Route::prefix('expedientes')->name('expedientes.')->group(function () {
        Route::get('{tipo}/{id}/documentos', [DocumentosController::class, 'index'])->whereNumber('id')
            ->whereIn('tipo', ['alumno', 'empleado'])
            ->middleware('permiso:expedientes.ver')->name('documentos.index');
        Route::post('{tipo}/{id}/documentos', [DocumentosController::class, 'store'])->whereNumber('id')
            ->whereIn('tipo', ['alumno', 'empleado'])
            ->middleware(['permiso:expedientes.subir', 'throttle:40,1'])->name('documentos.store');

        Route::get('documentos/{documento}/ver', [DocumentosController::class, 'ver'])->whereNumber('documento')->name('documentos.ver');
        Route::get('documentos/{documento}/descargar', [DocumentosController::class, 'descargar'])->whereNumber('documento')->name('documentos.descargar');
        Route::patch('documentos/{documento}/revision', [DocumentosController::class, 'revisar'])->whereNumber('documento')->name('documentos.revisar');
        Route::post('documentos/{documento}/reemplazar', [DocumentosController::class, 'reemplazar'])->whereNumber('documento')
            ->middleware('throttle:40,1')->name('documentos.reemplazar');
        Route::delete('documentos/{documento}', [DocumentosController::class, 'destroy'])->whereNumber('documento')->name('documentos.destroy');
    });

    Route::middleware('institucion:control_escolar')->group(function () {
        Route::get('expedientes', [PanelExpedientesController::class, 'index'])
            ->middleware('permiso:expedientes.ver')->name('expedientes.index');

        Route::get('expedientes/tipos', [TiposDocumentoController::class, 'index'])
            ->middleware('permiso:expedientes.ver')->name('expedientes.tipos.index');
        Route::post('expedientes/tipos', [TiposDocumentoController::class, 'store'])
            ->middleware('permiso:expedientes.validar')->name('expedientes.tipos.store');
        Route::put('expedientes/tipos/{tipoDocumento}', [TiposDocumentoController::class, 'update'])->whereNumber('tipoDocumento')
            ->middleware('permiso:expedientes.validar')->name('expedientes.tipos.update');

        // Consentimientos de tratamiento de datos (LFPDPPP).
        Route::prefix('consentimientos')->name('consentimientos.')->group(function () {
            Route::get('alumnos/{alumno}', [ConsentimientosController::class, 'alumno'])->whereNumber('alumno')
                ->middleware('permiso:alumnos.ver')->name('alumno');
            Route::get('{consentimiento}/pdf', [ConsentimientosController::class, 'pdf'])->whereNumber('consentimiento')
                ->middleware('permiso:alumnos.ver')->name('pdf');

            Route::middleware('permiso:consentimientos.gestionar')->group(function () {
                Route::get('/', [ConsentimientosController::class, 'index'])->name('index');
                Route::post('alumnos/{alumno}/enlace', [ConsentimientosController::class, 'enlace'])->whereNumber('alumno')->name('enlace');
                Route::post('enlaces', [ConsentimientosController::class, 'enlacesMasivos'])->name('enlaces');
                Route::get('alumnos/{alumno}/presencial', [ConsentimientosController::class, 'presencial'])->whereNumber('alumno')->name('presencial');
                Route::post('alumnos/{alumno}/presencial', [ConsentimientosController::class, 'firmarPresencial'])->whereNumber('alumno')->name('presencial.firmar');
                Route::post('{consentimiento}/revocar', [ConsentimientosController::class, 'revocar'])->whereNumber('consentimiento')
                    ->name('revocar');

                Route::get('aviso', [AvisoPrivacidadController::class, 'index'])->name('aviso.index');
                Route::post('aviso', [AvisoPrivacidadController::class, 'store'])->name('aviso.store');
                Route::put('aviso/{aviso}', [AvisoPrivacidadController::class, 'update'])->whereNumber('aviso')->name('aviso.update');
                Route::post('aviso/{aviso}/publicar', [AvisoPrivacidadController::class, 'publicar'])->whereNumber('aviso')->name('aviso.publicar');
            });
        });
    });
});
