import { router } from '@inertiajs/react';
import {
    FileText,
    LoaderCircle,
    Printer,
    ReceiptText,
    Share2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { peticion, urlsCaja } from '@/components/caja/api';
import type { ComprobanteCaja } from '@/components/caja/api';
import { compartirComprobante } from '@/components/caja/comprobante-dialogo';
import { cambiarFiltros } from '@/components/inventario/filtros';
import {
    BusquedaServidor,
    FiltroSegmentado,
} from '@/components/sistema/busqueda';
import { Campo, claseControl } from '@/components/sistema/campo';
import { Confirmar } from '@/components/sistema/confirmar';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado, tonoPorEstado } from '@/components/sistema/estado';
import { Paginacion } from '@/components/sistema/paginacion';
import { PanelLateral } from '@/components/sistema/panel-lateral';
import { SelectorRangoFechas } from '@/components/sistema/selector-fecha';
import type { ColumnDef } from '@/components/sistema/tabla-datos';
import { TablaDatos } from '@/components/sistema/tabla-datos';
import { Vacio } from '@/components/sistema/vacio';
import { formatoFechaHora, formatoMoneda } from '@/lib/formato';
import { usePermisos } from '@/lib/permisos';
import type { Paginado } from '@/types/ui';

type FilaVenta = {
    id: number;
    folio: string;
    clave: string;
    vendida_en: string;
    cliente: string | null;
    articulos: number;
    total: string;
    estado: 'completada' | 'cancelada';
    metodos: string[];
    cajero: string | null;
};

type Props = {
    ventas: Paginado<FilaVenta>;
    filtros: {
        buscar: string;
        estado: string;
        desde: string | null;
        hasta: string | null;
    };
    total: string;
};

export default function Ventas({ ventas, filtros, total }: Props) {
    const { puede } = usePermisos();
    const [detalle, setDetalle] = useState<FilaVenta | null>(null);

    const columnas = useMemo<ColumnDef<FilaVenta>[]>(
        () => [
            {
                id: 'folio',
                header: 'Folio',
                enableSorting: false,
                meta: { fija: true },
                cell: ({ row: { original: v } }) => (
                    <span className="font-medium">{v.folio}</span>
                ),
            },
            {
                id: 'fecha',
                header: 'Fecha',
                enableSorting: false,
                meta: { etiqueta: 'Fecha' },
                cell: ({ row: { original: v } }) => (
                    <span className="text-[13px] whitespace-nowrap">
                        {formatoFechaHora(v.vendida_en)}
                    </span>
                ),
            },
            {
                id: 'cliente',
                header: 'Cliente',
                enableSorting: false,
                meta: { etiqueta: 'Cliente' },
                cell: ({ row: { original: v } }) =>
                    v.cliente ?? (
                        <span className="text-muted-foreground">
                            Público general
                        </span>
                    ),
            },
            {
                id: 'metodos',
                header: 'Pago',
                enableSorting: false,
                meta: { etiqueta: 'Pago' },
                cell: ({ row: { original: v } }) => (
                    <span className="text-[13px]">{v.metodos.join(', ')}</span>
                ),
            },
            {
                id: 'cajero',
                header: 'Atendió',
                enableSorting: false,
                meta: { etiqueta: 'Atendió' },
                cell: ({ row: { original: v } }) => (
                    <span className="text-[13px]">{v.cajero}</span>
                ),
            },
            {
                id: 'estado',
                header: 'Estado',
                enableSorting: false,
                meta: { etiqueta: 'Estado' },
                cell: ({ row: { original: v } }) => (
                    <Estado tono={tonoPorEstado[v.estado] ?? 'neutro'}>
                        {v.estado === 'cancelada' ? 'Cancelada' : 'Completada'}
                    </Estado>
                ),
            },
            {
                id: 'total',
                header: 'Total',
                enableSorting: false,
                meta: { numerica: true, fija: true },
                cell: ({ row: { original: v } }) => (
                    <span
                        className={
                            v.estado === 'cancelada'
                                ? 'line-through opacity-60'
                                : 'font-medium'
                        }
                    >
                        {formatoMoneda(v.total)}
                    </span>
                ),
            },
        ],
        [],
    );

    return (
        <>
            <EncabezadoPagina
                titulo="Ventas"
                migas={[
                    { titulo: 'Caja', href: urlsCaja.caja },
                    { titulo: 'Ventas' },
                ]}
                descripcion={`Ventas de inventario. Total vigente en la selección: ${formatoMoneda(total)}. Las colegiaturas se consultan en Pagos.`}
            />
            <TablaDatos
                columnas={columnas}
                datos={ventas.data}
                idFila={(v) => String(v.id)}
                alSeleccionarFila={setDetalle}
                filaActiva={detalle ? String(detalle.id) : null}
                claveAlmacen="caja-ventas"
                visibilidadInicial={{ cajero: false }}
                herramientas={
                    <>
                        <BusquedaServidor
                            valorInicial={filtros.buscar}
                            marcador="Folio o cliente…"
                        />
                        <FiltroSegmentado
                            parametro="estado"
                            valor={filtros.estado}
                            opciones={[
                                { valor: '', etiqueta: 'Todas' },
                                {
                                    valor: 'completada',
                                    etiqueta: 'Completadas',
                                },
                                { valor: 'cancelada', etiqueta: 'Canceladas' },
                            ]}
                        />
                        <SelectorRangoFechas
                            aria-label="Rango de fechas"
                            className="w-64"
                            valor={
                                filtros.desde && filtros.hasta
                                    ? {
                                          desde: filtros.desde,
                                          hasta: filtros.hasta,
                                      }
                                    : null
                            }
                            alCambiar={(r) =>
                                cambiarFiltros({
                                    desde: r?.desde ?? null,
                                    hasta: r?.hasta ?? null,
                                })
                            }
                        />
                    </>
                }
                vacio={
                    <Vacio
                        icono={ReceiptText}
                        titulo="Sin ventas"
                        descripcion="Las ventas que cobres en caja aparecerán aquí."
                    />
                }
            />
            <Paginacion pagina={ventas} />
            <DetalleVenta
                venta={detalle}
                alCerrar={() => setDetalle(null)}
                puedeCancelar={puede('caja.cancelar')}
            />
        </>
    );
}

