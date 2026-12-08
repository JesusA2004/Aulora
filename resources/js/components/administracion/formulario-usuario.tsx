import { useForm } from '@inertiajs/react';
import { LoaderCircle, Mail, KeyRound } from 'lucide-react';
import { useEffect } from 'react';
import UsuarioController from '@/actions/App/Http/Controllers/Administracion/UsuarioController';
import { Campo, claseControl } from '@/components/sistema/campo';
import { CampoTelefono } from '@/components/sistema/campo-numero';
import { PanelLateral } from '@/components/sistema/panel-lateral';
import { SelectorMultiple } from '@/components/sistema/selector';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type UsuarioFila = {
    id: number;
    name: string;
    apellidos: string | null;
    nombre: string;
    email: string;
    telefono: string | null;
    activo: boolean;
    roles: { id: number; nombre: string }[];
    dos_pasos: boolean;
    ultimo_acceso_en: string | null;
    creado_en: string | null;
    es_tu: boolean;
};

type Datos = {
    name: string;
    apellidos: string;
    email: string;
    telefono: string;
    roles: number[];
    acceso: 'enlace' | 'contrasena';
};

/** Alta (invitación) o edición de un usuario en un panel lateral. */
export function FormularioUsuario({
    abierto,
    alCambiar,
    usuario,
    roles,
}: {
    abierto: boolean;
    alCambiar: (v: boolean) => void;
    usuario: UsuarioFila | null;
    roles: { id: number; nombre: string }[];
}) {
    const creando = usuario === null;
    const form = useForm<Datos>({
        name: '',
        apellidos: '',
        email: '',
        telefono: '',
        roles: [],
        acceso: 'enlace',
    });

    useEffect(() => {
        if (!abierto) {
            return;
        }

        form.clearErrors();
        form.setData({
            name: usuario?.name ?? '',
            apellidos: usuario?.apellidos ?? '',
            email: usuario?.email ?? '',
            telefono: usuario?.telefono ?? '',
            roles: usuario?.roles.map((r) => r.id) ?? [],
            acceso: 'enlace',
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [abierto, usuario?.id]);

    const guardar = (e?: React.FormEvent) => {
        e?.preventDefault();
        const opciones = {
            preserveScroll: true,
            onSuccess: () => alCambiar(false),
        };

        if (creando) {
            form.transform((d) => d);
            form.submit(UsuarioController.store(), opciones);
        } else {
            form.transform(({ acceso: _acceso, ...resto }) => resto);
            form.submit(UsuarioController.update(usuario.id), opciones);
        }
    };

    const errores = form.errors as Record<string, string | undefined>;
    const errorRoles =
        errores.roles ??
        Object.entries(errores).find(([k]) => k.startsWith('roles.'))?.[1];

    return (
        <PanelLateral
            abierto={abierto}
            alCambiar={alCambiar}
            titulo={creando ? 'Invitar usuario' : `Editar a ${usuario.nombre}`}
            subtitulo={
                creando
                    ? 'La persona recibirá acceso con el rol que le asignes.'
                    : usuario.email
            }
            pie={
                <>
                    <Button
                        variant="ghost"
                        onClick={() => alCambiar(false)}
                        disabled={form.processing}
                    >
                        Cancelar
                    </Button>
                    <Button
                        onClick={() => guardar()}
                        disabled={form.processing}
                    >
                        {form.processing && (
                            <LoaderCircle
                                className="animate-spin"
                                aria-hidden="true"
                            />
                        )}
                        {creando ? 'Invitar usuario' : 'Guardar cambios'}
                    </Button>
                </>
            }
        >
            <form
                onSubmit={guardar}
                className="grid gap-4 sm:grid-cols-2"
                noValidate
            >
                {errores.limite && (
                    <p
                        role="alert"
                        className="rounded-lg bg-warning-soft px-3 py-2.5 text-sm text-warning sm:col-span-2"
                    >
                        {errores.limite}
                    </p>
                )}
                <Campo etiqueta="Nombre" requerido error={form.errors.name}>
                    {(p) => (
                        <input
                            {...p}
                            className={claseControl}
                            value={form.data.name}
                            onChange={(e) =>
                                form.setData('name', e.target.value)
                            }
                            autoFocus
                        />
                    )}
                </Campo>
                <Campo etiqueta="Apellidos" error={form.errors.apellidos}>
                    {(p) => (
                        <input
                            {...p}
                            className={claseControl}
                            value={form.data.apellidos}
                            onChange={(e) =>
                                form.setData('apellidos', e.target.value)
                            }
                        />
                    )}
                </Campo>
                <Campo
                    etiqueta="Correo electrónico"
                    requerido
                    error={form.errors.email}
                    className="sm:col-span-2"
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
                            placeholder="nombre@colegio.mx"
                        />
                    )}
                </Campo>
                <Campo etiqueta="Teléfono" error={form.errors.telefono}>
                    {(p) => (
                        <CampoTelefono
                            id={p.id}
                            aria-describedby={p['aria-describedby']}
                            invalido={p['aria-invalid']}
                            valor={form.data.telefono}
                            alCambiar={(v) => form.setData('telefono', v)}
                        />
                    )}
                </Campo>
                <Campo
                    etiqueta="Roles"
                    requerido
                    error={errorRoles}
                    ayuda="Los permisos se suman si tiene varios roles."
                >
                    {(p) => (
                        <SelectorMultiple
                            id={p.id}
                            aria-label="Roles"
                            opciones={roles.map((r) => ({
                                valor: r.id,
                                etiqueta: r.nombre,
                            }))}
                            valores={form.data.roles}
                            alCambiar={(v) =>
                                form.setData('roles', v.map(Number))
                            }
                            marcador="Elige uno o más roles"
                        />
                    )}
                </Campo>

                {creando && (
                    <fieldset className="grid gap-2 sm:col-span-2">
                        <legend className="mb-1.5 text-[13px] font-medium">
                            ¿Cómo recibirá su acceso?
                        </legend>
                        <OpcionAcceso
                            activa={form.data.acceso === 'enlace'}
                            alElegir={() => form.setData('acceso', 'enlace')}
                            icono={Mail}
                            titulo="Enviar enlace por correo"
                            detalle="Recibe un correo para definir su propia contraseña. Recomendado."
                        />
                        <OpcionAcceso
                            activa={form.data.acceso === 'contrasena'}
                            alElegir={() =>
                                form.setData('acceso', 'contrasena')
                            }
                            icono={KeyRound}
                            titulo="Generar contraseña temporal"
                            detalle="Te la mostramos una sola vez para que se la entregues en persona."
                        />
                    </fieldset>
                )}
                <button
                    type="submit"
                    className="hidden"
                    aria-hidden="true"
                    tabIndex={-1}
                />
            </form>
        </PanelLateral>
    );
}

export function OpcionAcceso({
    activa,
    alElegir,
    icono: Icono,
    titulo,
    detalle,
}: {
    activa: boolean;
    alElegir: () => void;
    icono: typeof Mail;
    titulo: string;
    detalle: string;
}) {
    return (
        <button
            type="button"
            role="radio"
            aria-checked={activa}
            onClick={alElegir}
            className={cn(
                'flex items-start gap-3 rounded-lg border p-3 text-left transition-colors',
                activa
                    ? 'border-primary bg-secondary/45'
                    : 'border-border hover:border-border-strong',
            )}
        >
            <span
                className={cn(
                    'mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border',
                    activa ? 'border-primary' : 'border-border-strong',
                )}
            >
                {activa && <span className="size-2 rounded-full bg-primary" />}
            </span>
            <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-sm font-semibold">
                    <Icono
                        className="size-3.5 text-muted-foreground"
                        aria-hidden="true"
                    />
                    {titulo}
                </span>
                <span className="block text-xs text-muted-foreground">
                    {detalle}
                </span>
            </span>
        </button>
    );
}
