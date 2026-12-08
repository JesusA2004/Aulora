import { router, useForm } from '@inertiajs/react';
import { Building2, KeyRound, LoaderCircle, Mail, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import InstitucionController from '@/actions/App/Http/Controllers/Plataforma/InstitucionController';
import { BarraUso } from '@/components/administracion/barra-uso';
import { CredencialesUnaVez } from '@/components/administracion/credenciales-una-vez';
import { OpcionAcceso } from '@/components/administracion/formulario-usuario';
import { CamposInstitucion } from '@/components/plataforma/campos-institucion';
import type {
    DatosInstitucion,
    PlanOpcion,
} from '@/components/plataforma/campos-institucion';
import { EstadoSuscripcion } from '@/components/plataforma/estado-suscripcion';
import type { ResumenSuscripcion } from '@/components/plataforma/estado-suscripcion';
import {
    BusquedaServidor,
    FiltroSegmentado,
} from '@/components/sistema/busqueda';
import { Campo, claseControl } from '@/components/sistema/campo';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado, tonoPorEstado } from '@/components/sistema/estado';
import { Paginacion } from '@/components/sistema/paginacion';
import { PanelLateral } from '@/components/sistema/panel-lateral';
import { Selector } from '@/components/sistema/selector';
import { SelectorFecha } from '@/components/sistema/selector-fecha';
import type { ColumnDef } from '@/components/sistema/tabla-datos';
import { TablaDatos } from '@/components/sistema/tabla-datos';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import { formatoFecha } from '@/lib/formato';
import type { Paginado } from '@/types/ui';

type Uso = { usados: number; limite: number | null };
type Fila = {
    id: number;
    nombre: string;
    nombre_corto: string;
    slug: string;
    estado: string;
    estado_etiqueta: string;
    plan: string | null;
    prueba_hasta: string | null;
    creada_en: string;
    uso: { alumnos: Uso; usuarios: Uso; planteles: Uso };
    suscripcion: ResumenSuscripcion;
};

type Props = {
    instituciones: Paginado<Fila>;
    filtros: { buscar: string; estado: string; suscripcion: string };
    totales: Record<string, number>;
    totalesSuscripcion: Record<ResumenSuscripcion['estado'], number>;
    planes: PlanOpcion[];
};

