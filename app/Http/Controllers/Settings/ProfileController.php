<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Datos personales de la cuenta. Las cuentas no se eliminan desde aquí: la
 * dirección de la institución las desactiva desde Usuarios.
 */
class ProfileController extends Controller
{
    public function edit(Request $request): Response
    {
        /** @var User $usuario */
        $usuario = $request->user();

        return Inertia::render('settings/profile', [
            'perfil' => [
                'name' => $usuario->name,
                'apellidos' => $usuario->apellidos,
                'email' => $usuario->email,
                'telefono' => $usuario->telefono,
            ],
            'nombre_institucion' => $usuario->institucion?->nombre,
            'roles' => $usuario->institucion_id !== null ? $usuario->getRoleNames()->values() : [],
        ]);
    }

    public function update(ProfileUpdateRequest $request): RedirectResponse
    {
        /** @var User $usuario */
        $usuario = $request->user();
        $usuario->fill($request->validated());

        if ($usuario->isDirty('email')) {
            $usuario->email_verified_at = null;
        }

        $usuario->save();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Perfil guardado.']);

        return to_route('profile.edit');
    }
}
