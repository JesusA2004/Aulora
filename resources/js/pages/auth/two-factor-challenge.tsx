import { Form, Head } from '@inertiajs/react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { login } from '@/routes';
import { store } from '@/routes/two-factor/login';

type Modo = 'codigo' | 'recuperacion';

export default function TwoFactorChallenge() {
    const [modo, setModo] = useState<Modo>('codigo');
    const esCodigo = modo === 'codigo';

    return (
        <>
            <Head title="Verificación en dos pasos" />

            <p className="mb-6 text-[15px] text-muted-foreground">
                {esCodigo
                    ? 'Abre tu app de autenticación (Google Authenticator, Microsoft Authenticator u otra) y escribe el código de 6 dígitos de Aulora.'
                    : 'Escribe uno de los códigos de recuperación que guardaste al activar la verificación en dos pasos. Cada código se usa una sola vez.'}
            </p>

            <Form
                {...store.form()}
                key={modo}
                resetOnError
                className="flex flex-col gap-5"
            >
                {({ processing, errors }) => (
                    <>
                        <AnimatePresence mode="wait" initial={false}>
                            <motion.div
                                key={modo}
                                initial={{ opacity: 0, y: 4 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.16 }}
                                className="grid gap-2"
                            >
                                {esCodigo ? (
                                    <>
                                        <Label htmlFor="code">
                                            Código de verificación
                                        </Label>
                                        <Input
                                            id="code"
                                            name="code"
                                            inputMode="numeric"
                                            pattern="[0-9]*"
                                            autoComplete="one-time-code"
                                            maxLength={6}
                                            autoFocus
                                            required
                                            placeholder="000000"
                                            aria-invalid={
                                                errors.code ? true : undefined
                                            }
                                            className="h-12 text-center font-display text-2xl font-bold tracking-[0.5em] tabular-nums placeholder:tracking-[0.5em] placeholder:text-muted-foreground/40"
                                        />
                                        <InputError message={errors.code} />
                                    </>
                                ) : (
                                    <>
                                        <Label htmlFor="recovery_code">
                                            Código de recuperación
                                        </Label>
                                        <Input
                                            id="recovery_code"
                                            name="recovery_code"
                                            autoComplete="one-time-code"
                                            autoCapitalize="off"
                                            spellCheck={false}
                                            autoFocus
                                            required
                                            placeholder="xxxxxxxxxx-xxxxxxxxxx"
                                            aria-invalid={
                                                errors.recovery_code
                                                    ? true
                                                    : undefined
                                            }
                                            className="h-11 font-mono sm:h-10"
                                        />
                                        <InputError
                                            message={errors.recovery_code}
                                        />
                                    </>
                                )}
                            </motion.div>
                        </AnimatePresence>

                        <Button
                            type="submit"
                            size="lg"
                            className="h-11 w-full text-[15px]"
                            disabled={processing}
                        >
                            {processing && <Spinner />}
                            Verificar y entrar
                        </Button>
                    </>
                )}
            </Form>

            <div className="mt-8 flex flex-col gap-3 border-t border-border pt-6 text-sm text-muted-foreground">
                <button
                    type="button"
                    onClick={() =>
                        setModo(esCodigo ? 'recuperacion' : 'codigo')
                    }
                    className="self-start font-medium text-foreground underline decoration-border-strong underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                    {esCodigo
                        ? 'No tengo acceso a mi app: usar un código de recuperación'
                        : 'Usar el código de mi app de autenticación'}
                </button>
                <p>
                    ¿Otra cuenta?{' '}
                    <TextLink href={login()}>Volver a iniciar sesión</TextLink>
                </p>
            </div>
        </>
    );
}

TwoFactorChallenge.layout = {
    title: 'Verificación en dos pasos',
    description: 'Confirma que eres tú para entrar a Aulora.',
};
