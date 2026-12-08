import { Link } from '@inertiajs/react';
import { Ban, Download, Plus, Printer, Receipt } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { DetallePago } from '@/components/finanzas/detalle-pago';
import { imprimirFichas } from '@/components/finanzas/fichas';
import type { CargoFila, PagoFila } from '@/components/finanzas/tipos';
import { urlFichaPago } from '@/components/finanzas/tipos';
import { CifraAnimada } from '@/components/sistema/cifra';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado, tonoPorEstado } from '@/components/sistema/estado';
import { TablaDatos } from '@/components/sistema/tabla-datos';
import type { ColumnDef } from '@/components/sistema/tabla-datos';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import { formatoFecha, formatoMoneda } from '@/lib/formato';
import { usePermisos } from '@/lib/permisos';
import { cn } from '@/lib/utils';
import { cobranza } from '@/routes/finanzas';
import { pdf } from '@/routes/finanzas/estado-cuenta';
import { index as pagosIndex } from '@/routes/finanzas/pagos';

type Movimiento = {
    tipo: 'cargo' | 'cargo_cancelado' | 'pago' | 'pago_cancelado';
    fecha: string;
    descripcion: string;
    importe: string;
    detalle: string | null;
    saldo: string;
    pago_id?: number;
};

type Props = {
    alumno: {
        id: number;
        nombre: string;
        matricula: string;
        estatus: string;
        estatus_etiqueta: string;
        grupo: string | null;
        responsable: string | null;
    };
    resumen: {
        cargado: string;
        descuentos: string;
        recargos: string;
        pagado: string;
        saldo: string;
        vencido: string;
    };
    cargos: CargoFila[];
    pagos: (Omit<PagoFila, 'alumno'> & {
        aplicaciones: { cargo: string | null; monto: string }[];
    })[];
    movimientos: Movimiento[];
};

