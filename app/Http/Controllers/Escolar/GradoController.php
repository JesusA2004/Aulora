<?php

namespace App\Http\Controllers\Escolar;

use App\Http\Controllers\Controller;
use App\Http\Requests\Escolar\GradoRequest;
use App\Models\Grado;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class GradoController extends Controller
{
    public function store(GradoRequest $request): RedirectResponse
    {
        $datos = $request->validated();
        $datos['orden'] ??= (int) Grado::query()->where('plantel_id', $datos['plantel_id'])->max('orden') + 1;
        Grado::query()->create($datos);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Grado agregado.']);

        return back();
    }

    public function update(GradoRequest $request, Grado $grado): RedirectResponse
    {
        $datos = $request->validated();

        if ((int) $datos['plantel_id'] !== $grado->plantel_id && $grado->grupos()->exists()) {
            return back()->withErrors(['plantel_id' => 'El grado ya tiene grupos; no se puede mover a otro plantel.']);
        }

        $grado->update([...$datos, 'orden' => $datos['orden'] ?? $grado->orden]);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Cambios guardados.']);

        return back();
    }

    public function destroy(Grado $grado): RedirectResponse
    {
        if ($grado->grupos()->exists()) {
            return back()->withErrors(['grado' => 'El grado tiene grupos. Elimina primero sus grupos.']);
        }

        $grado->delete();
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Grado eliminado.']);

        return back();
    }
}
