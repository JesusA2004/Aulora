<?php

use App\Http\Controllers\Firma\FirmaRemotaController;
use Illuminate\Support\Facades\Route;

/*
| Firma remota de consentimientos: página pública protegida por token de un
| solo uso (el tutor firma desde su teléfono, sin cuenta).
*/
Route::middleware(['throttle:30,1'])->group(function () {
    Route::get('firma/{token}', [FirmaRemotaController::class, 'mostrar'])->name('firma.mostrar');
    Route::post('firma/{token}', [FirmaRemotaController::class, 'firmar'])->middleware('throttle:10,1')->name('firma.firmar');
});
