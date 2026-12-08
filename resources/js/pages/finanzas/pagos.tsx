import { Link } from '@inertiajs/react';
import { Banknote, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { DetallePago } from '@/components/finanzas/detalle-pago';
import { cambiarFiltros } from '@/components/finanzas/filtros';
import { RegistrarPago } from '@/components/finanzas/registrar-pago';
import type { PagoFila } from '@/components/finanzas/tipos';
import {
    BusquedaServidor,
    FiltroSegmentado,
} from '@/components/sistema/busqueda';
import { CifraAnimada } from '@/components/sistema/cifra';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado } from '@/components/sistema/estado';
import { Paginacion } from '@/components/sistema/paginacion';
import { Selector } from '@/components/sistema/selector';
import { SelectorRangoFechas } from '@/components/sistema/selector-fecha';
import { TablaDatos } from '@/components/sistema/tabla-datos';
import type { ColumnDef } from '@/components/sistema/tabla-datos';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import { formatoFechaHora, formatoMoneda, formatoNumero } from '@/lib/formato';
import { usePermisos } from '@/lib/permisos';
import { cobranza } from '@/routes/finanzas';
import { show as estadoCuenta } from '@/routes/finanzas/estado-cuenta';
import type { OpcionCatalogo, Paginado } from '@/types/ui';

type Props = {
    pagos: Paginado<PagoFila>;
    filtros: {
        buscar: string;
        metodo: string;
        estado: string;
        desde: string | null;
        hasta: string | null;
    };
    totales: { total: number; pagos: number };
    metodos: OpcionCatalogo[];
    alumnoInicial: number | null;
};

