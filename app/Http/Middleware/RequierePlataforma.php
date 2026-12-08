<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Administración global: solo personal de la plataforma.
 */
class RequierePlataforma
{
    public function handle(Request $request, Closure $next): Response
    {
        $usuario = $request->user();

        abort_unless($usuario instanceof User && $usuario->esDePlataforma(), 403);

        return $next($request);
    }
}
