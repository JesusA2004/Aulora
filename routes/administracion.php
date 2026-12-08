<?php

use App\Http\Controllers\Administracion\AuditoriaController;
use App\Http\Controllers\Administracion\InstitucionController;
use App\Http\Controllers\Administracion\RolController;
use App\Http\Controllers\Administracion\UsuarioController;
use Illuminate\Support\Facades\Route;

/*
| Administración institucional: usuarios y roles, configuración de la
| institución y bitácora de auditoría.
*/
Route::middleware(['auth', 'institucion'])->prefix('administracion')->name('administracion.')->group(function () {
    Route::middleware('permiso:usuarios.gestionar')->group(function () {
        Route::get('usuarios', [UsuarioController::class, 'index'])->name('usuarios.index');
        Route::post('usuarios', [UsuarioController::class, 'store'])->name('usuarios.store');
        Route::put('usuarios/{usuario}', [UsuarioController::class, 'update'])->whereNumber('usuario')->name('usuarios.update');
        Route::patch('usuarios/{usuario}/estado', [UsuarioController::class, 'estado'])->whereNumber('usuario')->name('usuarios.estado');
        Route::post('usuarios/{usuario}/acceso', [UsuarioController::class, 'reenviarAcceso'])->whereNumber('usuario')->middleware('throttle:10,1')->name('usuarios.acceso');
        Route::delete('usuarios/{usuario}/dos-pasos', [UsuarioController::class, 'restablecerDosPasos'])->whereNumber('usuario')->name('usuarios.dos-pasos');

        Route::get('roles', [RolController::class, 'index'])->name('roles.index');
        Route::post('roles', [RolController::class, 'store'])->name('roles.store');
        Route::put('roles/{rol}', [RolController::class, 'update'])->whereNumber('rol')->name('roles.update');
        Route::delete('roles/{rol}', [RolController::class, 'destroy'])->whereNumber('rol')->name('roles.destroy');
    });

    Route::middleware('permiso:institucion.configurar')->group(function () {
        Route::get('institucion', [InstitucionController::class, 'edit'])->name('institucion.edit');
        Route::put('institucion', [InstitucionController::class, 'update'])->name('institucion.update');
        Route::post('institucion/logo', [InstitucionController::class, 'subirLogo'])->name('institucion.logo.store');
        Route::delete('institucion/logo', [InstitucionController::class, 'eliminarLogo'])->name('institucion.logo.destroy');
    });

    Route::get('auditoria', AuditoriaController::class)->middleware('permiso:auditoria.ver')->name('auditoria');
});
