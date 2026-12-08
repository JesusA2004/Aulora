<?php

namespace App\Http\Controllers\Escolar;

use App\Http\Controllers\Controller;
use App\Http\Requests\Escolar\ActualizarVinculoTutorRequest;
use App\Http\Requests\Escolar\VincularTutorRequest;
use App\Models\Alumno;
use App\Models\Tutor;
use App\Models\User;
use App\Services\Escolar\GestionAlumnos;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

/**
 * Vínculo alumno–tutor (parentesco, responsable de pago, contacto de emergencia).
 */
class AlumnoTutorController extends Controller
{
    public function store(VincularTutorRequest $request, Alumno $alumno, GestionAlumnos $gestion): RedirectResponse
    {
        if ($request->input('modo') === 'existente' && $alumno->tutores()->whereKey($request->integer('id'))->exists()) {
            return back()->withErrors(['id' => 'Ese tutor ya está vinculado al alumno.']);
        }

        /** @var User $usuario */
        $usuario = $request->user();
        $gestion->vincularTutor($alumno, $request->validated(), $usuario);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Tutor vinculado.']);

        return back();
    }

    public function update(ActualizarVinculoTutorRequest $request, Alumno $alumno, Tutor $tutor): RedirectResponse
    {
        abort_unless($alumno->tutores()->whereKey($tutor->id)->exists(), 404);

        DB::transaction(function () use ($request, $alumno, $tutor): void {
            if ($request->boolean('responsable_pago')) {
                DB::table('alumno_tutor')->where('alumno_id', $alumno->id)->update(['responsable_pago' => false]);
            }

            $alumno->tutores()->updateExistingPivot($tutor->id, [
                'parentesco' => $request->string('parentesco')->toString(),
                'responsable_pago' => $request->boolean('responsable_pago'),
                'contacto_emergencia' => $request->boolean('contacto_emergencia'),
            ]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Vínculo guardado.']);

        return back();
    }

    public function destroy(Request $request, Alumno $alumno, Tutor $tutor): RedirectResponse
    {
        abort_unless($alumno->tutores()->whereKey($tutor->id)->exists(), 404);

        $alumno->tutores()->detach($tutor->id);
        activity()->performedOn($alumno)->causedBy($request->user())->log('Tutor desvinculado: '.$tutor->nombreCompleto());

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Tutor desvinculado.']);

        return back();
    }
}
