<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\PasswordUpdateRequest;
use App\Http\Requests\Settings\TwoFactorAuthenticationRequest;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;
use Laravel\Fortify\Features;

/**
 * Contraseña, verificación en dos pasos (Fortify) y sesiones abiertas.
 */
class SecurityController extends Controller
{
    public function edit(TwoFactorAuthenticationRequest $request): Response
    {
        /** @var User $usuario */
        $usuario = $request->user();

        $props = [
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
            'canManageTwoFactor' => Features::canManageTwoFactorAuthentication(),
            'sesiones' => $this->sesiones($request),
        ];

        if ($props['canManageTwoFactor']) {
            $request->ensureStateIsValid();

            $props['twoFactorEnabled'] = $usuario->hasEnabledTwoFactorAuthentication();
            $props['twoFactorPending'] = $usuario->two_factor_secret !== null && $usuario->two_factor_confirmed_at === null;
            $props['requiresConfirmation'] = Features::optionEnabled(Features::twoFactorAuthentication(), 'confirm');
        }

        return Inertia::render('settings/security', $props);
    }

    public function update(PasswordUpdateRequest $request): RedirectResponse
    {
        $request->user()->update([
            'password' => $request->password,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Contraseña actualizada.']);

        return back();
    }

    /**
     * Cierra todas las sesiones de la cuenta excepto la actual.
     */
    public function cerrarOtrasSesiones(Request $request): RedirectResponse
    {
        $request->validate(['password' => ['required', 'string', 'current_password']], [
            'password.current_password' => 'La contraseña no es correcta.',
        ]);

        Auth::logoutOtherDevices($request->string('password')->toString());

        if (config('session.driver') === 'database') {
            DB::connection(config('session.connection'))
                ->table(config('session.table', 'sessions'))
                ->where('user_id', $request->user()->getAuthIdentifier())
                ->where('id', '!=', $request->session()->getId())
                ->delete();
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Cerraste la sesión en los demás dispositivos.']);

        return back();
    }

    /**
     * @return list<array{id: string, dispositivo: string, navegador: string, ip: string|null, ultima_actividad: string, actual: bool, movil: bool}>
     */
    private function sesiones(Request $request): array
    {
        if (config('session.driver') !== 'database') {
            return [];
        }

        return DB::connection(config('session.connection'))
            ->table(config('session.table', 'sessions'))
            ->where('user_id', $request->user()->getAuthIdentifier())
            ->orderByDesc('last_activity')
            ->get()
            ->map(function (object $sesion) use ($request): array {
                $agente = (string) ($sesion->user_agent ?? '');

                return [
                    'id' => substr(hash('sha256', (string) $sesion->id), 0, 16),
                    'dispositivo' => self::sistema($agente),
                    'navegador' => self::navegador($agente),
                    'ip' => $sesion->ip_address,
                    'ultima_actividad' => Carbon::createFromTimestamp((int) $sesion->last_activity)->toIso8601String(),
                    'actual' => $sesion->id === $request->session()->getId(),
                    'movil' => (bool) preg_match('/Mobile|Android|iPhone|iPad/i', $agente),
                ];
            })
            ->all();
    }

    private static function sistema(string $agente): string
    {
        return match (true) {
            str_contains($agente, 'Windows') => 'Windows',
            (bool) preg_match('/iPhone|iPad/', $agente) => 'iOS',
            str_contains($agente, 'Mac OS') => 'macOS',
            str_contains($agente, 'Android') => 'Android',
            str_contains($agente, 'CrOS') => 'ChromeOS',
            str_contains($agente, 'Linux') => 'Linux',
            default => 'Dispositivo desconocido',
        };
    }

    private static function navegador(string $agente): string
    {
        return match (true) {
            str_contains($agente, 'Edg/') => 'Edge',
            str_contains($agente, 'OPR/') => 'Opera',
            str_contains($agente, 'Firefox/') => 'Firefox',
            str_contains($agente, 'Chrome/') => 'Chrome',
            str_contains($agente, 'Safari/') => 'Safari',
            default => 'Navegador',
        };
    }
}
