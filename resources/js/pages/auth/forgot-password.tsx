import { Form, Head } from '@inertiajs/react';
import { AvisoEstado } from '@/components/aviso-estado';
import InputError from '@/components/input-error';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { login } from '@/routes';
import { email } from '@/routes/password';

export default function ForgotPassword({ status }: { status?: string }) {
    return (
        <>
            <Head title="Recuperar contraseña" />

            <AvisoEstado mensaje={status} className="mb-6" />

            <Form {...email.form()} className="flex flex-col gap-5">
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-2">
                            <Label htmlFor="email">Correo electrónico</Label>
                            <Input
                                id="email"
                                type="email"
                                name="email"
                                required
                                autoComplete="username"
                                inputMode="email"
                                autoFocus
                                placeholder="nombre@colegio.edu.mx"
                                aria-invalid={errors.email ? true : undefined}
                                aria-describedby={
                                    errors.email ? 'email-error' : undefined
                                }
                                className="h-11 sm:h-10"
                            />
                            <InputError
                                id="email-error"
                                message={errors.email}
                            />
                        </div>

                        <Button
                            size="lg"
                            className="h-11 w-full text-[15px]"
                            disabled={processing}
                            data-test="email-password-reset-link-button"
                        >
                            {processing && <Spinner />}
                            Enviar enlace de recuperación
                        </Button>
                    </>
                )}
            </Form>

            <p className="mt-8 text-sm text-muted-foreground">
                ¿La recordaste?{' '}
                <TextLink href={login()}>Volver a iniciar sesión</TextLink>
            </p>
        </>
    );
}

ForgotPassword.layout = {
    title: 'Recupera tu contraseña',
    description:
        'Escribe tu correo y te enviaremos un enlace para crear una nueva.',
};
