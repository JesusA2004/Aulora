import { router, useForm } from '@inertiajs/react';
import { Archive, LoaderCircle, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import PlanController from '@/actions/App/Http/Controllers/Plataforma/PlanController';
import { avisarError } from '@/components/administracion/errores';
import { Campo, claseControl } from '@/components/sistema/campo';
import { CampoCantidad, CampoMoneda } from '@/components/sistema/campo-numero';
import { Confirmar } from '@/components/sistema/confirmar';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado } from '@/components/sistema/estado';
import { PanelLateral } from '@/components/sistema/panel-lateral';
import type { ColumnDef } from '@/components/sistema/tabla-datos';
import { TablaDatos } from '@/components/sistema/tabla-datos';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import { formatoMoneda, formatoNumero } from '@/lib/formato';
import { cn } from '@/lib/utils';
import type { ModuloCatalogo } from '@/types/auth';

type Plan = {
    id: number;
    clave: string;
    nombre: string;
    descripcion: string | null;
    precio_mensual: string | null;
    limite_alumnos: number | null;
    limite_usuarios: number | null;
    limite_planteles: number | null;
    modulos: string[];
    activo: boolean;
    orden: number;
    instituciones: number;
};

const limite = (v: number | null) =>
    v === null ? (
        <span className="text-muted-foreground">Sin límite</span>
    ) : (
        formatoNumero(v)
    );

export default function Planes({
    planes,
    catalogo,
}: {
    planes: Plan[];
    catalogo: ModuloCatalogo[];
}) {
    const [panel, setPanel] = useState<{ abierto: boolean; plan: Plan | null }>(
        { abierto: false, plan: null },
    );

    const columnas = useMemo<ColumnDef<Plan>[]>(
        () => [
            {
                id: 'nombre',
                header: 'Plan',
                accessorKey: 'orden',
                meta: { fija: true },
                cell: ({ row: { original: p } }) => (
                    <span className="block max-w-sm min-w-0">
                        <span className="block font-medium">
                            {p.nombre}{' '}
                            <span className="font-mono text-xs font-normal text-muted-foreground">
                                {p.clave}
                            </span>
                        </span>
                        {p.descripcion && (
                            <span className="block truncate text-xs text-muted-foreground">
                                {p.descripcion}
                            </span>
                        )}
                    </span>
                ),
            },
            {
                id: 'precio',
                header: 'Precio mensual',
                accessorFn: (p) => Number(p.precio_mensual ?? -1),
                meta: { numerica: true, etiqueta: 'Precio mensual' },
                cell: ({ row: { original: p } }) =>
                    p.precio_mensual === null ? (
                        <span className="text-muted-foreground">A cotizar</span>
                    ) : (
                        formatoMoneda(p.precio_mensual)
                    ),
            },
            {
                id: 'alumnos',
                header: 'Alumnos',
                accessorKey: 'limite_alumnos',
                meta: { numerica: true, etiqueta: 'Límite de alumnos' },
                cell: ({ row }) => limite(row.original.limite_alumnos),
            },
            {
                id: 'usuarios',
                header: 'Usuarios',
                accessorKey: 'limite_usuarios',
                meta: { numerica: true, etiqueta: 'Límite de usuarios' },
                cell: ({ row }) => limite(row.original.limite_usuarios),
            },
            {
                id: 'planteles',
                header: 'Planteles',
                accessorKey: 'limite_planteles',
                meta: { numerica: true, etiqueta: 'Límite de planteles' },
                cell: ({ row }) => limite(row.original.limite_planteles),
            },
            {
                id: 'modulos',
                header: 'Módulos',
                accessorFn: (p) => p.modulos.length,
                meta: { numerica: true, etiqueta: 'Módulos' },
                cell: ({ row: { original: p } }) =>
                    `${p.modulos.length} de ${catalogo.length}`,
            },
            {
                id: 'instituciones',
                header: 'Instituciones',
                accessorKey: 'instituciones',
                meta: { numerica: true, etiqueta: 'Instituciones' },
            },
            {
                id: 'activo',
                header: 'Estado',
                accessorFn: (p) => (p.activo ? 1 : 0),
                meta: { etiqueta: 'Estado' },
                cell: ({ row: { original: p } }) =>
                    p.activo ? (
                        <Estado tono="exito">Disponible</Estado>
                    ) : (
                        <Estado>Inactivo</Estado>
                    ),
            },
        ],
        [catalogo.length],
    );

    return (
        <>
            <EncabezadoPagina
                titulo="Planes y módulos"
                descripcion="Lo que incluye cada plan. Los cambios aplican a las instituciones que no tengan límites o módulos personalizados."
                acciones={
                    <Button
                        onClick={() => setPanel({ abierto: true, plan: null })}
                    >
                        <Plus aria-hidden="true" /> Nuevo plan
                    </Button>
                }
            />

            <TablaDatos
                columnas={columnas}
                datos={planes}
                idFila={(p) => String(p.id)}
                alSeleccionarFila={(p) => setPanel({ abierto: true, plan: p })}
                filaActiva={
                    panel.abierto && panel.plan ? String(panel.plan.id) : null
                }
                claveAlmacen="plataforma-planes"
                vacio={
                    <Vacio
                        icono={Archive}
                        titulo="Aún no hay planes"
                        descripcion="Crea el primer plan para poder dar de alta instituciones."
                    />
                }
            />

            <FormularioPlan
                abierto={panel.abierto}
                alCambiar={(v) => setPanel((p) => ({ ...p, abierto: v }))}
                plan={panel.plan}
                catalogo={catalogo}
            />
        </>
    );
}

