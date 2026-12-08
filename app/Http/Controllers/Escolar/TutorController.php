<?php

namespace App\Http\Controllers\Escolar;

use App\Http\Controllers\Controller;
use App\Http\Requests\Escolar\ActualizarTutorRequest;
use App\Models\Alumno;
use App\Models\Tutor;
use App\Services\Escolar\PresentadorAlumno;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class TutorController extends Controller
{
    public function index(Request $request): Response
    {
        $presentador = PresentadorAlumno::para($request->user());
        $buscar = trim($request->string('buscar')->toString());

        $tutores = $this->consulta($buscar)
            ->with(['alumnos' => fn ($q) => $q->orderBy('nombre')])
            ->withCount('alumnos')
            ->orderBy('nombre')
            ->orderBy('apellidos')
            ->paginate(25)
            ->withQueryString()
            ->through(fn (Tutor $t): array => [
                ...$presentador->tutor($t),
                'alumnos_count' => $t->getAttribute('alumnos_count'),
                'alumnos' => $t->alumnos->map(fn (Alumno $a): array => [
                    'id' => $a->id,
                    'nombre' => $a->nombreCompleto(),
                    'parentesco' => $a->getRelation('pivot')->parentesco,
                ])->all(),
                'responsable_pago' => $t->alumnos->contains(fn (Alumno $a): bool => (bool) $a->getRelation('pivot')->responsable_pago),
            ]);

        return Inertia::render('tutores/index', [
            'tutores' => $tutores,
            'filtros' => ['buscar' => $buscar],
            'datosSensibles' => $presentador->sensibles(),
        ]);
    }

    public function show(Request $request, Tutor $tutor): Response
    {
        $presentador = PresentadorAlumno::para($request->user());
        $tutor->load(['alumnos' => fn ($q) => $q->with(['plantel', 'inscripcionActual.grupo.grado'])->orderBy('nombre')]);

        return Inertia::render('tutores/show', [
            'tutor' => $presentador->tutor($tutor),
            'alumnos' => $tutor->alumnos->map(fn (Alumno $a): array => [
                ...$presentador->fila($a),
                'parentesco' => $a->getRelation('pivot')->parentesco,
                'responsable_pago' => (bool) $a->getRelation('pivot')->responsable_pago,
                'contacto_emergencia' => (bool) $a->getRelation('pivot')->contacto_emergencia,
            ])->values(),
            'datosSensibles' => $presentador->sensibles(),
        ]);
    }

    public function update(ActualizarTutorRequest $request, Tutor $tutor): RedirectResponse
    {
        $tutor->update($request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Cambios guardados.']);

        return back();
    }

    /**
     * Búsqueda para vincular un tutor existente.
     */
    public function buscar(Request $request): JsonResponse
    {
        $q = trim($request->string('q')->toString());

        if (mb_strlen($q) < 2) {
            return response()->json([]);
        }

        $presentador = PresentadorAlumno::para($request->user());

        return response()->json($this->consulta($q)->withCount('alumnos')->orderBy('nombre')->limit(10)->get()
            ->map(fn (Tutor $t): array => [...$presentador->tutor($t), 'alumnos_count' => $t->getAttribute('alumnos_count')]));
    }

    /**
     * @return Builder<Tutor>
     */
    private function consulta(string $buscar): Builder
    {
        $like = fn (string $p): string => '%'.str_replace(['%', '_'], ['\%', '\_'], $p).'%';
        $palabras = array_slice(preg_split('/\s+/', $buscar, -1, PREG_SPLIT_NO_EMPTY) ?: [], 0, 5);

        return Tutor::query()->when($palabras !== [], function (Builder $q) use ($palabras, $like): void {
            foreach ($palabras as $p) {
                $q->where(fn (Builder $w) => $w->where('nombre', 'like', $like($p))
                    ->orWhere('apellidos', 'like', $like($p))
                    ->orWhere('correo', 'like', $like($p)));
            }
        });
    }
}