export default function Instituciones({
    instituciones,
    filtros,
    totales,
    totalesSuscripcion,
    planes,
}: Props) {
    const [alta, setAlta] = useState(false);

    const columnas = useMemo<ColumnDef<Fila>[]>(
        () => [
            {
                id: 'nombre',
                header: 'Institución',
                accessorKey: 'nombre',
                meta: { fija: true },
                cell: ({ row: { original: i } }) => (
                    <span className="block min-w-0">
                        <span className="block truncate font-medium">
                            {i.nombre}
                        </span>
                        <span className="block truncate font-mono text-xs text-muted-foreground">
                            {i.slug}
                        </span>
                    </span>
                ),
            },
            {
                id: 'plan',
                header: 'Plan',
                accessorFn: (i) => i.plan ?? '',
                meta: { etiqueta: 'Plan' },
                cell: ({ row: { original: i } }) =>
                    i.plan ?? (
                        <span className="text-muted-foreground">Sin plan</span>
                    ),
            },
            {
                id: 'estado',
                header: 'Estado',
                accessorKey: 'estado',
                meta: { etiqueta: 'Estado' },
                cell: ({ row: { original: i } }) => (
                    <span className="flex flex-col items-start gap-0.5">
                        <Estado tono={tonoPorEstado[i.estado] ?? 'neutro'}>
                            {i.estado_etiqueta}
                        </Estado>
                        {i.estado === 'prueba' && i.prueba_hasta && (
                            <span className="text-xs text-muted-foreground">
                                hasta {formatoFecha(i.prueba_hasta)}
                            </span>
                        )}
                    </span>
                ),
            },
            {
                id: 'suscripcion',
                header: 'Suscripción',
                accessorFn: (i) => i.suscripcion.vigente_hasta ?? '',
                meta: { etiqueta: 'Suscripción' },
                cell: ({ row: { original: i } }) => (
                    <EstadoSuscripcion suscripcion={i.suscripcion} />
                ),
            },
            {
                id: 'alumnos',
                header: 'Alumnos',
                accessorFn: (i) => i.uso.alumnos.usados,
                meta: { etiqueta: 'Alumnos', className: 'w-40' },
                cell: ({ row: { original: i } }) => (
                    <BarraUso
                        compacta
                        etiqueta="Alumnos"
                        usados={i.uso.alumnos.usados}
                        limite={i.uso.alumnos.limite}
                    />
                ),
            },
            {
                id: 'usuarios',
                header: 'Usuarios',
                accessorFn: (i) => i.uso.usuarios.usados,
                meta: { etiqueta: 'Usuarios', className: 'w-36' },
                cell: ({ row: { original: i } }) => (
                    <BarraUso
                        compacta
                        etiqueta="Usuarios"
                        usados={i.uso.usuarios.usados}
                        limite={i.uso.usuarios.limite}
                    />
                ),
            },
            {
                id: 'planteles',
                header: 'Planteles',
                accessorFn: (i) => i.uso.planteles.usados,
                meta: { etiqueta: 'Planteles', className: 'w-32' },
                cell: ({ row: { original: i } }) => (
                    <BarraUso
                        compacta
                        etiqueta="Planteles"
                        usados={i.uso.planteles.usados}
                        limite={i.uso.planteles.limite}
                    />
                ),
            },
            {
                id: 'creada_en',
                header: 'Alta',
                accessorKey: 'creada_en',
                meta: { etiqueta: 'Fecha de alta' },
                cell: ({ row: { original: i } }) => (
                    <span className="text-[13px] whitespace-nowrap text-muted-foreground">
                        {formatoFecha(i.creada_en)}
                    </span>
                ),
            },
        ],
        [],
    );

    return (
        <>
            <EncabezadoPagina
                titulo="Instituciones"
                descripcion="Colegios clientes, su plan y cuánto usan de sus límites."
                acciones={
                    <Button onClick={() => setAlta(true)}>
                        <Plus aria-hidden="true" /> Dar de alta institución
                    </Button>
                }
            />

            <TablaDatos
                columnas={columnas}
                datos={instituciones.data}
                idFila={(i) => String(i.id)}
                alSeleccionarFila={(i) =>
                    router.visit(InstitucionController.show.url(i.id))
                }
                claveAlmacen="plataforma-instituciones"
                visibilidadInicial={{ planteles: false }}
                herramientas={
                    <>
                        <BusquedaServidor
                            valorInicial={filtros.buscar}
                            marcador="Buscar institución…"
                        />
                        <FiltroSegmentado
                            parametro="estado"
                            valor={filtros.estado}
                            opciones={[
                                {
                                    valor: '',
                                    etiqueta: 'Todas',
                                    total: totales.todas,
                                },
                                {
                                    valor: 'activa',
                                    etiqueta: 'Activas',
                                    total: totales.activa,
                                },
                                {
                                    valor: 'prueba',
                                    etiqueta: 'En prueba',
                                    total: totales.prueba,
                                },
                                {
                                    valor: 'suspendida',
                                    etiqueta: 'Suspendidas',
                                    total: totales.suspendida,
                                },
                                {
                                    valor: 'cancelada',
                                    etiqueta: 'Canceladas',
                                    total: totales.cancelada,
                                },
                            ]}
                        />
                        <FiltroSegmentado
                            parametro="suscripcion"
                            valor={filtros.suscripcion}
                            opciones={[
                                { valor: '', etiqueta: 'Cualquier pago' },
                                {
                                    valor: 'al_corriente',
                                    etiqueta: 'Al corriente',
                                    total: totalesSuscripcion.al_corriente,
                                },
                                {
                                    valor: 'por_vencer',
                                    etiqueta: 'Por vencer',
                                    total: totalesSuscripcion.por_vencer,
                                },
                                {
                                    valor: 'vencida',
                                    etiqueta: 'Vencidas',
                                    total: totalesSuscripcion.vencida,
                                },
                                {
                                    valor: 'sin_pagos',
                                    etiqueta: 'Sin pagos',
                                    total: totalesSuscripcion.sin_pagos,
                                },
                            ]}
                        />
                    </>
                }
                vacio={
                    <Vacio
                        icono={Building2}
                        titulo={
                            filtros.buscar ||
                            filtros.estado ||
                            filtros.suscripcion
                                ? 'Ninguna institución coincide'
                                : 'Aún no hay instituciones'
                        }
                        descripcion={
                            filtros.buscar ||
                            filtros.estado ||
                            filtros.suscripcion
                                ? 'Prueba con otra búsqueda o estado.'
                                : 'Da de alta el primer colegio con su director.'
                        }
                        accion={
                            !filtros.buscar &&
                            !filtros.estado &&
                            !filtros.suscripcion ? (
                                <Button onClick={() => setAlta(true)}>
                                    <Plus aria-hidden="true" /> Dar de alta
                                    institución
                                </Button>
                            ) : undefined
                        }
                    />
                }
            />
            <Paginacion pagina={instituciones} />

            <AltaInstitucion
                abierto={alta}
                alCambiar={setAlta}
                planes={planes}
            />
            <CredencialesUnaVez />
        </>
    );
}

