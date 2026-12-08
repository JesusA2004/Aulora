<?php

namespace App\Http\Middleware;

use App\Enums\Modulo;
use App\Support\Tenancy\InstitucionActual;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Rutas del sistema institucional: exigen institución activa y, si se indica,
 * que el plan tenga el módulo contratado (`institucion:finanzas`).
 */
class RequiereInstitucion
{
    public function __construct(private readonly InstitucionActual $contexto) {}

    public function handle(Request $request, Closure $next, ?string $modulo = null): Response
    {
        $institucion = $this->contexto->obtener();

        if ($institucion === null) {
            return $request->user()?->es_admin_plataforma
                ? redirect()->route('plataforma.inicio')
                : abort(403);
        }

        if ($modulo !== null) {
            abort_unless($institucion->tieneModulo(Modulo::from($modulo)), 403, 'Tu plan no incluye este módulo.');
        }

        return $next($request);
    }
}