export default function EstadoCuenta({
    alumno,
    resumen,
    cargos,
    movimientos,
}: Props) {
    const { puede } = usePermisos();
    const [pagoAbierto, setPagoAbierto] = useState<number | null>(null);
    const vencido = Number(resumen.vencido);

    const columnas = useMemo<ColumnDef<CargoFila>[]>(
        () => [
            {
                accessorKey: 'descripcion',
                header: 'Concepto',
                meta: { etiqueta: 'Concepto', fija: true },
                cell: ({ row }) => (
                    <div className="max-w-[16rem] min-w-0">
                        <span
                            className={cn(
                                'block truncate font-medium',
                                row.original.estado === 'cancelado' &&
                                    'text-muted-foreground line-through',
                            )}
                        >
                            {row.original.descripcion}
                        </span>
                        {row.original.motivo_cancelacion && (
                            <span className="block truncate text-xs text-muted-foreground">
                                {row.original.motivo_cancelacion}
                            </span>
                        )}
                    </div>
                ),
            },
            {
                accessorKey: 'vence_en',
                header: 'Vence',
                meta: { etiqueta: 'Vence' },
                cell: ({ row }) => (
                    <span className="whitespace-nowrap text-muted-foreground">
                        {formatoFecha(row.original.vence_en)}
                    </span>
                ),
            },
            {
                accessorKey: 'total',
                header: 'Total',
                meta: { numerica: true, etiqueta: 'Total' },
                cell: ({ row }) => (
                    <span>
                        {formatoMoneda(row.original.total)}
                        {Number(row.original.descuento) > 0 && (
                            <span className="block text-xs text-success">
                                beca −{formatoMoneda(row.original.descuento)}
                            </span>
                        )}
                        {Number(row.original.recargo) > 0 && (
                            <span className="block text-xs text-danger">
                                recargo {formatoMoneda(row.original.recargo)}
                            </span>
                        )}
                    </span>
                ),
            },
            {
                accessorKey: 'pagado',
                header: 'Pagado',
                meta: { numerica: true, etiqueta: 'Pagado' },
                cell: ({ row }) => formatoMoneda(row.original.pagado),
            },
            {
                accessorKey: 'saldo',
                header: 'Saldo',
                meta: { numerica: true, etiqueta: 'Saldo', fija: true },
                cell: ({ row }) => (
                    <span className="font-semibold">
                        {formatoMoneda(row.original.saldo)}
                    </span>
                ),
            },
            {
                accessorKey: 'estado',
                header: 'Estado',
                meta: { etiqueta: 'Estado' },
                cell: ({ row }) => (
                    <Estado tono={tonoPorEstado[row.original.estado]}>
                        {row.original.estado_etiqueta}
                    </Estado>
                ),
            },
            {
                id: 'ficha',
                enableSorting: false,
                header: () => <span className="sr-only">Ficha de pago</span>,
                meta: { fija: true, className: 'w-px' },
                cell: ({ row }) =>
                    Number(row.original.saldo) > 0 &&
                    row.original.estado !== 'cancelado' && (
                        <Button asChild size="sm" variant="ghost">
                            <a
                                href={urlFichaPago(row.original.id)}
                                target="_blank"
                                rel="noopener"
                                title="Ficha de pago"
                            >
                                <Receipt aria-hidden="true" />
                                <span className="hidden xl:inline">
                                    Ficha de pago
                                </span>
                                <span className="sr-only xl:hidden">
                                    Ficha de pago
                                </span>
                            </a>
                        </Button>
                    ),
            },
        ],
        [],
    );

    return (
        <>
            <EncabezadoPagina
                titulo={alumno.nombre}
                migas={[
                    { titulo: 'Finanzas', href: cobranza.url() },
                    { titulo: 'Estado de cuenta' },
                ]}
                descripcion={
                    <>
                        Matrícula {alumno.matricula}
                        {alumno.grupo ? ` — ${alumno.grupo}` : ''}
                        {alumno.responsable
                            ? `. Responsable de pago: ${alumno.responsable}`
                            : ''}
                        {alumno.estatus !== 'activo' && (
                            <Estado
                                tono={tonoPorEstado[alumno.estatus] ?? 'neutro'}
                                className="ml-2 align-middle"
                            >
                                {alumno.estatus_etiqueta}
                            </Estado>
                        )}
                    </>
                }
                acciones={
                    <>
                        <Button asChild variant="outline">
                            <a
                                href={pdf.url(alumno.id)}
                                target="_blank"
                                rel="noopener"
                            >
                                <Download aria-hidden="true" />
                                Descargar PDF
                            </a>
                        </Button>
                        {puede('finanzas.cobrar') &&
                            Number(resumen.saldo) > 0 && (
                                <Button asChild>
                                    <Link
                                        href={pagosIndex.url({
                                            query: { alumno: alumno.id },
                                        })}
                                    >
                                        <Plus aria-hidden="true" />
                                        Registrar pago
                                    </Link>
                                </Button>
                            )}
                    </>
                }
            />

            {/* La cuenta como una suma: lo cargado menos becas, más recargos, menos lo pagado. */}
            <section
                aria-label="Resumen de la cuenta"
                className="flex flex-wrap items-end gap-x-8 gap-y-5 border-b border-border pb-7"
            >
                <div className="mr-4">
                    <p className="text-[13px] text-muted-foreground">
                        Saldo pendiente
                    </p>
                    <p className="mt-1 font-display text-[2.6rem] leading-none font-extrabold tracking-tight">
                        <CifraAnimada
                            valor={Number(resumen.saldo)}
                            formato="moneda"
                        />
                    </p>
                    <p
                        className={cn(
                            'mt-2 text-xs',
                            vencido > 0
                                ? 'font-medium text-danger'
                                : 'text-success',
                        )}
                    >
                        {vencido > 0
                            ? `${formatoMoneda(vencido)} vencido`
                            : 'Al corriente'}
                    </p>
                </div>
                <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:flex sm:items-end sm:gap-x-4">
                    <Termino etiqueta="Cargos" valor={resumen.cargado} />
                    <Operador>−</Operador>
                    <Termino
                        etiqueta="Becas y descuentos"
                        valor={resumen.descuentos}
                    />
                    <Operador>+</Operador>
                    <Termino etiqueta="Recargos" valor={resumen.recargos} />
                    <Operador>−</Operador>
                    <Termino etiqueta="Pagado" valor={resumen.pagado} />
                </dl>
            </section>

            <div className="grid gap-x-10 gap-y-8 pt-7 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
                <section aria-labelledby="titulo-cargos" className="min-w-0">
                    <h2
                        id="titulo-cargos"
                        className="mb-3 font-display text-[15px] font-semibold"
                    >
                        Cargos
                    </h2>
                    <TablaDatos
                        columnas={columnas}
                        datos={cargos}
                        idFila={(c) => String(c.id)}
                        seleccionable
                        columnasConfigurables={false}
                        accionesMasivas={(filas, limpiar) => (
                            <button
                                type="button"
                                className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium hover:bg-primary-foreground/10"
                                onClick={async () => {
                                    const ids = filas
                                        .filter(
                                            (f) =>
                                                Number(f.saldo) > 0 &&
                                                f.estado !== 'cancelado',
                                        )
                                        .map((f) => f.id);

                                    if (ids.length === 0) {
                                        toast.info(
                                            'Los cargos elegidos no tienen saldo pendiente',
                                        );
                                    } else if (await imprimirFichas(ids)) {
                                        limpiar();
                                    } else {
                                        toast.error(
                                            'No se pudieron generar las fichas. Intenta de nuevo.',
                                        );
                                    }
                                }}
                            >
                                <Printer
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Imprimir fichas
                            </button>
                        )}
                        vacio={
                            <Vacio
                                icono={Receipt}
                                titulo="Sin cargos"
                                descripcion="Este alumno no tiene cargos registrados."
                                compacto
                            />
                        }
                    />
                </section>

                <section
                    aria-labelledby="titulo-movimientos"
                    className="min-w-0"
                >
                    <h2
                        id="titulo-movimientos"
                        className="mb-3 font-display text-[15px] font-semibold"
                    >
                        Movimientos
                    </h2>
                    {movimientos.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            Sin movimientos.
                        </p>
                    ) : (
                        <ol className="relative ml-2 border-l border-border">
                            {movimientos.map((m, i) => (
                                <EventoLinea
                                    key={i}
                                    movimiento={m}
                                    alAbrirPago={setPagoAbierto}
                                />
                            ))}
                        </ol>
                    )}
                </section>
            </div>

            <DetallePago
                pagoId={pagoAbierto}
                alCerrar={() => setPagoAbierto(null)}
            />
        </>
    );
}

