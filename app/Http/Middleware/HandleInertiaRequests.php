<?php

namespace App\Http\Middleware;

use App\Enums\EstadoSuscripcion;
use App\Enums\Modulo;
use App\Models\CicloEscolar;
use App\Models\Institucion;
use App\Models\User;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * @var string
     */
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Datos compartidos con todas las páginas. Los permisos se envían solo
     * para mostrar u ocultar interfaz: el backend los vuelve a verificar.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $usuario = $request->user();
        $institucion = app(InstitucionActual::class)->obtener();

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $usuario instanceof User ? [
                    'id' => $usuario->id,
                    'name' => $usuario->name,
                    'apellidos' => $usuario->apellidos,
                    'email' => $usuario->email,
                    'email_verified_at' => $usuario->email_verified_at,
                    'two_factor_enabled' => $usuario->two_factor_confirmed_at !== null,
                    'es_plataforma' => $usuario->esDePlataforma(),
                    'roles' => $institucion !== null ? $usuario->getRoleNames()->values() : [],
                ] : null,
                'permisos' => $usuario instanceof User && $institucion !== null
                    ? $usuario->getAllPermissions()->pluck('name')->values()
                    : [],
            ],
            'institucion' => $institucion !== null ? fn (): array => [
                'id' => $institucion->id,
                'nombre' => $institucion->nombre,
                'nombre_corto' => $institucion->nombre_corto,
                'logo_url' => $institucion->logoUrl(),
                'color_primario' => $institucion->color_primario,
                'color_acento' => $institucion->color_acento,
                'estado' => $institucion->estado->value,
                'prueba_hasta' => $institucion->prueba_hasta?->toDateString(),
                'modulos' => $institucion->modulosActivos(),
                'ciclo_actual' => CicloEscolar::actual()?->only(['id', 'nombre']),
            ] : null,
            'avisoSuscripcion' => fn (): ?array => $this->avisoSuscripcion($usuario, $institucion),
            'catalogoModulos' => fn (): array => Modulo::catalogo(),
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }

    /**
     * Aviso discreto para quien administra la institución cuando su
     * suscripción está por vencer o vencida. Nunca bloquea el servicio.
     *
     * @return array{estado: string, vigente_hasta: string, dias: int}|null
     */
    private function avisoSuscripcion(mixed $usuario, ?Institucion $institucion): ?array
    {
        if (! $usuario instanceof User || $institucion === null || $institucion->vigente_hasta === null) {
            return null;
        }

        $estado = $institucion->estadoSuscripcion();

        if (! in_array($estado, [EstadoSuscripcion::PorVencer, EstadoSuscripcion::Vencida], true) || ! $usuario->can('institucion.configurar')) {
            return null;
        }

        return [
            'estado' => $estado->value,
            'vigente_hasta' => $institucion->vigente_hasta->toDateString(),
            'dias' => EstadoSuscripcion::diasRestantes($institucion->vigente_hasta),
        ];
    }
}