type Datos = {
    clave: string;
    nombre: string;
    descripcion: string;
    precio_mensual: number | null;
    limite_alumnos: number | null;
    limite_usuarios: number | null;
    limite_planteles: number | null;
    modulos: string[];
    activo: boolean;
    orden: number | null;
};

function FormularioPlan({
    abierto,
    alCambiar,
    plan,
    catalogo,
}: {
    abierto: boolean;
    alCambiar: (v: boolean) => void;
    plan: Plan | null;
    catalogo: ModuloCatalogo[];
}) {
    const form = useForm<Datos>({
        clave: '',
        nombre: '',
        descripcion: '',
        precio_mensual: null,
        limite_alumnos: null,
        limite_usuarios: null,
        limite_planteles: null,
        modulos: [],
        activo: true,
        orden: null,
    });
    const [eliminar, setEliminar] = useState(false);

    useEffect(() => {
        if (!abierto) {
            return;
        }

        form.clearErrors();
        form.setData({
            clave: plan?.clave ?? '',
            nombre: plan?.nombre ?? '',
            descripcion: plan?.descripcion ?? '',
            precio_mensual:
                plan?.precio_mensual !== null &&
                plan?.precio_mensual !== undefined
                    ? Number(plan.precio_mensual)
                    : null,
            limite_alumnos: plan?.limite_alumnos ?? null,
            limite_usuarios: plan?.limite_usuarios ?? null,
            limite_planteles: plan?.limite_planteles ?? null,
            modulos:
                plan?.modulos ??
                catalogo.filter((m) => m.disponible).map((m) => m.clave),
            activo: plan?.activo ?? true,
            orden: plan?.orden ?? null,
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [abierto, plan?.id]);

    const guardar = () =>
        form.submit(
            plan ? PlanController.update(plan.id) : PlanController.store(),
            { preserveScroll: true, onSuccess: () => alCambiar(false) },
        );
    const errores = form.errors as Record<string, string | undefined>;

    return (
        <PanelLateral
            abierto={abierto}
            alCambiar={alCambiar}
            titulo={plan ? `Plan ${plan.nombre}` : 'Nuevo plan'}
            subtitulo={
                plan
                    ? `${plan.instituciones} ${plan.instituciones === 1 ? 'institución lo usa' : 'instituciones lo usan'}`
                    : 'Define precio, límites y módulos.'
            }
            pie={
                <>
                    {plan && plan.instituciones === 0 && (
                        <Button
                            variant="ghost"
                            className="mr-auto text-danger hover:bg-danger-soft hover:text-danger"
                            onClick={() => setEliminar(true)}
                        >
                            <Trash2 aria-hidden="true" /> Eliminar
                        </Button>
                    )}
                    <Button
                        variant="ghost"
                        onClick={() => alCambiar(false)}
                        disabled={form.processing}
                    >
                        Cancelar
                    </Button>
                    <Button onClick={guardar} disabled={form.processing}>
                        {form.processing && (
                            <LoaderCircle
                                className="animate-spin"
                                aria-hidden="true"
                            />
                        )}
                        {plan ? 'Guardar plan' : 'Crear plan'}
                    </Button>
                </>
            }
        >
            <div className="grid gap-4 sm:grid-cols-2">
                <Campo etiqueta="Nombre" requerido error={errores.nombre}>
                    {(p) => (
                        <input
                            {...p}
                            className={claseControl}
                            value={form.data.nombre}
                            onChange={(e) =>
                                form.setData('nombre', e.target.value)
                            }
                        />
                    )}
                </Campo>
                <Campo
                    etiqueta="Clave"
                    requerido
                    error={errores.clave}
                    ayuda="Identificador interno, sin espacios."
                >
                    {(p) => (
                        <input
                            {...p}
                            className={cn(claseControl, 'font-mono')}
                            value={form.data.clave}
                            onChange={(e) =>
                                form.setData(
                                    'clave',
                                    e.target.value.toLowerCase(),
                                )
                            }
                        />
                    )}
                </Campo>
                <Campo
                    etiqueta="Descripción"
                    error={errores.descripcion}
                    className="sm:col-span-2"
                >
                    {(p) => (
                        <textarea
                            {...p}
                            rows={2}
                            className={cn(claseControl, 'h-auto py-2')}
                            value={form.data.descripcion}
                            onChange={(e) =>
                                form.setData('descripcion', e.target.value)
                            }
                        />
                    )}
                </Campo>
                <Campo
                    etiqueta="Precio mensual"
                    error={errores.precio_mensual}
                    ayuda="Déjalo vacío para mostrar «A cotizar»."
                >
                    {(p) => (
                        <CampoMoneda
                            id={p.id}
                            aria-describedby={p['aria-describedby']}
                            valor={form.data.precio_mensual}
                            alCambiar={(v) => form.setData('precio_mensual', v)}
                            marcador="A cotizar"
                        />
                    )}
                </Campo>
                <Campo etiqueta="Orden en el catálogo" error={errores.orden}>
                    {(p) => (
                        <CampoCantidad
                            id={p.id}
                            valor={form.data.orden}
                            alCambiar={(v) => form.setData('orden', v)}
                        />
                    )}
                </Campo>
                {(['alumnos', 'usuarios', 'planteles'] as const).map((r) => {
                    const campo = `limite_${r}` as const;

                    return (
                        <Campo
                            key={r}
                            etiqueta={`Límite de ${r}`}
                            error={errores[campo]}
                            ayuda="Vacío = sin límite"
                        >
                            {(p) => (
                                <CampoCantidad
                                    id={p.id}
                                    aria-describedby={p['aria-describedby']}
                                    minimo={1}
                                    valor={form.data[campo]}
                                    alCambiar={(v) => form.setData(campo, v)}
                                    marcador="Sin límite"
                                />
                            )}
                        </Campo>
                    );
                })}
                <label className="flex cursor-pointer items-center gap-2.5 self-end pb-2 text-sm font-medium">
                    <input
                        type="checkbox"
                        className="size-4 accent-[var(--primary)]"
                        checked={form.data.activo}
                        onChange={(e) =>
                            form.setData('activo', e.target.checked)
                        }
                    />
                    Disponible para nuevas altas
                </label>
            </div>

            <fieldset className="mt-6 border-t border-border pt-5">
                <legend className="font-display text-sm font-bold">
                    Módulos incluidos
                </legend>
                <ul className="mt-3 grid gap-1">
                    {catalogo.map((m) => {
                        const activo = form.data.modulos.includes(m.clave);

                        return (
                            <li key={m.clave}>
                                <label className="flex min-h-10 cursor-pointer items-start gap-2.5 rounded-md px-2 py-2 hover:bg-accent">
                                    <input
                                        type="checkbox"
                                        className="mt-0.5 size-4 accent-[var(--primary)]"
                                        checked={activo}
                                        onChange={() =>
                                            form.setData(
                                                'modulos',
                                                activo
                                                    ? form.data.modulos.filter(
                                                          (x) => x !== m.clave,
                                                      )
                                                    : [
                                                          ...form.data.modulos,
                                                          m.clave,
                                                      ],
                                            )
                                        }
                                    />
                                    <span className="min-w-0">
                                        <span className="text-sm font-medium">
                                            {m.etiqueta}
                                            {!m.disponible && (
                                                <span className="ml-1.5 rounded bg-muted px-1.5 py-0.5 text-2xs font-normal text-muted-foreground">
                                                    En preparación
                                                </span>
                                            )}
                                        </span>
                                        <span className="block text-xs text-muted-foreground">
                                            {m.descripcion}
                                        </span>
                                    </span>
                                </label>
                            </li>
                        );
                    })}
                </ul>
            </fieldset>

            <Confirmar
                abierto={eliminar}
                alCambiar={setEliminar}
                titulo={`¿Eliminar el plan ${plan?.nombre}?`}
                descripcion="Ninguna institución lo usa. Esta acción no se puede deshacer."
                accion="Eliminar plan"
                peligro
                alConfirmar={() =>
                    plan &&
                    router.delete(PlanController.destroy.url(plan.id), {
                        preserveScroll: true,
                        onSuccess: () => {
                            setEliminar(false);
                            alCambiar(false);
                        },
                        onError: avisarError,
                    })
                }
            />
        </PanelLateral>
    );
}