function DetalleVenta({
    venta,
    alCerrar,
    puedeCancelar,
}: {
    venta: FilaVenta | null;
    alCerrar: () => void;
    puedeCancelar: boolean;
}) {
    const [c, setC] = useState<ComprobanteCaja | null>(null);
    const [cancelar, setCancelar] = useState(false);
    const [motivo, setMotivo] = useState('');
    const [error, setError] = useState<string>();
    const [procesando, setProcesando] = useState(false);

    useEffect(() => {
        setC(null);

        if (venta) {
            peticion<ComprobanteCaja>(urlsCaja.venta(venta.id))
                .then(setC)
                .catch(() => undefined);
        }
    }, [venta]);

    return (
        <PanelLateral
            abierto={venta !== null}
            alCambiar={(v) => !v && alCerrar()}
            titulo={venta ? `Venta ${venta.folio}` : ''}
            subtitulo={venta ? formatoFechaHora(venta.vendida_en) : undefined}
            encabezado={
                venta && (
                    <Estado tono={tonoPorEstado[venta.estado] ?? 'neutro'}>
                        {venta.estado === 'cancelada'
                            ? 'Cancelada'
                            : 'Completada'}
                    </Estado>
                )
            }
            pie={
                c && (
                    <div className="flex flex-wrap gap-2">
                        <a
                            href={urlsCaja.comprobantePdf(c.clave, 'ticket')}
                            target="_blank"
                            rel="noopener"
                            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border px-3 text-sm font-medium hover:bg-accent"
                        >
                            <Printer className="size-4" aria-hidden="true" />{' '}
                            Ticket
                        </a>
                        <a
                            href={urlsCaja.comprobantePdf(c.clave, 'carta')}
                            target="_blank"
                            rel="noopener"
                            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border px-3 text-sm font-medium hover:bg-accent"
                        >
                            <FileText className="size-4" aria-hidden="true" />{' '}
                            Carta
                        </a>
                        <button
                            type="button"
                            onClick={() => void compartirComprobante(c)}
                            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border px-3 text-sm font-medium hover:bg-accent"
                        >
                            <Share2 className="size-4" aria-hidden="true" />{' '}
                            Compartir
                        </button>
                        <div className="flex-1" />
                        {puedeCancelar && c.venta && !c.venta.cancelada && (
                            <button
                                type="button"
                                onClick={() => setCancelar(true)}
                                className="h-10 rounded-md px-3 text-sm font-medium text-danger hover:bg-danger-soft"
                            >
                                Cancelar venta
                            </button>
                        )}
                    </div>
                )
            }
        >
            {!c ? (
                <div className="grid place-items-center py-16">
                    <LoaderCircle
                        className="size-5 animate-spin text-muted-foreground"
                        aria-label="Cargando"
                    />
                </div>
            ) : (
                <div className="grid gap-5 text-sm">
                    {c.venta?.cancelada && (
                        <p className="rounded-md bg-danger-soft px-3 py-2 text-danger">
                            Cancelada: {c.venta.motivo_cancelacion}
                        </p>
                    )}
                    <table className="w-full">
                        <thead>
                            <tr className="border-b border-border text-[12.5px] text-muted-foreground">
                                <th className="py-1.5 text-left font-medium">
                                    Artículo
                                </th>
                                <th className="py-1.5 text-right font-medium">
                                    Cant.
                                </th>
                                <th className="py-1.5 text-right font-medium">
                                    Importe
                                </th>
                            </tr>
                        </thead>
                        <tbody className="cifras">
                            {c.venta?.detalles.map((d, i) => (
                                <tr
                                    key={i}
                                    className="border-b border-border/60"
                                >
                                    <td className="py-2">{d.descripcion}</td>
                                    <td className="py-2 text-right">
                                        {d.cantidad}
                                    </td>
                                    <td className="py-2 text-right">
                                        {formatoMoneda(d.importe)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <dl className="grid gap-1">
                        {c.venta && Number(c.venta.descuento) > 0 && (
                            <div className="flex justify-between">
                                <dt className="text-muted-foreground">
                                    Descuento
                                </dt>
                                <dd className="cifras">
                                    −{formatoMoneda(c.venta.descuento)}
                                </dd>
                            </div>
                        )}
                        <div className="flex justify-between font-semibold">
                            <dt>Total de la venta</dt>
                            <dd className="cifras">
                                {formatoMoneda(c.venta?.total)}
                            </dd>
                        </div>
                    </dl>
                    {c.colegiaturas.length > 0 && (
                        <div>
                            <p className="mb-1 font-medium">
                                Cobrado en el mismo ticket
                            </p>
                            <ul className="grid gap-1 text-muted-foreground">
                                {c.colegiaturas.map((col) => (
                                    <li
                                        key={col.id}
                                        className="flex justify-between gap-3"
                                    >
                                        <span>
                                            {col.descripcion} ·{' '}
                                            {col.alumno.nombre}
                                        </span>
                                        <span className="cifras">
                                            {formatoMoneda(col.importe)}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                    <dl className="grid gap-1 border-t border-border pt-3">
                        {c.metodos.map((m) => (
                            <div
                                key={m.metodo}
                                className="flex justify-between"
                            >
                                <dt>{m.etiqueta}</dt>
                                <dd className="cifras">
                                    {formatoMoneda(m.monto)}
                                </dd>
                            </div>
                        ))}
                        {c.referencias.length > 0 && (
                            <p className="text-[13px] text-muted-foreground">
                                Referencia: {c.referencias.join(', ')}
                            </p>
                        )}
                    </dl>
                </div>
            )}
            <Confirmar
                abierto={cancelar}
                alCambiar={setCancelar}
                titulo={`¿Cancelar la venta ${venta?.folio ?? ''}?`}
                descripcion="Los artículos regresan al inventario y la venta sale del corte. Si se cobró en efectivo, devuelve el dinero al cliente."
                accion="Cancelar venta"
                peligro
                procesando={procesando}
                alConfirmar={() =>
                    venta &&
                    router.post(
                        urlsCaja.cancelarVenta(venta.id),
                        { motivo },
                        {
                            preserveScroll: true,
                            onStart: () => setProcesando(true),
                            onFinish: () => setProcesando(false),
                            onError: (e) => setError(e.motivo),
                            onSuccess: () => {
                                setCancelar(false);
                                setMotivo('');
                                alCerrar();
                            },
                        },
                    )
                }
            >
                <Campo etiqueta="Motivo" requerido error={error}>
                    {(p) => (
                        <input
                            {...p}
                            className={claseControl}
                            value={motivo}
                            onChange={(e) => setMotivo(e.target.value)}
                            maxLength={300}
                            placeholder="Talla equivocada, cobro duplicado…"
                        />
                    )}
                </Campo>
            </Confirmar>
        </PanelLateral>
    );
}
