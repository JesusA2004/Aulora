import { router, useForm } from '@inertiajs/react';
import {
    Check,
    Copy,
    LoaderCircle,
    Lock,
    Plus,
    Trash2,
    Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import { Fragment, useEffect, useMemo, useState } from 'react';
import RolController from '@/actions/App/Http/Controllers/Administracion/RolController';
import UsuarioController from '@/actions/App/Http/Controllers/Administracion/UsuarioController';
import { avisarError } from '@/components/administracion/errores';
import { Campo, claseControl } from '@/components/sistema/campo';
import { Confirmar } from '@/components/sistema/confirmar';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Selector } from '@/components/sistema/selector';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { transicion } from '@/lib/movimiento';
import { cn } from '@/lib/utils';

type Rol = {
    id: number;
    nombre: string;
    base: boolean;
    bloqueado: boolean;
    permisos: string[];
    usuarios: number;
};
type Permiso = { clave: string; grupo: string; etiqueta: string };

export default function Roles({
    roles,
    catalogo,
}: {
    roles: Rol[];
    catalogo: Permiso[];
}) {
    const [seleccionado, setSeleccionado] = useState<number>(roles[0]?.id ?? 0);
    const [vista, setVista] = useState<'editar' | 'comparar'>('editar');
    const [creando, setCreando] = useState(false);
    const [eliminar, setEliminar] = useState(false);
    const rol = roles.find((r) => r.id === seleccionado) ?? roles[0];

    const grupos = useMemo(() => {
        const mapa = new Map<string, Permiso[]>();
        catalogo.forEach((p) =>
            mapa.set(p.grupo, [...(mapa.get(p.grupo) ?? []), p]),
        );

        return [...mapa.entries()];
    }, [catalogo]);

    return (
        <>
            <EncabezadoPagina
                titulo="Roles y permisos"
                descripcion="Cada rol reúne lo que una persona puede ver y hacer. Los cambios aplican de inmediato a todos los usuarios con ese rol."
                migas={[
                    { titulo: 'Administración' },
                    { titulo: 'Usuarios', href: UsuarioController.index.url() },
                    { titulo: 'Roles' },
                ]}
                acciones={
                    <Button onClick={() => setCreando(true)}>
                        <Plus aria-hidden="true" /> Nuevo rol
                    </Button>
                }
                debajo={
                    <div
                        role="tablist"
                        className="inline-flex items-center gap-0.5 rounded-lg bg-muted/70 p-0.5"
                    >
                        {(['editar', 'comparar'] as const).map((v) => (
                            <button
                                key={v}
                                role="tab"
                                aria-selected={vista === v}
                                onClick={() => setVista(v)}
                                className={cn(
                                    'h-7 rounded-md px-3 text-[13px] font-medium transition-colors',
                                    vista === v
                                        ? 'bg-surface text-foreground shadow-sm'
                                        : 'text-muted-foreground hover:text-foreground',
                                )}
                            >
                                {v === 'editar'
                                    ? 'Editar por rol'
                                    : 'Comparar roles'}
                            </button>
                        ))}
                    </div>
                }
            />

            {vista === 'editar' && rol ? (
                <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
                    <nav
                        aria-label="Roles"
                        className="lg:sticky lg:top-6 lg:self-start"
                    >
                        <ul className="scroll-fino flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
                            {roles.map((r) => {
                                const activo = r.id === rol.id;

                                return (
                                    <li
                                        key={r.id}
                                        className="relative shrink-0"
                                    >
                                        {activo && (
                                            <motion.span
                                                layoutId="rol-activo"
                                                transition={transicion.resorte}
                                                className="absolute inset-0 rounded-lg bg-surface shadow-sm"
                                                aria-hidden="true"
                                            >
                                                <span className="absolute top-2.5 bottom-2.5 left-0 w-[3px] rounded-full bg-brass" />
                                            </motion.span>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setSeleccionado(r.id)
                                            }
                                            aria-current={
                                                activo ? 'true' : undefined
                                            }
                                            className={cn(
                                                'relative flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-left',
                                                !activo && 'hover:bg-accent',
                                            )}
                                        >
                                            <span className="min-w-0 flex-1">
                                                <span
                                                    className={cn(
                                                        'flex items-center gap-1.5 text-sm whitespace-nowrap',
                                                        activo &&
                                                            'font-semibold',
                                                    )}
                                                >
                                                    {r.nombre}
                                                    {r.base && (
                                                        <Lock
                                                            className="size-3 text-muted-foreground"
                                                            aria-label="Rol base"
                                                        />
                                                    )}
                                                </span>
                                                <span className="block text-xs text-muted-foreground">
                                                    {r.permisos.length} permisos
                                                    · {r.usuarios}{' '}
                                                    {r.usuarios === 1
                                                        ? 'usuario'
                                                        : 'usuarios'}
                                                </span>
                                            </span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    </nav>

                    <EditorRol
                        key={rol.id}
                        rol={rol}
                        grupos={grupos}
                        alEliminar={() => setEliminar(true)}
                    />
                </div>
            ) : (
                <Comparacion roles={roles} grupos={grupos} />
            )}

            <NuevoRol abierto={creando} alCambiar={setCreando} roles={roles} />

            <Confirmar
                abierto={eliminar}
                alCambiar={setEliminar}
                titulo={`¿Eliminar el rol «${rol?.nombre}»?`}
                descripcion="El rol y su combinación de permisos se borran. Esta acción no se puede deshacer."
                accion="Eliminar rol"
                peligro
                alConfirmar={() =>
                    rol &&
                    router.delete(RolController.destroy.url(rol.id), {
                        preserveScroll: true,
                        onSuccess: () => {
                            setEliminar(false);
                            setSeleccionado(roles[0]?.id ?? 0);
                        },
                        onError: (e) => {
                            setEliminar(false);
                            avisarError(e);
                        },
                    })
                }
            />
        </>
    );
}

function EditorRol({
    rol,
    grupos,
    alEliminar,
}: {
    rol: Rol;
    grupos: [string, Permiso[]][];
    alEliminar: () => void;
}) {
    const form = useForm({ nombre: rol.nombre, permisos: rol.permisos });

    useEffect(() => {
        form.setDefaults({ nombre: rol.nombre, permisos: rol.permisos });
        form.reset();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rol.permisos.join(','), rol.nombre]);

    const marcado = (clave: string) => form.data.permisos.includes(clave);
    const alternar = (clave: string) =>
        form.setData(
            'permisos',
            marcado(clave)
                ? form.data.permisos.filter((p) => p !== clave)
                : [...form.data.permisos, clave],
        );
    const alternarGrupo = (lista: Permiso[], todos: boolean) => {
        const claves = lista.map((p) => p.clave);
        form.setData(
            'permisos',
            todos
                ? form.data.permisos.filter((p) => !claves.includes(p))
                : [...new Set([...form.data.permisos, ...claves])],
        );
    };

    const guardar = () =>
        form.submit(RolController.update(rol.id), {
            preserveScroll: true,
            onError: avisarError,
        });

    return (
        <section
            className="min-w-0 rounded-xl border border-border bg-surface shadow-xs"
            aria-label={`Permisos de ${rol.nombre}`}
        >
            <header className="flex flex-wrap items-end gap-3 border-b border-border px-5 py-4">
                <Campo
                    etiqueta="Nombre del rol"
                    error={form.errors.nombre}
                    className="min-w-0 flex-1 sm:max-w-xs"
                >
                    {(p) => (
                        <input
                            {...p}
                            className={claseControl}
                            value={form.data.nombre}
                            onChange={(e) =>
                                form.setData('nombre', e.target.value)
                            }
                            disabled={rol.base}
                            title={
                                rol.base
                                    ? 'Los roles base no se renombran'
                                    : undefined
                            }
                        />
                    )}
                </Campo>
                <div className="flex items-center gap-2 pb-px">
                    {!rol.base && (
                        <Button
                            variant="ghost"
                            className="text-danger hover:bg-danger-soft hover:text-danger"
                            onClick={alEliminar}
                            disabled={rol.usuarios > 0}
                            title={
                                rol.usuarios > 0
                                    ? 'Cambia el rol de sus usuarios antes de eliminarlo'
                                    : undefined
                            }
                        >
                            <Trash2 aria-hidden="true" /> Eliminar
                        </Button>
                    )}
                    {!rol.bloqueado && (
                        <Button
                            onClick={guardar}
                            disabled={form.processing || !form.isDirty}
                        >
                            {form.processing && (
                                <LoaderCircle
                                    className="animate-spin"
                                    aria-hidden="true"
                                />
                            )}
                            Guardar permisos
                        </Button>
                    )}
                </div>
            </header>

            {rol.bloqueado && (
                <p className="flex items-start gap-2 border-b border-border bg-secondary/40 px-5 py-3 text-sm text-secondary-foreground">
                    <Lock
                        className="mt-0.5 size-4 shrink-0"
                        aria-hidden="true"
                    />
                    Dirección tiene siempre todos los permisos para que la
                    institución nunca quede sin quien la administre.
                </p>
            )}

            <div className="divide-y divide-border">
                {grupos.map(([grupo, lista]) => {
                    const cuantos = lista.filter((p) =>
                        marcado(p.clave),
                    ).length;
                    const todos = cuantos === lista.length;

                    return (
                        <fieldset
                            key={grupo}
                            className="px-5 py-4"
                            disabled={rol.bloqueado}
                        >
                            <div className="mb-2 flex items-center justify-between gap-3">
                                <legend className="font-display text-sm font-bold">
                                    {grupo}
                                    <span className="cifras ml-2 text-xs font-normal text-muted-foreground">
                                        {cuantos} de {lista.length}
                                    </span>
                                </legend>
                                {!rol.bloqueado && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            alternarGrupo(lista, todos)
                                        }
                                        className="text-xs font-medium text-primary hover:underline"
                                    >
                                        {todos
                                            ? 'Quitar todos'
                                            : 'Marcar todos'}
                                    </button>
                                )}
                            </div>
                            <ul className="grid gap-1 sm:grid-cols-2">
                                {lista.map((p) => {
                                    const activo = marcado(p.clave);

                                    return (
                                        <li key={p.clave}>
                                            <label
                                                className={cn(
                                                    'flex min-h-10 cursor-pointer items-start gap-2.5 rounded-md px-2 py-2 text-sm transition-colors',
                                                    !rol.bloqueado &&
                                                        'hover:bg-accent',
                                                    rol.bloqueado &&
                                                        'cursor-default',
                                                )}
                                            >
                                                <input
                                                    type="checkbox"
                                                    className="peer sr-only"
                                                    checked={activo}
                                                    onChange={() =>
                                                        alternar(p.clave)
                                                    }
                                                />
                                                <span
                                                    aria-hidden="true"
                                                    className={cn(
                                                        'mt-0.5 grid size-4 shrink-0 place-items-center rounded-[4px] border transition-colors peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/30',
                                                        activo
                                                            ? 'border-primary bg-primary text-primary-foreground'
                                                            : 'border-border-strong bg-surface',
                                                    )}
                                                >
                                                    {activo && (
                                                        <Check
                                                            className="size-3"
                                                            strokeWidth={3}
                                                        />
                                                    )}
                                                </span>
                                                <span
                                                    className={cn(
                                                        !activo &&
                                                            'text-muted-foreground',
                                                    )}
                                                >
                                                    {p.etiqueta}
                                                </span>
                                            </label>
                                        </li>
                                    );
                                })}
                            </ul>
                        </fieldset>
                    );
                })}
            </div>
            {form.errors.permisos && (
                <p className="px-5 pb-4 text-xs font-medium text-danger">
                    {form.errors.permisos}
                </p>
            )}
        </section>
    );
}

function Comparacion({
    roles,
    grupos,
}: {
    roles: Rol[];
    grupos: [string, Permiso[]][];
}) {
    return (
        <div className="scroll-fino overflow-auto rounded-xl border border-border bg-surface shadow-xs">
            <table className="w-full border-separate border-spacing-0 text-left text-sm">
                <thead className="sticky top-0 z-10 bg-surface">
                    <tr>
                        <th
                            scope="col"
                            className="sticky left-0 z-10 min-w-64 border-b border-border bg-surface px-4 py-3 text-xs font-medium text-muted-foreground"
                        >
                            Permiso
                        </th>
                        {roles.map((r) => (
                            <th
                                key={r.id}
                                scope="col"
                                className="border-b border-border px-3 py-3 text-center text-xs font-semibold whitespace-nowrap"
                            >
                                {r.nombre}
                                <span className="mt-0.5 flex items-center justify-center gap-1 font-normal text-muted-foreground">
                                    <Users
                                        className="size-3"
                                        aria-hidden="true"
                                    />{' '}
                                    {r.usuarios}
                                </span>
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {grupos.map(([grupo, lista]) => (
                        <Fragment key={grupo}>
                            <tr>
                                <th
                                    colSpan={roles.length + 1}
                                    scope="colgroup"
                                    className="sticky left-0 border-b border-border bg-background px-4 py-2 font-display text-[13px] font-bold"
                                >
                                    {grupo}
                                </th>
                            </tr>
                            {lista.map((p) => (
                                <tr
                                    key={p.clave}
                                    className="hover:bg-accent/50"
                                >
                                    <th
                                        scope="row"
                                        className="sticky left-0 border-b border-border bg-surface px-4 py-2 font-normal"
                                    >
                                        {p.etiqueta}
                                    </th>
                                    {roles.map((r) => {
                                        const tiene = r.permisos.includes(
                                            p.clave,
                                        );

                                        return (
                                            <td
                                                key={r.id}
                                                className="border-b border-border px-3 py-2 text-center"
                                            >
                                                {tiene ? (
                                                    <Check
                                                        className="mx-auto size-4 text-success"
                                                        aria-label="Sí"
                                                    />
                                                ) : (
                                                    <span
                                                        className="text-border-strong"
                                                        aria-label="No"
                                                    >
                                                        —
                                                    </span>
                                                )}
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </Fragment>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function NuevoRol({
    abierto,
    alCambiar,
    roles,
}: {
    abierto: boolean;
    alCambiar: (v: boolean) => void;
    roles: Rol[];
}) {
    const form = useForm<{ nombre: string; permisos: string[] }>({
        nombre: '',
        permisos: [],
    });
    const [base, setBase] = useState<number | null>(null);

    useEffect(() => {
        if (abierto) {
            form.reset();
            form.clearErrors();
            setBase(null);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [abierto]);

    const crear = (e?: React.FormEvent) => {
        e?.preventDefault();
        form.submit(RolController.store(), {
            preserveScroll: true,
            onSuccess: () => alCambiar(false),
        });
    };

    return (
        <Dialog open={abierto} onOpenChange={alCambiar}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Nuevo rol</DialogTitle>
                    <DialogDescription>
                        Ponle un nombre que describa el puesto. Después ajustas
                        sus permisos.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={crear} className="grid gap-4" noValidate>
                    <Campo
                        etiqueta="Nombre"
                        requerido
                        error={form.errors.nombre}
                    >
                        {(p) => (
                            <input
                                {...p}
                                className={claseControl}
                                value={form.data.nombre}
                                onChange={(e) =>
                                    form.setData('nombre', e.target.value)
                                }
                                placeholder="Coordinación académica"
                                autoFocus
                            />
                        )}
                    </Campo>
                    <Campo
                        etiqueta="Partir de los permisos de"
                        ayuda="Opcional. Copia los permisos de un rol existente."
                    >
                        {(p) => (
                            <Selector
                                id={p.id}
                                opciones={roles.map((r) => ({
                                    valor: r.id,
                                    etiqueta: r.nombre,
                                    detalle: `${r.permisos.length} permisos`,
                                }))}
                                valor={base}
                                alCambiar={(v) => {
                                    setBase(v === null ? null : Number(v));
                                    form.setData(
                                        'permisos',
                                        roles.find((r) => r.id === Number(v))
                                            ?.permisos ?? [],
                                    );
                                }}
                                marcador="Empezar sin permisos"
                            />
                        )}
                    </Campo>
                    <button
                        type="submit"
                        className="hidden"
                        aria-hidden="true"
                        tabIndex={-1}
                    />
                </form>
                <DialogFooter>
                    <Button variant="ghost" onClick={() => alCambiar(false)}>
                        Volver
                    </Button>
                    <Button onClick={() => crear()} disabled={form.processing}>
                        {form.processing ? (
                            <LoaderCircle
                                className="animate-spin"
                                aria-hidden="true"
                            />
                        ) : base ? (
                            <Copy aria-hidden="true" />
                        ) : (
                            <Plus aria-hidden="true" />
                        )}
                        Crear rol
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
