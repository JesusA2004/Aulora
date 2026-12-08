<?php

use App\Http\Controllers\Personal\EmpleadosController;
use Illuminate\Support\Facades\Route;

/*
| Módulo «recursos_humanos» (Personal): docentes y personal administrativo con
| su expediente digital (documentos en routes/expedientes.php).
*/
Route::middleware(['auth', 'institucion:recursos_humanos'])->prefix('personal')->name('personal.')->group(function () {
    Route::get('/', [EmpleadosController::class, 'index'])->middleware('permiso:personal.ver')->name('index');
    Route::post('/', [EmpleadosController::class, 'store'])->middleware('permiso:personal.gestionar')->name('store');
    Route::get('{empleado}', [EmpleadosController::class, 'show'])->whereNumber('empleado')->middleware('permiso:personal.ver')->name('show');
    Route::put('{empleado}', [EmpleadosController::class, 'update'])->whereNumber('empleado')->middleware('permiso:personal.gestionar')->name('update');
});
