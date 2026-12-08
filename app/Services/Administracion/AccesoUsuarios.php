<?php

namespace App\Services\Administracion;

use App\Models\User;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;

/**
 * Entrega de acceso a usuarios nuevos o que lo perdieron: enlace para
 * definir contraseña (broker de Fortify) o contraseña temporal que se muestra
 * una sola vez.
 */
final class AccesoUsuarios
{
    /**
     * Envía el enlace para definir contraseña. Devuelve un mensaje de error
     * si no se pudo enviar (por ejemplo, si se pidió hace menos de un minuto).
     */
    public function enviarEnlace(User $usuario): ?string
    {
        $estado = Password::broker()->sendResetLink(['email' => $usuario->email]);

        return match ($estado) {
            Password::RESET_LINK_SENT => null,
            Password::RESET_THROTTLED => 'Ya se envió un enlace hace unos momentos. Espera un minuto e inténtalo de nuevo.',
            default => 'No se pudo enviar el enlace a ese correo.',
        };
    }

    public function contrasenaTemporal(): string
    {
        return Str::password(12, symbols: false);
    }

    public function restablecerDosPasos(User $usuario): void
    {
        $usuario->forceFill([
            'two_factor_secret' => null,
            'two_factor_recovery_codes' => null,
            'two_factor_confirmed_at' => null,
        ])->save();
    }
}
