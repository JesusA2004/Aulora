import { router, useForm } from '@inertiajs/react';
import { Inbox, LoaderCircle, Mail, Phone } from 'lucide-react';
import { useMemo, useState } from 'react';
import SolicitudDemoController from '@/actions/App/Http/Controllers/Plataforma/SolicitudDemoController';
import { avisarError } from '@/components/administracion/errores';
import {
    BusquedaServidor,
    FiltroSegmentado,
} from '@/components/sistema/busqueda';
import { claseControl } from '@/components/sistema/campo';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado } from '@/components/sistema/estado';
import type { TonoEstado } from '@/components/sistema/estado';
import { Paginacion } from '@/components/sistema/paginacion';
import { ListaDatos, PanelLateral } from '@/components/sistema/panel-lateral';
import type { ColumnDef } from '@/components/sistema/tabla-datos';
import { TablaDatos } from '@/components/sistema/tabla-datos';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import { formatoFechaHora, formatoRelativo } from '@/lib/formato';
import { cn } from '@/lib/utils';
import type { Paginado } from '@/types/ui';

type Seguimiento = {
    id: number;
    tipo: string | null;
    texto: string;
    autor: string | null;
    fecha: string;
};
type Solicitud = {
    id: number;
    nombre: string;
    correo: string;
    telefono: string | null;
    institucion: string;
    cargo: string | null;
    numero_alumnos: string | null;
    mensaje: string | null;
    estado: string;
    recibida_en: string;
    seguimiento: Seguimiento[];
};

type Props = {
    solicitudes: Paginado<Solicitud>;
    filtros: { buscar: string; estado: string };
    estados: { valor: string; etiqueta: string; total: number }[];
    total: number;
};

const TONOS: Record<string, TonoEstado> = {
    nueva: 'info',
    contactada: 'aviso',
    demo_agendada: 'marca',
    convertida: 'exito',
    descartada: 'neutro',
};

export default function Solicitudes({
    solicitudes,
    filtros,
    estados,
    total,
}: Props) {
    const [abiertaId, setAbiertaId] = useState<number | null>(null);
    const abierta = solicitudes.data.find((s) => s.id === abiertaId) ?? null;
    const etiqueta = (v: string) =>
        estados.find((e) => e.valor === v)?.etiqueta ?? v;

    const columnas = useMemo<ColumnDef<Solicitud>[]>(
        () => [
            {
                id: 'institucion',
                header: 'Institución',
                accessorKey: 'institucion',
                meta: { fija: true },
                cell: ({ row: { original: s } }) => (
                    <span className="block min-w-0">
                        <span className="block truncate font-medium">
                            {s.institucion}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                            {s.nombre}
                            {s.cargo && ` · ${s.cargo}`}
                        </span>
                    </span>
                ),
            },
            {
                id: 'alumnos',
                header: 'Alumnos',
                accessorKey: 'numero_alumnos',
                meta: { etiqueta: 'Alumnos' },
                cell: ({ row }) => row.original.numero_alumnos ?? '—',
            },
            {
                id: 'correo',
                header: 'Contacto',
                accessorKey: 'correo',
                meta: { etiqueta: 'Contacto' },
                cell: ({ row }) => (
                    <span className="text-[13px]">{row.original.correo}</span>
                ),
            },
            {
                id: 'estado',
                header: 'Estado',
                accessorKey: 'estado',
                meta: { etiqueta: 'Estado' },
                cell: ({ row: { original: s } }) => (
                    <Estado tono={TONOS[s.estado] ?? 'neutro'}>
                        {etiqueta(s.estado)}
                    </Estado>
                ),
            },
            {
                id: 'recibida',
                header: 'Recibida',
                accessorKey: 'recibida_en',
                meta: { etiqueta: 'Recibida' },
                cell: ({ row }) => (
                    <span className="text-[13px] whitespace-nowrap text-muted-foreground">
                        {formatoRelativo(row.original.recibida_en)}
                    </span>
                ),
            },
        ],
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [estados],
    );

    return (
        <>
            <EncabezadoPagina
                titulo="Solicitudes de demo"
                descripcion="Prospectos que pidieron una demostración desde la página pública."
            />

            <TablaDatos
                columnas={columnas}
                datos={solicitudes.data}
                idFila={(s) => String(s.id)}
                alSeleccionarFila={(s) => setAbiertaId(s.id)}
                filaActiva={abiertaId ? String(abiertaId) : null}
                claveAlmacen="plataforma-solicitudes"
                herramientas={
                    <>
                        <BusquedaServidor
                            valorInicial={filtros.buscar}
                            marcador="Buscar por institución, nombre o correo…"
                        />
                        <FiltroSegmentado
                            parametro="estado"
                            valor={filtros.estado}
                            opciones={[
                                { valor: '', etiqueta: 'Todas', total },
                                ...estados,
                            ]}
                        />
                    </>
                }
                vacio={
                    <Vacio
                        icono={Inbox}
                        titulo={
                            filtros.buscar || filtros.estado
                                ? 'Ninguna solicitud coincide'
                                : 'Aún no llegan solicitudes'
                        }
                        descripcion={
                            filtros.buscar || filtros.estado
                                ? 'Prueba con otro estado o búsqueda.'
                                : 'Las solicitudes del formulario «Solicitar demo» aparecerán aquí.'
                        }
                    />
                }
            />
            <Paginacion pagina={solicitudes} />

            <PanelLateral
                abierto={abierta !== null}
                alCambiar={(v) => !v && setAbiertaId(null)}
                titulo={abierta?.institucion ?? ''}
                subtitulo={
                    abierta
                        ? `Recibida el ${formatoFechaHora(abierta.recibida_en)}`
                        : undefined
                }
            >
                {abierta && (
                    <DetalleSolicitud solicitud={abierta} estados={estados} />
                )}
            </PanelLateral>
        </>
    );
}

