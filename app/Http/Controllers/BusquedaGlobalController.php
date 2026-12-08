<?php

namespace App\Http\Controllers;

use App\Models\Alumno;
use App\Models\Tutor;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Búsqueda de la paleta de comandos: alumnos y tutores de la institución
 * activa (el scope global garantiza el aislamiento).
 */
class BusquedaGlobalController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        /** @var User $usuario */
        $usuario = $request->user();
        $q = trim((string) $request->string('q'));

        if (mb_strlen($q) < 2 || ! $usuario->can('alumnos.ver')) {
            return response()->json([]);
        }

        // Cada palabra debe aparecer en algún campo: «ana lópez» encuentra a Ana López Ruiz.
        $palabras = array_slice(preg_split('/\s+/', $q) ?: [], 0, 4);
        $like = fn (string $p): string => '%'.str_replace(['%', '_'], ['\%', '\_'], $p).'%';

        $alumnos = Alumno::query()
            ->where(function ($consulta) use ($palabras, $like): void {
                foreach ($palabras as $p) {
                    $consulta->where(fn ($w) => $w->where('matricula', 'like', $like($p))
                        ->orWhere('nombre', 'like', $like($p))
                        ->orWhere('apellido_paterno', 'like', $like($p))
                        ->orWhere('apellido_materno', 'like', $like($p)));
                }
            })
            ->with('inscripcionActual.grupo.grado')
            ->limit(6)
            ->get()
            ->map(fn (Alumno $a): array => [
                'tipo' => 'alumno',
                'id' => $a->id,
                'titulo' => $a->nombreCompleto(),
                'detalle' => trim($a->matricula.' '.($a->inscripcionActual?->grupo?->etiqueta() ?? '')),
                'href' => "/alumnos/{$a->id}",
            ]);

        $tutores = Tutor::query()
            ->where(function ($consulta) use ($palabras, $like): void {
                foreach ($palabras as $p) {
                    $consulta->where(fn ($w) => $w->where('nombre', 'like', $like($p))->orWhere('apellidos', 'like', $like($p)));
                }
            })
            ->limit(4)
            ->get()
            ->map(fn (Tutor $t): array => [
                'tipo' => 'tutor',
                'id' => $t->id,
                'titulo' => $t->nombreCompleto(),
                'detalle' => $t->telefono ?? '',
                'href' => "/tutores/{$t->id}",
            ]);

        return response()->json($alumnos->concat($tutores)->values());
    }
}