type DatosAlta = DatosInstitucion & {
    plan_id: number | null;
    estado: 'prueba' | 'activa';
    prueba_hasta: string | null;
    modulos_propios: boolean;
    director: {
        name: string;
        apellidos: string;
        email: string;
        acceso: 'enlace' | 'contrasena';
    };
};

function en30Dias(): string {
    const d = new Date();
    d.setDate(d.getDate() + 30);

    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function AltaInstitucion({
    abierto,
    alCambiar,
    planes,
}: {
    abierto: boolean;
    alCambiar: (v: boolean) => void;
    planes: PlanOpcion[];
}) {
    const form = useForm<DatosAlta>({
        nombre: '',
        nombre_corto: '',
        razon_social: '',
        rfc: '',
        correo_contacto: '',
        telefono: '',
        dominio: '',
        plan_id: planes.find((p) => p.activo)?.id ?? null,
        estado: 'prueba',
        prueba_hasta: en30Dias(),
        modulos_propios: false,
        director: { name: '', apellidos: '', email: '', acceso: 'enlace' },
    });
    const errores = form.errors as Record<string, string | undefined>;
    const director = (campo: keyof DatosAlta['director'], valor: string) =>
        form.setData('director', { ...form.data.director, [campo]: valor });

    useEffect(() => {
        if (abierto) {
            form.clearErrors();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [abierto]);

    const crear = () =>
        form.submit(InstitucionController.store(), {
            onSuccess: () => form.reset(),
        });

    return (
        <PanelLateral
            abierto={abierto}
            alCambiar={alCambiar}
            ancho="lg"
            titulo="Dar de alta institución"
            subtitulo="Se crean los roles base y la cuenta de Dirección."
            pie={
                <>
                    <Button
                        variant="ghost"
                        onClick={() => alCambiar(false)}
                        disabled={form.processing}
                    >
                        Cancelar
                    </Button>
                    <Button onClick={crear} disabled={form.processing}>
                        {form.processing && (
                            <LoaderCircle
                                className="animate-spin"
                                aria-hidden="true"
                            />
                        )}
                        Dar de alta
                    </Button>
                </>
            }
        >
            <div className="space-y-7">
                <section>
                    <h3 className="mb-3 font-display text-sm font-bold">
                        Datos del colegio
                    </h3>
                    <CamposInstitucion form={form} />
                </section>

                <section className="border-t border-border pt-6">
                    <h3 className="mb-3 font-display text-sm font-bold">
                        Plan
                    </h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Campo
                            etiqueta="Plan"
                            requerido
                            error={errores.plan_id}
                        >
                            {(p) => (
                                <Selector
                                    id={p.id}
                                    opciones={planes.map((pl) => ({
                                        valor: pl.id,
                                        etiqueta: pl.nombre,
                                        detalle: pl.activo
                                            ? undefined
                                            : 'Inactivo',
                                    }))}
                                    valor={form.data.plan_id}
                                    alCambiar={(v) =>
                                        form.setData(
                                            'plan_id',
                                            v === null ? null : Number(v),
                                        )
                                    }
                                />
                            )}
                        </Campo>
                        <Campo etiqueta="Comienza" error={errores.estado}>
                            {() => (
                                <div
                                    role="radiogroup"
                                    className="inline-flex h-9 items-center gap-0.5 rounded-lg bg-muted/70 p-0.5"
                                >
                                    {(['prueba', 'activa'] as const).map(
                                        (v) => (
                                            <button
                                                key={v}
                                                type="button"
                                                role="radio"
                                                aria-checked={
                                                    form.data.estado === v
                                                }
                                                onClick={() =>
                                                    form.setData('estado', v)
                                                }
                                                className={`h-8 rounded-md px-3 text-[13px] font-medium ${form.data.estado === v ? 'bg-surface shadow-sm' : 'text-muted-foreground'}`}
                                            >
                                                {v === 'prueba'
                                                    ? 'En prueba'
                                                    : 'Activa'}
                                            </button>
                                        ),
                                    )}
                                </div>
                            )}
                        </Campo>
                        {form.data.estado === 'prueba' && (
                            <Campo
                                etiqueta="Fin de la prueba"
                                error={errores.prueba_hasta}
                            >
                                {(p) => (
                                    <SelectorFecha
                                        id={p.id}
                                        valor={form.data.prueba_hasta}
                                        alCambiar={(v) =>
                                            form.setData('prueba_hasta', v)
                                        }
                                    />
                                )}
                            </Campo>
                        )}
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                        Los módulos y límites se toman del plan. Puedes
                        personalizarlos después en el detalle.
                    </p>
                </section>

                <section className="border-t border-border pt-6">
                    <h3 className="mb-3 font-display text-sm font-bold">
                        Director o directora
                    </h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Campo
                            etiqueta="Nombre"
                            requerido
                            error={errores['director.name']}
                        >
                            {(p) => (
                                <input
                                    {...p}
                                    className={claseControl}
                                    value={form.data.director.name}
                                    onChange={(e) =>
                                        director('name', e.target.value)
                                    }
                                />
                            )}
                        </Campo>
                        <Campo
                            etiqueta="Apellidos"
                            error={errores['director.apellidos']}
                        >
                            {(p) => (
                                <input
                                    {...p}
                                    className={claseControl}
                                    value={form.data.director.apellidos}
                                    onChange={(e) =>
                                        director('apellidos', e.target.value)
                                    }
                                />
                            )}
                        </Campo>
                        <Campo
                            etiqueta="Correo"
                            requerido
                            error={errores['director.email']}
                            className="sm:col-span-2"
                        >
                            {(p) => (
                                <input
                                    {...p}
                                    type="email"
                                    className={claseControl}
                                    value={form.data.director.email}
                                    onChange={(e) =>
                                        director('email', e.target.value)
                                    }
                                />
                            )}
                        </Campo>
                        <fieldset className="grid gap-2 sm:col-span-2">
                            <legend className="mb-1.5 text-[13px] font-medium">
                                Acceso inicial
                            </legend>
                            <OpcionAcceso
                                activa={form.data.director.acceso === 'enlace'}
                                alElegir={() => director('acceso', 'enlace')}
                                icono={Mail}
                                titulo="Enviar enlace por correo"
                                detalle="Define su contraseña desde el correo."
                            />
                            <OpcionAcceso
                                activa={
                                    form.data.director.acceso === 'contrasena'
                                }
                                alElegir={() =>
                                    director('acceso', 'contrasena')
                                }
                                icono={KeyRound}
                                titulo="Generar contraseña temporal"
                                detalle="Se muestra una sola vez al terminar el alta."
                            />
                        </fieldset>
                    </div>
                </section>
            </div>
        </PanelLateral>
    );
}
