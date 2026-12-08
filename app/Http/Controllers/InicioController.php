<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\Tablero\TableroInstitucionalService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class InicioController extends Controller
{
    public function __invoke(Request $request, TableroInstitucionalService $tablero): Response|RedirectResponse
    {
        /** @var User $usuario */
        $usuario = $request->user();

        if ($usuario->esDePlataforma()) {
            return to_route('plataforma.inicio');
        }

        return Inertia::render('inicio', $tablero->paraUsuario($usuario));
    }
}