export default function Pagos({
    pagos,
    filtros,
    totales,
    metodos,
    alumnoInicial,
}: Props) {
    const { puede } = usePermisos();
    const [registrando, setRegistrando] = useState(false);
    const [detalle, setDetalle] = useState<number | null>(null);

    // ?alumno=ID o ?registrar=1 abren el formulario directamente (accesos rápidos, estado de cuenta).
    useEffect(() => {
        const parametros = new URLSearchParams(window.location.search);

        if (
            puede('finanzas.cobrar') &&
            (alumnoInicial || parametros.get('registrar') === '1')
        ) {
            setRegistrando(true);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const columnas = useMemo<ColumnDef<PagoFila>[]>(
        () => [
            {
                accessorKey: 'folio',
                header: 'Folio',
                meta: { etiqueta: 'Folio', fija: true },
                cell: ({ row }) => (
                    <span className="cifras font-medium">
                        {row.original.folio}
                    </span>
                ),
            },
            {
                id: 'alumno',
                header: 'Alumno',
                meta: { etiqueta: 'Alumno', fija: true },
                cell: ({ row }) => (
                    <div className="max-w-[16rem] min-w-0">
                        <Link
                            href={estadoCuenta.url(row.original.alumno.id)}
                            onClick={(e) => e.stopPropagation()}
                            className="block truncate font-medium hover:underline"
                        >
                            {row.original.alumno.nombre}
                        </Link>
                        <span className="block truncate text-xs text-muted-foreground">
                            {row.original.alumno.matricula}
                        </span>
                    </div>
                ),
            },
            {
                accessorKey: 'pagado_en',
                header: 'Fecha',
                meta: { etiqueta: 'Fecha' },
                cell: ({ row }) => (
                    <span className="whitespace-nowrap text-muted-foreground">
                        {formatoFechaHora(row.original.pagado_en)}
                    </span>
                ),
            },
            {
                accessorKey: 'metodo_etiqueta',
                header: 'Método',
                meta: { etiqueta: 'Método' },
            },
            {
                accessorKey: 'referencia',
                header: 'Referencia',
                meta: { etiqueta: 'Referencia' },
                cell: ({ row }) => (
                    <span className="text-muted-foreground">
                        {row.original.referencia ?? '—'}
                    </span>
                ),
            },
            {
                accessorKey: 'registrado_por',
                header: 'Registró',
                meta: { etiqueta: 'Registró' },
                cell: ({ row }) => (
                    <span className="text-muted-foreground">
                        {row.original.registrado_por ?? '—'}
                    </span>
                ),
            },
            {
                accessorKey: 'monto',
                header: 'Importe',
                meta: { numerica: true, etiqueta: 'Importe', fija: true },
                cell: ({ row }) =>
                    row.original.cancelado ? (
                        <span className="inline-flex items-center gap-2">
                            <Estado tono="neutro">Cancelado</Estado>
                            <span className="text-muted-foreground line-through">
                                {formatoMoneda(row.original.monto)}
                            </span>
                        </span>
                    ) : (
                        <span className="font-semibold">
                            {formatoMoneda(row.original.monto)}
                        </span>
                    ),
            },
        ],
        [],
    );

    const metodoOpciones = [
        { valor: '', etiqueta: 'Todos los métodos' },
        ...metodos,
    ];

    return (
        <>
            <EncabezadoPagina
                titulo="Pagos"
                migas={[
                    { titulo: 'Finanzas', href: cobranza.url() },
                    { titulo: 'Pagos' },
                ]}
                descripcion="Pagos recibidos, sus recibos y cancelaciones."
                acciones={
                    puede('finanzas.cobrar') && (
                        <Button onClick={() => setRegistrando(true)}>
                            <Plus aria-hidden="true" />
                            Registrar pago
                        </Button>
                    )
                }
            />

            <div className="mb-4 flex flex-wrap items-baseline gap-x-6 gap-y-1">
                <p className="font-display text-[1.6rem] font-bold tracking-tight">
                    <CifraAnimada valor={totales.total} formato="moneda" />
                </p>
                <p className="text-sm text-muted-foreground">
                    {formatoNumero(totales.pagos)}{' '}
                    {totales.pagos === 1 ? 'pago vigente' : 'pagos vigentes'}{' '}
                    con estos filtros
                </p>
            </div>

            <TablaDatos
                columnas={columnas}
                datos={pagos.data}
                idFila={(p) => String(p.id)}
                alSeleccionarFila={(p) => setDetalle(p.id)}
                filaActiva={detalle !== null ? String(detalle) : null}
                claveAlmacen="finanzas-pagos"
                visibilidadInicial={{
                    referencia: false,
                    registrado_por: false,
                }}
                herramientas={
                    <>
                        <BusquedaServidor
                            valorInicial={filtros.buscar}
                            marcador="Folio, alumno o referencia"
                            className="sm:max-w-64"
                        />
                        <FiltroSegmentado
                            parametro="estado"
                            valor={filtros.estado}
                            opciones={[
                                { valor: '', etiqueta: 'Todos' },
                                { valor: 'vigentes', etiqueta: 'Vigentes' },
                                { valor: 'cancelados', etiqueta: 'Cancelados' },
                            ]}
                        />
                        <Selector
                            aria-label="Método de pago"
                            opciones={metodoOpciones}
                            valor={filtros.metodo}
                            alCambiar={(v) =>
                                cambiarFiltros({ metodo: v ? String(v) : null })
                            }
                            className="w-full sm:w-48 [&_input]:h-8"
                        />
                        <SelectorRangoFechas
                            aria-label="Periodo"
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
                                    desde: r?.desde,
                                    hasta: r?.hasta,
                                })
                            }
                            className="w-full sm:w-64"
                        />
                    </>
                }
                vacio={
                    <Vacio
                        icono={Banknote}
                        titulo="No hay pagos con estos filtros"
                        descripcion="Cambia la búsqueda o el periodo, o registra un pago nuevo."
                        accion={
                            puede('finanzas.cobrar') && (
                                <Button
                                    size="sm"
                                    onClick={() => setRegistrando(true)}
                                >
                                    Registrar pago
                                </Button>
                            )
                        }
                    />
                }
            />
            <Paginacion pagina={pagos} />

            {puede('finanzas.cobrar') && (
                <RegistrarPago
                    abierto={registrando}
                    alCambiar={setRegistrando}
                    metodos={metodos}
                    alumnoInicial={alumnoInicial}
                />
            )}
            <DetallePago pagoId={detalle} alCerrar={() => setDetalle(null)} />
        </>
    );
}