function DetalleSolicitud({
    solicitud,
    estados,
}: {
    solicitud: Solicitud;
    estados: Props['estados'];
}) {
    const [cambiando, setCambiando] = useState<string | null>(null);
    const form = useForm({ nota: '' });

    const cambiarEstado = (estado: string) => {
        router.patch(
            SolicitudDemoController.update.url(solicitud.id),
            { estado },
            {
                preserveScroll: true,
                preserveState: true,
                onStart: () => setCambiando(estado),
                onFinish: () => setCambiando(null),
                onError: avisarError,
            },
        );
    };

    const agregarNota = (e: React.FormEvent) => {
        e.preventDefault();
        form.submit(SolicitudDemoController.nota(solicitud.id), {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => form.reset(),
        });
    };

    return (
        <div className="space-y-6">
            <div>
                <p className="mb-2 text-[13px] font-medium">Estado</p>
                <div
                    role="radiogroup"
                    aria-label="Estado de la solicitud"
                    className="flex flex-wrap gap-1.5"
                >
                    {estados.map((e) => {
                        const activo = solicitud.estado === e.valor;

                        return (
                            <button
                                key={e.valor}
                                type="button"
                                role="radio"
                                aria-checked={activo}
                                disabled={cambiando !== null}
                                onClick={() =>
                                    !activo && cambiarEstado(e.valor)
                                }
                                className={cn(
                                    'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors',
                                    activo
                                        ? 'border-primary bg-primary text-primary-foreground'
                                        : 'border-border hover:border-border-strong hover:bg-accent',
                                )}
                            >
                                {cambiando === e.valor && (
                                    <LoaderCircle
                                        className="size-3.5 animate-spin"
                                        aria-hidden="true"
                                    />
                                )}
                                {e.etiqueta}
                            </button>
                        );
                    })}
                </div>
            </div>

            <ListaDatos
                datos={[
                    { etiqueta: 'Nombre', valor: solicitud.nombre },
                    { etiqueta: 'Cargo', valor: solicitud.cargo },
                    {
                        etiqueta: 'Correo',
                        valor: (
                            <a
                                href={`mailto:${solicitud.correo}`}
                                className="inline-flex items-center gap-1 text-primary hover:underline"
                            >
                                <Mail className="size-3.5" aria-hidden="true" />{' '}
                                {solicitud.correo}
                            </a>
                        ),
                    },
                    {
                        etiqueta: 'Teléfono',
                        valor: solicitud.telefono ? (
                            <a
                                href={`tel:${solicitud.telefono}`}
                                className="inline-flex items-center gap-1 text-primary hover:underline"
                            >
                                <Phone
                                    className="size-3.5"
                                    aria-hidden="true"
                                />{' '}
                                {solicitud.telefono}
                            </a>
                        ) : null,
                    },
                    {
                        etiqueta: 'Número de alumnos',
                        valor: solicitud.numero_alumnos,
                    },
                ]}
            />

            {solicitud.mensaje && (
                <div>
                    <p className="text-xs text-muted-foreground">Mensaje</p>
                    <p className="mt-1 rounded-lg bg-background px-3 py-2.5 text-sm whitespace-pre-line">
                        {solicitud.mensaje}
                    </p>
                </div>
            )}

            <section
                aria-labelledby="seguimiento-titulo"
                className="border-t border-border pt-5"
            >
                <h3
                    id="seguimiento-titulo"
                    className="mb-3 font-display text-sm font-bold"
                >
                    Seguimiento
                </h3>
                <form onSubmit={agregarNota} className="space-y-2">
                    <label htmlFor="nota" className="sr-only">
                        Nota de seguimiento
                    </label>
                    <textarea
                        id="nota"
                        rows={3}
                        className={cn(claseControl, 'h-auto py-2')}
                        placeholder="Ej. Llamé a la directora, pide demo el jueves a las 10:00."
                        value={form.data.nota}
                        onChange={(e) => form.setData('nota', e.target.value)}
                        aria-invalid={form.errors.nota ? true : undefined}
                    />
                    {form.errors.nota && (
                        <p className="text-xs font-medium text-danger">
                            {form.errors.nota}
                        </p>
                    )}
                    <Button
                        type="submit"
                        size="sm"
                        disabled={
                            form.processing || form.data.nota.trim() === ''
                        }
                    >
                        {form.processing && (
                            <LoaderCircle
                                className="animate-spin"
                                aria-hidden="true"
                            />
                        )}
                        Agregar nota
                    </Button>
                </form>

                {solicitud.seguimiento.length > 0 ? (
                    <ol className="mt-5 space-y-4 border-l border-border pl-4">
                        {solicitud.seguimiento.map((s) => (
                            <li key={s.id} className="relative">
                                <span
                                    className={cn(
                                        'absolute top-1.5 -left-[21px] size-2.5 rounded-full border-2 border-surface',
                                        s.tipo === 'nota'
                                            ? 'bg-brass'
                                            : 'bg-border-strong',
                                    )}
                                    aria-hidden="true"
                                />
                                <p
                                    className={cn(
                                        'text-sm whitespace-pre-line',
                                        s.tipo !== 'nota' &&
                                            'text-muted-foreground',
                                    )}
                                >
                                    {s.texto}
                                </p>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    {s.autor ?? 'Sistema'} ·{' '}
                                    {formatoFechaHora(s.fecha)}
                                </p>
                            </li>
                        ))}
                    </ol>
                ) : (
                    <p className="mt-4 text-sm text-muted-foreground">
                        Sin notas todavía. Registra cada contacto para que el
                        equipo sepa en qué va.
                    </p>
                )}
            </section>
        </div>
    );
}
