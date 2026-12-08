import { Head, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import { SeccionCuenta } from '@/components/cuenta/seccion';
import { Campo, claseControl } from '@/components/sistema/campo';
import { CampoTelefono } from '@/components/sistema/campo-numero';
import { Button } from '@/components/ui/button';

type Props = {
    perfil: {
        name: string;
        apellidos: string | null;
        email: string;
        telefono: string | null;
    };
    nombre_institucion: string | null;
    roles: string[];
};

export default function Perfil({
    perfil,
    nombre_institucion: institucion,
    roles,
}: Props) {
    const form = useForm({
        name: perfil.name,
        apellidos: perfil.apellidos ?? '',
        telefono: perfil.telefono ?? '',
        email: perfil.email,
    });

    const guardar = (e: React.FormEvent) => {
        e.preventDefault();
        form.submit(ProfileController.update(), { preserveScroll: true });
    };

    return (
        <>
            <Head title="Mi perfil" />

            <div className="space-y-6">
                <SeccionCuenta
                    titulo="Datos personales"
                    descripcion="Así te verán tus compañeros en la bitácora y en los documentos que registres."
                >
                    <form
                        onSubmit={guardar}
                        className="grid gap-4 sm:grid-cols-2"
                        noValidate
                    >
                        <Campo
                            etiqueta="Nombre"
                            requerido
                            error={form.errors.name}
                        >
                            {(p) => (
                                <input
                                    {...p}
                                    className={claseControl}
                                    value={form.data.name}
                                    onChange={(e) =>
                                        form.setData('name', e.target.value)
                                    }
                                    autoComplete="given-name"
                                    required
                                />
                            )}
                        </Campo>
                        <Campo
                            etiqueta="Apellidos"
                            error={form.errors.apellidos}
                        >
                            {(p) => (
                                <input
                                    {...p}
                                    className={claseControl}
                                    value={form.data.apellidos}
                                    onChange={(e) =>
                                        form.setData(
                                            'apellidos',
                                            e.target.value,
                                        )
                                    }
                                    autoComplete="family-name"
                                />
                            )}
                        </Campo>
                        <Campo
                            etiqueta="Correo electrónico"
                            requerido
                            error={form.errors.email}
                            ayuda="Con este correo inicias sesión y recibes enlaces para recuperar tu acceso."
                        >
                            {(p) => (
                                <input
                                    {...p}
                                    type="email"
                                    className={claseControl}
                                    value={form.data.email}
                                    onChange={(e) =>
                                        form.setData('email', e.target.value)
                                    }
                                    autoComplete="username"
                                    required
                                />
                            )}
                        </Campo>
                        <Campo
                            etiqueta="Teléfono"
                            error={form.errors.telefono}
                            ayuda="10 dígitos. Opcional."
                        >
                            {(p) => (
                                <CampoTelefono
                                    id={p.id}
                                    aria-describedby={p['aria-describedby']}
                                    invalido={p['aria-invalid']}
                                    valor={form.data.telefono}
                                    alCambiar={(v) =>
                                        form.setData('telefono', v)
                                    }
                                />
                            )}
                        </Campo>

                        <div className="flex items-center gap-3 sm:col-span-2">
                            <Button
                                type="submit"
                                disabled={form.processing || !form.isDirty}
                                data-test="update-profile-button"
                            >
                                {form.processing && (
                                    <LoaderCircle
                                        className="animate-spin"
                                        aria-hidden="true"
                                    />
                                )}
                                Guardar perfil
                            </Button>
                            {form.recentlySuccessful && (
                                <span className="animate-aparecer text-sm text-success">
                                    Guardado
                                </span>
                            )}
                        </div>
                    </form>
                </SeccionCuenta>

                {institucion && (
                    <SeccionCuenta
                        titulo="Tu acceso"
                        descripcion="Lo administra la dirección de tu institución desde Usuarios y roles."
                    >
                        <dl className="grid gap-4 sm:grid-cols-2">
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    Institución
                                </dt>
                                <dd className="mt-0.5 text-sm font-medium">
                                    {institucion}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs text-muted-foreground">
                                    {roles.length === 1 ? 'Rol' : 'Roles'}
                                </dt>
                                <dd className="mt-1 flex flex-wrap gap-1">
                                    {roles.length === 0 ? (
                                        <span className="text-sm text-muted-foreground">
                                            Sin rol asignado
                                        </span>
                                    ) : (
                                        roles.map((r) => (
                                            <span
                                                key={r}
                                                className="inline-flex h-6 items-center rounded-md bg-secondary px-2 text-xs font-medium text-secondary-foreground"
                                            >
                                                {r}
                                            </span>
                                        ))
                                    )}
                                </dd>
                            </div>
                        </dl>
                    </SeccionCuenta>
                )}
            </div>
        </>
    );
}
