import { Head, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import SecurityController from '@/actions/App/Http/Controllers/Settings/SecurityController';
import { DosPasos } from '@/components/cuenta/dos-pasos';
import { SeccionCuenta } from '@/components/cuenta/seccion';
import { SesionesActivas } from '@/components/cuenta/sesiones-activas';
import type { Sesion } from '@/components/cuenta/sesiones-activas';
import PasswordInput from '@/components/password-input';
import { Campo } from '@/components/sistema/campo';
import { Button } from '@/components/ui/button';

type Props = {
    passwordRules: string;
    canManageTwoFactor: boolean;
    twoFactorEnabled?: boolean;
    twoFactorPending?: boolean;
    sesiones: Sesion[];
};

export default function Seguridad({
    passwordRules,
    canManageTwoFactor,
    twoFactorEnabled = false,
    twoFactorPending = false,
    sesiones,
}: Props) {
    const form = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const guardar = (e: React.FormEvent) => {
        e.preventDefault();
        form.submit(SecurityController.update(), {
            preserveScroll: true,
            onSuccess: () => form.reset(),
            onError: () =>
                form.reset(
                    'password',
                    'password_confirmation',
                    'current_password',
                ),
        });
    };

    return (
        <>
            <Head title="Seguridad de la cuenta" />

            <div className="space-y-6">
                <SeccionCuenta
                    titulo="Contraseña"
                    descripcion="Usa una contraseña larga que no uses en otros sitios."
                >
                    <form
                        onSubmit={guardar}
                        className="grid max-w-md gap-4"
                        noValidate
                    >
                        <Campo
                            etiqueta="Contraseña actual"
                            error={form.errors.current_password}
                        >
                            {(p) => (
                                <PasswordInput
                                    {...p}
                                    autoComplete="current-password"
                                    value={form.data.current_password}
                                    onChange={(e) =>
                                        form.setData(
                                            'current_password',
                                            e.target.value,
                                        )
                                    }
                                />
                            )}
                        </Campo>
                        <Campo
                            etiqueta="Contraseña nueva"
                            error={form.errors.password}
                        >
                            {(p) => (
                                <PasswordInput
                                    {...p}
                                    autoComplete="new-password"
                                    passwordrules={passwordRules}
                                    value={form.data.password}
                                    onChange={(e) =>
                                        form.setData('password', e.target.value)
                                    }
                                />
                            )}
                        </Campo>
                        <Campo
                            etiqueta="Confirma la contraseña nueva"
                            error={form.errors.password_confirmation}
                        >
                            {(p) => (
                                <PasswordInput
                                    {...p}
                                    autoComplete="new-password"
                                    passwordrules={passwordRules}
                                    value={form.data.password_confirmation}
                                    onChange={(e) =>
                                        form.setData(
                                            'password_confirmation',
                                            e.target.value,
                                        )
                                    }
                                />
                            )}
                        </Campo>
                        <div className="flex items-center gap-3">
                            <Button
                                type="submit"
                                disabled={form.processing}
                                data-test="update-password-button"
                            >
                                {form.processing && (
                                    <LoaderCircle
                                        className="animate-spin"
                                        aria-hidden="true"
                                    />
                                )}
                                Cambiar contraseña
                            </Button>
                            {form.recentlySuccessful && (
                                <span className="animate-aparecer text-sm text-success">
                                    Contraseña actualizada
                                </span>
                            )}
                        </div>
                    </form>
                </SeccionCuenta>

                {canManageTwoFactor && (
                    <DosPasos
                        activa={twoFactorEnabled}
                        pendiente={twoFactorPending}
                    />
                )}

                <SesionesActivas sesiones={sesiones} />
            </div>
        </>
    );
}
