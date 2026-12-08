<?php

namespace App\Http\Middleware;

use App\Models\User;
use App\Support\Tenancy\InstitucionActual;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Fija la institución activa a partir del usuario autenticado. Un usuario
 * inactivo o de una institución suspendida pierde la sesión.
 */
class ResolverInstitucion
{
    public function __construct(private readonly InstitucionActual $contexto) {}

    public function handle(Request $request, Closure $next): Response
    {
        // Cada petición parte sin institución: nunca se hereda la de otra.
        $this->contexto->establecer(null);
        $usuario = $request->user();

        if (! $usuario instanceof User) {
            return $next($request);
        }

        $institucion = $usuario->institucion;
        $bloqueo = match (true) {
            ! $usuario->activo => 'Tu cuenta está desactivada. Pide a la dirección de tu institución que la reactive.',
            $usuario->institucion_id === null && ! $usuario->es_admin_plataforma => 'Tu cuenta no pertenece a ninguna institución.',
            $institucion !== null && ! $institucion->puedeOperar() => 'El servicio de tu institución está suspendido. Comunícate con la dirección.',
            default => null,
        };

        if ($bloqueo !== null) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return redirect()->route('login')->with('status', $bloqueo);
        }

        $this->contexto->establecer($institucion);

        if ($usuario->ultimo_acceso_en === null || $usuario->ultimo_acceso_en->lt(now()->subMinutes(5))) {
            $usuario->forceFill(['ultimo_acceso_en' => now()])->saveQuietly();
        }

        return $next($request);
    }
}
