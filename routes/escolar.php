<?php

use App\Http\Controllers\Escolar\AlumnoController;
use App\Http\Controllers\Escolar\AlumnoTutorController;
use App\Http\Controllers\Escolar\CicloEscolarController;
use App\Http\Controllers\Escolar\GradoController;
use App\Http\Controllers\Escolar\GrupoController;
use App\Http\Controllers\Escolar\InscripcionController;
use App\Http\Controllers\Escolar\PlantelController;
use App\Http\Controllers\Escolar\TutorController;
use Illuminate\Support\Facades\Route;

/*
| Módulo «control_escolar». Todas las rutas exigen sesión, institución activa con el
| módulo contratado y, en cada ruta, el permiso correspondiente
| (middleware 'permiso:...' o Policies).
*/
Route::middleware(['auth', 'institucion:control_escolar'])->group(function () {
    // Alumnos
    Route::middleware('permiso:alumnos.ver')->group(function () {
        Route::get('alumnos', [AlumnoController::class, 'index'])->name('alumnos.index');
        Route::get('alumnos/exportar', [AlumnoController::class, 'exportar'])->name('alumnos.exportar');
        Route::get('alumnos/buscar', [AlumnoController::class, 'buscar'])->middleware('throttle:120,1')->name('alumnos.buscar');
    });

    Route::middleware('permiso:alumnos.crear')->group(function () {
        Route::get('alumnos/nuevo', [AlumnoController::class, 'create'])->name('alumnos.create');
        Route::post('alumnos', [AlumnoController::class, 'store'])->name('alumnos.store');
    });

    Route::post('alumnos/cambiar-grupo', [AlumnoController::class, 'cambiarGrupo'])
        ->middleware('permiso:inscripciones.gestionar')->name('alumnos.cambiar-grupo');

    Route::middleware('permiso:alumnos.ver')->group(function () {
        Route::get('alumnos/{alumno}', [AlumnoController::class, 'show'])->name('alumnos.show');
        Route::get('alumnos/{alumno}/resumen', [AlumnoController::class, 'resumen'])->name('alumnos.resumen');
    });

    Route::middleware('permiso:alumnos.editar')->group(function () {
        Route::put('alumnos/{alumno}', [AlumnoController::class, 'update'])->name('alumnos.update');
        Route::post('alumnos/{alumno}/tutores', [AlumnoTutorController::class, 'store'])->name('alumnos.tutores.store');
        Route::put('alumnos/{alumno}/tutores/{tutor}', [AlumnoTutorController::class, 'update'])->name('alumnos.tutores.update');
        Route::delete('alumnos/{alumno}/tutores/{tutor}', [AlumnoTutorController::class, 'destroy'])->name('alumnos.tutores.destroy');
    });

    Route::middleware('permiso:alumnos.baja')->group(function () {
        Route::post('alumnos/{alumno}/baja', [AlumnoController::class, 'baja'])->name('alumnos.baja');
        Route::post('alumnos/{alumno}/reactivar', [AlumnoController::class, 'reactivar'])->name('alumnos.reactivar');
    });

    // Inscripciones
    Route::middleware('permiso:inscripciones.gestionar')->group(function () {
        Route::get('inscripciones', [InscripcionController::class, 'index'])->name('inscripciones.index');
        Route::post('inscripciones', [InscripcionController::class, 'store'])->name('inscripciones.store');
        Route::post('inscripciones/reinscripcion', [InscripcionController::class, 'reinscribir'])->name('inscripciones.reinscribir');
        Route::get('inscripciones/grupos/{grupo}/alumnos', [InscripcionController::class, 'alumnosDelGrupo'])->name('inscripciones.grupo-alumnos');
        Route::post('inscripciones/{inscripcion}/baja', [InscripcionController::class, 'baja'])->name('inscripciones.baja');
    });

    // Tutores
    Route::middleware('permiso:alumnos.ver')->group(function () {
        Route::get('tutores', [TutorController::class, 'index'])->name('tutores.index');
        Route::get('tutores/buscar', [TutorController::class, 'buscar'])->middleware('throttle:120,1')->name('tutores.buscar');
        Route::get('tutores/{tutor}', [TutorController::class, 'show'])->name('tutores.show');
    });
    Route::put('tutores/{tutor}', [TutorController::class, 'update'])->middleware('permiso:alumnos.editar')->name('tutores.update');
});

/*
| Módulo «estructura_academica»: planteles, ciclos escolares, grados y grupos.
*/
Route::middleware(['auth', 'institucion:estructura_academica'])->prefix('estructura')->name('estructura.')->group(function () {
    Route::middleware('permiso:estructura.ver')->group(function () {
        Route::get('planteles', [PlantelController::class, 'index'])->name('planteles.index');
        Route::get('ciclos', [CicloEscolarController::class, 'index'])->name('ciclos.index');
        Route::get('grupos', [GrupoController::class, 'index'])->name('grupos.index');
    });

    Route::middleware('permiso:estructura.gestionar')->group(function () {
        Route::post('planteles', [PlantelController::class, 'store'])->name('planteles.store');
        Route::put('planteles/{plantel}', [PlantelController::class, 'update'])->name('planteles.update');
        Route::delete('planteles/{plantel}', [PlantelController::class, 'destroy'])->name('planteles.destroy');

        Route::post('ciclos', [CicloEscolarController::class, 'store'])->name('ciclos.store');
        Route::put('ciclos/{ciclo}', [CicloEscolarController::class, 'update'])->name('ciclos.update');
        Route::post('ciclos/{ciclo}/actual', [CicloEscolarController::class, 'marcarActual'])->name('ciclos.actual');
        Route::delete('ciclos/{ciclo}', [CicloEscolarController::class, 'destroy'])->name('ciclos.destroy');

        Route::post('grados', [GradoController::class, 'store'])->name('grados.store');
        Route::put('grados/{grado}', [GradoController::class, 'update'])->name('grados.update');
        Route::delete('grados/{grado}', [GradoController::class, 'destroy'])->name('grados.destroy');

        Route::post('grupos', [GrupoController::class, 'store'])->name('grupos.store');
        Route::put('grupos/{grupo}', [GrupoController::class, 'update'])->name('grupos.update');
        Route::delete('grupos/{grupo}', [GrupoController::class, 'destroy'])->name('grupos.destroy');
    });
});
