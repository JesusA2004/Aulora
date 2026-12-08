import { router, useForm } from '@inertiajs/react';
import {
    Check,
    Copy,
    KeyRound,
    LoaderCircle,
    RefreshCw,
    ShieldCheck,
    ShieldOff,
    Smartphone,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { SeccionCuenta } from '@/components/cuenta/seccion';
import { Confirmar } from '@/components/sistema/confirmar';
import { Estado } from '@/components/sistema/estado';
import { Button } from '@/components/ui/button';
import { useClipboard } from '@/hooks/use-clipboard';
import { transicion } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import {
    confirm,
    disable,
    enable,
    qrCode,
    recoveryCodes,
    regenerateRecoveryCodes,
    secretKey,
} from '@/routes/two-factor';

async function pedirJson<T>(url: string): Promise<T> {
    const respuesta = await fetch(url, {
        headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'same-origin',
    });

    if (!respuesta.ok) {
        throw new Error(String(respuesta.status));
    }

    return (await respuesta.json()) as T;
}

/**
 * Verificación en dos pasos con Fortify: activar → escanear QR → confirmar
 * con un código → guardar códigos de recuperación. También permite
 * regenerar los códigos o desactivarla.
 */
export function DosPasos({
    activa,
    pendiente,
}: {
    activa: boolean;
    pendiente: boolean;
}) {
    const [configurando, setConfigurando] = useState(pendiente && !activa);
    const [activando, setActivando] = useState(false);
    const [confirmarDesactivar, setConfirmarDesactivar] = useState(false);
    const [desactivando, setDesactivando] = useState(false);
    const [codigosVisibles, setCodigosVisibles] = useState(false);

    const activar = () => {
        router.post(
            enable.url(),
            {},
            {
                preserveScroll: true,
                onStart: () => setActivando(true),
                onFinish: () => setActivando(false),
                onSuccess: () => setConfigurando(true),
            },
        );
    };

    const desactivar = () => {
        router.delete(disable.url(), {
            preserveScroll: true,
            onStart: () => setDesactivando(true),
            onFinish: () => setDesactivando(false),
            onSuccess: () => {
                setConfirmarDesactivar(false);
                setConfigurando(false);
                setCodigosVisibles(false);
            },
        });
    };

    return (
        <SeccionCuenta
            titulo="Verificación en dos pasos"
            descripcion="Además de tu contraseña, al entrar te pediremos un código de 6 dígitos de una app autenticadora (Google Authenticator, Microsoft Authenticator, 1Password…)."
            acciones={
                activa ? (
                    <Estado tono="exito">Activa</Estado>
                ) : (
                    <Estado tono="neutro">Desactivada</Estado>
                )
            }
        >
            {activa ? (
                <div className="space-y-5">
                    <p className="flex items-start gap-2.5 text-sm">
                        <ShieldCheck
                            className="mt-0.5 size-4 shrink-0 text-success"
                            aria-hidden="true"
                        />
                        Tu cuenta pide un código cada vez que inicias sesión en
                        un dispositivo nuevo.
                    </p>
                    <CodigosRecuperacion
                        visibles={codigosVisibles}
                        alCambiarVisibles={setCodigosVisibles}
                    />
                    <div className="border-t border-border pt-4">
                        <Button
                            variant="ghost"
                            className="text-danger hover:bg-danger-soft hover:text-danger"
                            onClick={() => setConfirmarDesactivar(true)}
                        >
                            <ShieldOff aria-hidden="true" />
                            Desactivar verificación en dos pasos
                        </Button>
                    </div>
                </div>
            ) : configurando ? (
                <Configuracion
                    alCancelar={() => {
                        router.delete(disable.url(), {
                            preserveScroll: true,
                            onSuccess: () => setConfigurando(false),
                        });
                    }}
                    alConfirmar={() => {
                        setConfigurando(false);
                        setCodigosVisibles(true);
                    }}
                />
            ) : (
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <p className="flex max-w-md items-start gap-2.5 text-sm text-muted-foreground">
                        <Smartphone
                            className="mt-0.5 size-4 shrink-0"
                            aria-hidden="true"
                        />
                        Recomendada para Dirección, Caja y Contabilidad: protege
                        datos de alumnos y pagos aunque alguien conozca tu
                        contraseña.
                    </p>
                    <Button onClick={activar} disabled={activando}>
                        {activando ? (
                            <LoaderCircle
                                className="animate-spin"
                                aria-hidden="true"
                            />
                        ) : (
                            <ShieldCheck aria-hidden="true" />
                        )}
                        Activar verificación
                    </Button>
                </div>
            )}

            <Confirmar
                abierto={confirmarDesactivar}
                alCambiar={setConfirmarDesactivar}
                titulo="¿Desactivar la verificación en dos pasos?"
                descripcion="Tu cuenta quedará protegida solo con la contraseña. Tus códigos de recuperación dejarán de servir."
                accion="Desactivar verificación"
                peligro
                procesando={desactivando}
                alConfirmar={desactivar}
            />
        </SeccionCuenta>
    );
}

function Configuracion({
    alCancelar,
    alConfirmar,
}: {
    alCancelar: () => void;
    alConfirmar: () => void;
}) {
    const [qr, setQr] = useState<string | null>(null);
    const [clave, setClave] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [copiado, copiar] = useClipboard();
    const form = useForm({ code: '' });

    useEffect(() => {
        Promise.all([
            pedirJson<{ svg: string }>(qrCode.url()),
            pedirJson<{ secretKey: string }>(secretKey.url()),
        ])
            .then(([q, s]) => {
                setQr(q.svg);
                setClave(s.secretKey);
            })
            .catch(() =>
                setError(
                    'No se pudo generar el código QR. Recarga la página e inténtalo de nuevo.',
                ),
            );
    }, []);

    const enviar = (e: React.FormEvent) => {
        e.preventDefault();
        form.submit(confirm(), {
            preserveScroll: true,
            errorBag: 'confirmTwoFactorAuthentication',
            onSuccess: () => alConfirmar(),
            onError: () => form.reset('code'),
        });
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={transicion.base}
            className="grid gap-6 md:grid-cols-[200px_1fr]"
        >
            <div className="grid aspect-square w-[200px] place-items-center rounded-lg border border-border bg-white p-3">
                {qr ? (
                    <div
                        className="size-full [&_svg]:size-full"
                        aria-label="Código QR para tu app autenticadora"
                        role="img"
                        dangerouslySetInnerHTML={{ __html: qr }}
                    />
                ) : error ? (
                    <p className="text-center text-xs text-danger">{error}</p>
                ) : (
                    <LoaderCircle
                        className="size-6 animate-spin text-muted-foreground"
                        aria-label="Generando código QR"
                    />
                )}
            </div>

            <div className="min-w-0 space-y-4">
                <ol className="space-y-2 text-sm">
                    <li>
                        <span className="font-semibold">1.</span> Abre tu app
                        autenticadora y escanea el código QR.
                    </li>
                    <li>
                        <span className="font-semibold">2.</span> Si no puedes
                        escanearlo, escribe esta clave en la app:
                        {clave && (
                            <span className="mt-1.5 flex items-center gap-2">
                                <code className="cifras min-w-0 truncate rounded-md bg-muted px-2 py-1 font-mono text-[13px] tracking-wider">
                                    {clave}
                                </code>
                                <button
                                    type="button"
                                    onClick={() => copiar(clave)}
                                    className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                                    aria-label="Copiar clave"
                                >
                                    {copiado === clave ? (
                                        <Check
                                            className="size-4 text-success"
                                            aria-hidden="true"
                                        />
                                    ) : (
                                        <Copy
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    )}
                                </button>
                            </span>
                        )}
                    </li>
                    <li>
                        <span className="font-semibold">3.</span> Escribe el
                        código de 6 dígitos que muestra la app.
                    </li>
                </ol>

                <form onSubmit={enviar} className="space-y-2" noValidate>
                    <label
                        htmlFor="codigo-2fa"
                        className="text-[13px] font-medium"
                    >
                        Código de verificación
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                        <input
                            id="codigo-2fa"
                            value={form.data.code}
                            onChange={(e) =>
                                form.setData(
                                    'code',
                                    e.target.value
                                        .replace(/\D/g, '')
                                        .slice(0, 6),
                                )
                            }
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            placeholder="000000"
                            aria-invalid={form.errors.code ? true : undefined}
                            aria-describedby={
                                form.errors.code
                                    ? 'codigo-2fa-error'
                                    : undefined
                            }
                            className={cn(
                                'cifras h-10 w-40 rounded-md border border-input bg-surface px-3 text-center font-mono text-lg tracking-[0.4em] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20',
                                form.errors.code && 'border-danger',
                            )}
                        />
                        <Button
                            type="submit"
                            disabled={
                                form.processing || form.data.code.length !== 6
                            }
                        >
                            {form.processing && (
                                <LoaderCircle
                                    className="animate-spin"
                                    aria-hidden="true"
                                />
                            )}
                            Confirmar y activar
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={alCancelar}
                            disabled={form.processing}
                        >
                            Cancelar
                        </Button>
                    </div>
                    {form.errors.code && (
                        <p
                            id="codigo-2fa-error"
                            className="animate-aparecer text-xs font-medium text-danger"
                        >
                            {form.errors.code ===
                            'The provided two factor authentication code was invalid.'
                                ? 'El código no es válido. Revisa que la hora de tu teléfono esté sincronizada y escribe el código actual.'
                                : form.errors.code}
                        </p>
                    )}
                </form>
            </div>
        </motion.div>
    );
}

function CodigosRecuperacion({
    visibles,
    alCambiarVisibles,
}: {
    visibles: boolean;
    alCambiarVisibles: (v: boolean) => void;
}) {
    const [codigos, setCodigos] = useState<string[]>([]);
    const [cargando, setCargando] = useState(false);
    const [copiado, copiar] = useClipboard();

    const cargar = useCallback(() => {
        setCargando(true);
        pedirJson<string[]>(recoveryCodes.url())
            .then(setCodigos)
            .finally(() => setCargando(false));
    }, []);

    useEffect(() => {
        if (visibles && codigos.length === 0) {
            cargar();
        }
    }, [visibles, codigos.length, cargar]);

    const regenerar = () => {
        router.post(
            regenerateRecoveryCodes.url(),
            {},
            { preserveScroll: true, onSuccess: () => cargar() },
        );
    };

    return (
        <div className="rounded-lg border border-border bg-background/60 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                    <KeyRound
                        className="mt-0.5 size-4 shrink-0 text-brass"
                        aria-hidden="true"
                    />
                    <div>
                        <p className="text-sm font-semibold">
                            Códigos de recuperación
                        </p>
                        <p className="text-xs text-muted-foreground">
                            Úsalos si pierdes tu teléfono. Cada código sirve una
                            sola vez; guárdalos en un lugar seguro.
                        </p>
                    </div>
                </div>
                <div className="flex gap-1">
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => alCambiarVisibles(!visibles)}
                    >
                        {visibles ? 'Ocultar' : 'Ver códigos'}
                    </Button>
                    {visibles && (
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={regenerar}
                            disabled={cargando}
                        >
                            <RefreshCw
                                className={cn(cargando && 'animate-spin')}
                                aria-hidden="true"
                            />
                            Generar nuevos
                        </Button>
                    )}
                </div>
            </div>
            <AnimatePresence initial={false}>
                {visibles && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={transicion.base}
                        className="overflow-hidden"
                    >
                        <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-md border border-dashed border-border-strong bg-surface p-3 font-mono text-[13px] sm:grid-cols-4">
                            {cargando && codigos.length === 0 ? (
                                <LoaderCircle
                                    className="size-4 animate-spin text-muted-foreground"
                                    aria-label="Cargando códigos"
                                />
                            ) : (
                                codigos.map((c) => (
                                    <span
                                        key={c}
                                        className="cifras tracking-wide"
                                    >
                                        {c}
                                    </span>
                                ))
                            )}
                        </div>
                        {codigos.length > 0 && (
                            <button
                                type="button"
                                onClick={() => copiar(codigos.join('\n'))}
                                className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                            >
                                {copiado ? (
                                    <Check
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                ) : (
                                    <Copy
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                )}
                                {copiado ? 'Copiados' : 'Copiar todos'}
                            </button>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