function Termino({ etiqueta, valor }: { etiqueta: string; valor: string }) {
    return (
        <div>
            <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
            <dd className="cifras mt-0.5 font-semibold">
                {formatoMoneda(valor)}
            </dd>
        </div>
    );
}

function Operador({ children }: { children: React.ReactNode }) {
    return (
        <span
            aria-hidden="true"
            className="hidden pb-0.5 text-lg text-muted-foreground/70 sm:block"
        >
            {children}
        </span>
    );
}

function EventoLinea({
    movimiento: m,
    alAbrirPago,
}: {
    movimiento: Movimiento;
    alAbrirPago: (id: number) => void;
}) {
    const esPago = m.tipo === 'pago' || m.tipo === 'pago_cancelado';
    const cancelado = m.tipo.endsWith('cancelado');
    const contenido = (
        <>
            <span
                aria-hidden="true"
                className={cn(
                    'absolute top-3.5 -left-[5px] size-2.5 rounded-full border-2 border-surface',
                    cancelado
                        ? 'bg-border-strong'
                        : esPago
                          ? 'bg-success'
                          : 'bg-primary',
                )}
            />
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p
                        className={cn(
                            'truncate text-sm font-medium',
                            cancelado && 'text-muted-foreground line-through',
                        )}
                    >
                        {m.descripcion}
                    </p>
                    <p className="text-xs text-muted-foreground">
                        {formatoFecha(m.fecha)}
                        {m.detalle ? ` — ${m.detalle}` : ''}
                    </p>
                </div>
                <div className="shrink-0 text-right">
                    <p
                        className={cn(
                            'cifras text-sm font-semibold',
                            esPago && !cancelado && 'text-success',
                            cancelado && 'text-muted-foreground line-through',
                        )}
                    >
                        {esPago ? '−' : '+'}
                        {formatoMoneda(m.importe)}
                    </p>
                    {!cancelado && (
                        <p className="cifras text-xs text-muted-foreground">
                            saldo {formatoMoneda(m.saldo)}
                        </p>
                    )}
                    {cancelado && (
                        <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <Ban className="size-3" aria-hidden="true" />{' '}
                            cancelado
                        </p>
                    )}
                </div>
            </div>
        </>
    );

    return (
        <li className="relative pb-1 pl-5">
            {esPago && m.pago_id ? (
                <button
                    type="button"
                    onClick={() => alAbrirPago(m.pago_id!)}
                    className="block w-full rounded-lg px-2 py-2 text-left transition-colors hover:bg-accent/60"
                >
                    {contenido}
                </button>
            ) : (
                <div className="px-2 py-2">{contenido}</div>
            )}
        </li>
    );
}
