<?php

namespace App\Http\Controllers\Publico;

use App\Enums\Modulo;
use App\Http\Controllers\Controller;
use App\Models\PaginaSitio;
use App\Models\Plan;
use Inertia\Inertia;
use Inertia\Response;

class PaginaPrincipalController extends Controller
{
    public function __invoke(): Response
    {
        // Página de inicio publicada desde el Studio; null → la landing usa su contenido por defecto.
        $inicio = PaginaSitio::query()->publicadas()->where('es_inicio', true)->first();

        return Inertia::render('welcome', [
            ...self::datosComerciales(),
            'pagina' => $inicio !== null && $inicio->bloques_publicados !== [] ? $inicio->paraPublico() : null,
            'menu' => PaginaSitio::menu(),
        ]);
    }

    /**
     * Datos que comparten las páginas comerciales (inicio y /p/{slug}).
     *
     * @return array<string, mixed>
     */
    public static function datosComerciales(): array
    {
        return [
            // Los planes y precios salen de la administración global; si no hay precio, se cotiza.
            'planes' => Plan::query()->where('activo', true)->orderBy('orden')->get()
                ->map(fn (Plan $plan): array => [
                    'clave' => $plan->clave,
                    'nombre' => $plan->nombre,
                    'descripcion' => $plan->descripcion,
                    'precio_mensual' => $plan->precio_mensual !== null ? (float) $plan->precio_mensual : null,
                    'limite_alumnos' => $plan->limite_alumnos,
                    'limite_usuarios' => $plan->limite_usuarios,
                    'limite_planteles' => $plan->limite_planteles,
                    'modulos' => $plan->modulos,
                ]),
            'modulos' => Modulo::catalogo(),
        ];
    }
}
