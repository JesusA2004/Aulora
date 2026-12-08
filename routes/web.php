<?php

use App\Http\Controllers\BusquedaGlobalController;
use App\Http\Controllers\InicioController;
use App\Http\Controllers\Publico\LogoInstitucionController;
use App\Http\Controllers\Publico\PaginaPrincipalController;
use App\Http\Controllers\Publico\SolicitudDemoController;
use Illuminate\Support\Facades\Route;

// Página comercial pública.
Route::get('/', PaginaPrincipalController::class)->name('home');
Route::post('solicitar-demo', [SolicitudDemoController::class, 'store'])
    ->middleware('throttle:5,10')
    ->name('solicitud-demo.store');
Route::get('instituciones/{institucion:slug}/logo', LogoInstitucionController::class)->name('institucion.logo');

Route::middleware(['auth'])->group(function () {
    // Punto de entrada tras iniciar sesión: tablero institucional o plataforma.
    Route::get('inicio', InicioController::class)->name('inicio');
    Route::get('buscar', BusquedaGlobalController::class)->middleware(['institucion', 'throttle:60,1'])->name('buscar');
});

require __DIR__.'/escolar.php';
require __DIR__.'/finanzas.php';
require __DIR__.'/personal.php';
require __DIR__.'/caja.php';
require __DIR__.'/expedientes.php';
require __DIR__.'/reportes.php';
require __DIR__.'/administracion.php';
require __DIR__.'/plataforma.php';
require __DIR__.'/studio.php';
require __DIR__.'/firma.php';
require __DIR__.'/settings.php';
