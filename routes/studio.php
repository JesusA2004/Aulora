<?php

use App\Http\Controllers\Publico\PaginaSitioPublicaController;
use App\Http\Controllers\Studio\MedioSitioController;
use App\Http\Controllers\Studio\PaginaSitioController;
use App\Http\Controllers\Studio\PublicacionController;
use Illuminate\Support\Facades\Route;

/*
| Studio del sitio comercial (personal de la plataforma): páginas por bloques,
| borrador con guardado automático, publicación con historial y biblioteca de
| imágenes. Las páginas extra se sirven en /p/{slug}.
*/
Route::middleware(['auth', 'plataforma'])->prefix('plataforma/studio')->name('studio.')->group(function () {
    Route::get('/', [PaginaSitioController::class, 'index'])->name('index');

    Route::post('paginas', [PaginaSitioController::class, 'store'])->name('paginas.store');
    Route::get('paginas/{pagina}/editor', [PaginaSitioController::class, 'editor'])->name('paginas.editor');
    Route::put('paginas/{pagina}', [PaginaSitioController::class, 'update'])->name('paginas.update');
    Route::delete('paginas/{pagina}', [PaginaSitioController::class, 'destroy'])->name('paginas.destroy');
    Route::put('paginas/{pagina}/borrador', [PaginaSitioController::class, 'borrador'])
        ->middleware('throttle:120,1')->name('paginas.borrador');
    Route::post('paginas/{pagina}/duplicar', [PaginaSitioController::class, 'duplicar'])->name('paginas.duplicar');

    Route::post('paginas/{pagina}/publicar', [PublicacionController::class, 'publicar'])->name('paginas.publicar');
    Route::post('paginas/{pagina}/despublicar', [PublicacionController::class, 'despublicar'])->name('paginas.despublicar');
    Route::post('paginas/{pagina}/versiones/{version}/restaurar', [PublicacionController::class, 'restaurar'])->name('paginas.versiones.restaurar');

    Route::get('medios', [MedioSitioController::class, 'index'])->name('medios.index');
    Route::post('medios', [MedioSitioController::class, 'store'])->middleware('throttle:60,1')->name('medios.store');
    Route::patch('medios/{medio}', [MedioSitioController::class, 'update'])->name('medios.update');
    Route::delete('medios/{medio}', [MedioSitioController::class, 'destroy'])->name('medios.destroy');
});

Route::get('p/{slug}', PaginaSitioPublicaController::class)
    ->where('slug', '[a-z0-9]+(?:-[a-z0-9]+)*')
    ->name('sitio.pagina');
