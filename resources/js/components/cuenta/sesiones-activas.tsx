import { useForm } from '@inertiajs/react';
import { LogOut, Monitor, Smartphone } from 'lucide-react';
import { useState } from 'react';
import SecurityController from '@/actions/App/Http/Controllers/Settings/SecurityController';
import PasswordInput from '@/components/password-input';
import { SeccionCuenta } from '@/components/cuenta/seccion';
import { Campo } from '@/components/sistema/campo';
import { Confirmar } from '@/components/sistema/confirmar';
import { Estado } from '@/components/sistema/estado';
import { Button } from '@/components/ui/button';
import { formatoRelativo } from '@/lib/formato';

export type Sesion = {
    id: string;
    dispositivo: string;
    navegador: string;
    ip: string | null;
    ultima_actividad: string;
    actual: boolean;
    movil: boolean;
};

/** Sesiones abiertas de la cuenta, con opción de cerrar las demás. */
export function SesionesActivas({ sesiones }: { sesiones: Sesion[] }) {
    const [abierto, setAbierto] = useState(false);
    const form = useForm({ password: '' });
    const otras = sesiones.filter((s) => !s.actual).length;

    const cerrar = () => {
        form.submit(SecurityController.cerrarOtrasSesiones(), {
            preserveScroll: true,
            onSuccess: () => {
                setAbierto(false);
                form.reset();
            },
        });
    };

    return (
        <SeccionCuenta
            titulo="Sesiones abiertas"
            descripcion="Si no reconoces alguno, ciérralo."
            acciones={
                otras > 0 ? (
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setAbierto(true)}
                    >
                        <LogOut aria-hidden="true" />
                        Cerrar las demás
                    </Button>
                ) : undefined
            }
        >
            {sesiones.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                    No hay información de sesiones disponible.
                </p>
            ) : (
                <ul className="-my-2 divide-y divide-border">
                    {sesiones.map((s) => {
                        const Icono = s.movil ? Smartphone : Monitor;

                        return (
                            <li
                                key={s.id}
                                className="flex items-center gap-3 py-3"
                            >
                                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                                    <Icono
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-medium">
                                        {s.navegador} en {s.dispositivo}
                                    </p>
                                    <p
                                        className="truncate text-xs text-muted-foreground"
                                        suppressHydrationWarning
                                    >
                                        {s.ip ?? 'IP desconocida'} ·{' '}
                                        {s.actual
                                            ? 'Activa ahora'
                                            : `Última actividad ${formatoRelativo(s.ultima_actividad)}`}
                                    </p>
                                </div>
                                {s.actual && (
                                    <Estado tono="exito">
                                        Este dispositivo
                                    </Estado>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}

            <Confirmar
                abierto={abierto}
                alCambiar={(v) => {
                    setAbierto(v);
                    form.clearErrors();
                }}
                titulo="Cerrar las demás sesiones"
                descripcion={`Se cerrará la sesión en ${otras} ${otras === 1 ? 'dispositivo' : 'dispositivos'}. Esta sesión seguirá abierta.`}
                accion="Cerrar sesiones"
                procesando={form.processing}
                alConfirmar={cerrar}
            >
                <Campo etiqueta="Tu contraseña" error={form.errors.password}>
                    {(p) => (
                        <PasswordInput
                            {...p}
                            autoComplete="current-password"
                            value={form.data.password}
                            onChange={(e) =>
                                form.setData('password', e.target.value)
                            }
                            onKeyDown={(e) => e.key === 'Enter' && cerrar()}
                        />
                    )}
                </Campo>
            </Confirmar>
        </SeccionCuenta>
    );
}
