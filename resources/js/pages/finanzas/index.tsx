import { Link, router } from '@inertiajs/react';
import { HandCoins, Plus } from 'lucide-react';
import { useMemo } from 'react';
import { CarteraAntiguedad } from '@/components/finanzas/cartera-antiguedad';
import { GraficaIngresos } from '@/components/finanzas/grafica-ingresos';
import type {
    Cartera,
    Corriente,
    Proximos,
    PuntoSerie,
    Recaudacion,
    Ventas,
} from '@/components/finanzas/tipos';
import { ProximosVencimientos } from '@/components/tablero/proximos-vencimientos';
import { BusquedaServidor } from '@/components/sistema/busqueda';
import { CifraAnimada } from '@/components/sistema/cifra';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Paginacion } from '@/components/sistema/paginacion';
import { TablaDatos } from '@/components/sistema/tabla-datos';
import type { ColumnDef } from '@/components/sistema/tabla-datos';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import {
    formatoFecha,
    formatoMoneda,
    formatoNumero,
    formatoPorcentaje,
} from '@/lib/formato';
import { usePermisos } from '@/lib/permisos';
import { cn } from '@/lib/utils';
import { show as estadoCuenta } from '@/routes/finanzas/estado-cuenta';
import { index as pagosIndex } from '@/routes/finanzas/pagos';
import type { Paginado } from '@/types/ui';

type Deudor = {
    alumno: {
        id: number;
        nombre: string;
        matricula: string | null;
        grupo: string | null;
    };
    saldo: number;
    cargos: number;
    desde: string;
    dias: number;
};

type Props = {
    mes: {
        inicio: string;
        colegiaturas: Recaudacion;
        ventas: Ventas;
        anterior: Recaudacion;
        ventasAnterior: Ventas;
        emision: { emitido: string; cobrado: string; cargos: number };
    };
    cartera: Cartera;
    corriente: Corriente;
    serie: PuntoSerie[];
    proximos: Proximos;
    hayVentas: boolean;
    deudores: Paginado<Deudor>;
    filtros: { buscar: string };
};

const nombreMes = new Intl.DateTimeFormat('es-MX', { month: 'long' });

export default function Cobranza({
    mes,
    cartera,
    corriente,
    serie,
    proximos,
    hayVentas,
    deudores,
    filtros,
}: Props) {
    const { puede } = usePermisos();
    const [a, m] = mes.inicio.split('-').map(Number);
    const mesNombre = nombreMes.format(new Date(a, m - 1, 1));

    const ingresos = Number(mes.colegiaturas.total) + Number(mes.ventas.total);
    const ingresosAnterior =
        Number(mes.anterior.total) + Number(mes.ventasAnterior.total);
    const variacion =
        ingresosAnterior > 0
            ? (ingresos - ingresosAnterior) / ingresosAnterior
            : null;
    const emitido = Number(mes.emision.emitido);
    const cobrado = Number(mes.emision.cobrado);
    const avanceCobro = emitido > 0 ? Math.min(1, cobrado / emitido) : 0;
    const porcentajeCorriente =
        corriente.activos > 0 ? corriente.alCorriente / corriente.activos : 0;

    const columnas = useMemo<ColumnDef<Deudor>[]>(
        () => [
            {
                id: 'alumno',
                header: 'Alumno',
                meta: { etiqueta: 'Alumno', fija: true },
                cell: ({ row }) => (
                    <div className="max-w-[18rem] min-w-0">
                        <span className="block truncate font-medium">
                            {row.original.alumno.nombre}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                            {row.original.alumno.matricula}
                            {row.original.alumno.grupo
                                ? ` — ${row.original.alumno.grupo}`
                                : ''}
                        </span>
                    </div>
                ),
            },
            {
                accessorKey: 'cargos',
                header: 'Cargos vencidos',
                meta: { numerica: true, etiqueta: 'Cargos vencidos' },
            },
            {
                accessorKey: 'dias',
                header: 'Atraso',
                meta: { etiqueta: 'Atraso' },
                cell: ({ row }) => (
                    <span
                        className={cn(
                            'whitespace-nowrap',
                            row.original.dias > 60
                                ? 'font-medium text-danger'
                                : 'text-muted-foreground',
                        )}
                    >
                        {formatoNumero(row.original.dias)} días
                        <span className="hidden text-xs text-muted-foreground xl:inline">
                            {' '}
                            desde {formatoFecha(row.original.desde)}
                        </span>
                    </span>
                ),
            },
            {
                accessorKey: 'saldo',
                header: 'Saldo vencido',
                meta: { numerica: true, etiqueta: 'Saldo vencido', fija: true },
                cell: ({ row }) => (
                    <span className="font-semibold">
                        {formatoMoneda(row.original.saldo)}
                    </span>
                ),
            },
            {
                id: 'acciones',
                header: () => <span className="sr-only">Acciones</span>,
                enableSorting: false,
                meta: { fija: true, className: 'w-px' },
                cell: ({ row }) =>
                    puede('finanzas.cobrar') && (
                        <Button
                            asChild
                            size="sm"
                            variant="ghost"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <Link
                                href={pagosIndex.url({
                                    query: { alumno: row.original.alumno.id },
                                })}
                            >
                                Cobrar
                            </Link>
                        </Button>
                    ),
            },
        ],
        [puede],
    );

    return (
        <>
            <EncabezadoPagina
                titulo="Cobranza"
                descripcion={`Ingresos de ${mesNombre}, cartera vencida y alumnos con adeudo.`}
                acciones={
                    puede('finanzas.cobrar') && (
                        <Button asChild>
                            <Link
                                href={pagosIndex.url({
                                    query: { registrar: 1 },
                                })}
                            >
                                <Plus aria-hidden="true" />
                                Registrar pago
                            </Link>
                        </Button>
                    )
                }
            />

            {/* Mes en curso: tres lecturas separadas por líneas, no tarjetas. */}
            <section
                aria-label={`Resumen de ${mesNombre}`}
                className="grid gap-y-6 border-b border-border pb-7 md:grid-cols-[1.4fr_1fr_1fr] md:divide-x md:divide-border"
            >
                <div className="md:pr-8">
                    <p className="text-[13px] text-muted-foreground">
                        Ingresos de {mesNombre}
                    </p>
                    <p className="mt-1 font-display text-[2.4rem] leading-none font-extrabold tracking-tight">
                        <CifraAnimada valor={ingresos} formato="moneda" />
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">
                        {variacion !== null ? (
                            <span
                                className={cn(
                                    'font-medium',
                                    variacion >= 0
                                        ? 'text-success'
                                        : 'text-danger',
                                )}
                            >
                                {variacion >= 0 ? '+' : ''}
                                {formatoPorcentaje(variacion)}
                            </span>
                        ) : (
                            <span>Sin ingresos</span>
                        )}{' '}
                        frente al mismo tramo del mes anterior (
                        {formatoMoneda(ingresosAnterior)})
                    </p>
                    <dl className="mt-4 grid max-w-md gap-1.5 text-sm">
                        <div className="flex items-center justify-between gap-3">
                            <dt className="flex items-center gap-2 text-muted-foreground">
                                <span
                                    aria-hidden="true"
                                    className="size-2.5 rounded-[3px] bg-chart-1"
                                />
                                Colegiaturas y cuotas
                                <span className="text-xs">
                                    ({formatoNumero(mes.colegiaturas.pagos)}{' '}
                                    pagos)
                                </span>
                            </dt>
                            <dd className="cifras font-semibold">
                                {formatoMoneda(mes.colegiaturas.total)}
                            </dd>
                        </div>
                        {hayVentas && (
                            <div className="flex items-center justify-between gap-3">
                                <dt className="flex items-center gap-2 text-muted-foreground">
                                    <span
                                        aria-hidden="true"
                                        className="size-2.5 rounded-[3px] bg-chart-2"
                                    />
                                    Ventas de punto de venta
                                    <span className="text-xs">
                                        ({formatoNumero(mes.ventas.ventas)})
                                    </span>
                                </dt>
                                <dd className="cifras font-semibold">
                                    {formatoMoneda(mes.ventas.total)}
                                </dd>
                            </div>
                        )}
                    </dl>
                </div>

                <div className="md:px-8">
                    <p className="text-[13px] text-muted-foreground">
                        Cobrado de lo que vence en {mesNombre}
                    </p>
                    <p className="mt-1 font-display text-[1.9rem] leading-none font-bold tracking-tight">
                        <CifraAnimada
                            valor={avanceCobro}
                            formato="porcentaje"
                        />
                    </p>
                    <div
                        className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(avanceCobro * 100)}
                        aria-label="Avance de cobro del mes"
                    >
                        <div
                            className="h-full rounded-full bg-primary transition-[width] duration-500"
                            style={{ width: `${avanceCobro * 100}%` }}
                        />
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                        {formatoMoneda(cobrado)} de {formatoMoneda(emitido)} en{' '}
                        {formatoNumero(mes.emision.cargos)} cargos
                    </p>
                </div>

                <div className="md:pl-8">
                    <p className="text-[13px] text-muted-foreground">
                        Alumnos al corriente
                    </p>
                    <p className="mt-1 font-display text-[1.9rem] leading-none font-bold tracking-tight">
                        <CifraAnimada
                            valor={porcentajeCorriente}
                            formato="porcentaje"
                        />
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">
                        {formatoNumero(corriente.alCorriente)} de{' '}
                        {formatoNumero(corriente.activos)} activos;{' '}
                        <span
                            className={
                                corriente.conAdeudo > 0
                                    ? 'font-medium text-foreground'
                                    : undefined
                            }
                        >
                            {formatoNumero(corriente.conAdeudo)} con saldo
                            vencido
                        </span>
                    </p>
                </div>
            </section>

            <div className="grid gap-x-10 gap-y-8 py-7 lg:grid-cols-5">
                <section
                    className="min-w-0 lg:col-span-3"
                    aria-labelledby="titulo-tendencia"
                >
                    <h2
                        id="titulo-tendencia"
                        className="mb-1 font-display text-[15px] font-semibold"
                    >
                        Ingresos de los últimos 12 meses
                    </h2>
                    <p className="mb-4 text-xs text-muted-foreground">
                        Pagos vigentes por fecha de pago
                        {hayVentas ? ' y ventas completadas' : ''}.
                    </p>
                    <GraficaIngresos
                        serie={serie}
                        conVentas={hayVentas}
                        alto={280}
                    />
                </section>

                <section
                    className="min-w-0 lg:col-span-2"
                    aria-labelledby="titulo-cartera"
                >
                    <h2
                        id="titulo-cartera"
                        className="mb-3 font-display text-[15px] font-semibold"
                    >
                        Cartera vencida por antigüedad
                    </h2>
                    <CarteraAntiguedad cartera={cartera} compacta />
                    <div className="mt-7 border-t border-border pt-5">
                        <h3 className="mb-3 text-[13px] font-medium">
                            Vence en los próximos 14 días
                        </h3>
                        <ProximosVencimientos proximos={proximos} />
                    </div>
                </section>
            </div>

            <section aria-labelledby="titulo-deudores">
                <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                    <div>
                        <h2
                            id="titulo-deudores"
                            className="font-display text-[15px] font-semibold"
                        >
                            Alumnos con adeudo vencido
                        </h2>
                        <p className="text-xs text-muted-foreground">
                            Ordenados por saldo vencido. Abre uno para ver su
                            estado de cuenta.
                        </p>
                    </div>
                </div>
                <TablaDatos
                    columnas={columnas}
                    datos={deudores.data}
                    idFila={(d) => String(d.alumno.id)}
                    alSeleccionarFila={(d) =>
                        router.visit(estadoCuenta.url(d.alumno.id))
                    }
                    columnasConfigurables={false}
                    herramientas={
                        <BusquedaServidor
                            valorInicial={filtros.buscar}
                            marcador="Buscar alumno con adeudo"
                            soloProps={['deudores', 'filtros']}
                        />
                    }
                    vacio={
                        <Vacio
                            icono={HandCoins}
                            titulo={
                                filtros.buscar
                                    ? 'Ningún alumno con adeudo coincide'
                                    : 'Nadie tiene saldo vencido'
                            }
                            descripcion={
                                filtros.buscar
                                    ? 'Prueba con otro nombre o matrícula.'
                                    : 'Todos los alumnos están al corriente con sus pagos.'
                            }
                            compacto
                        />
                    }
                />
                <Paginacion pagina={deudores} />
            </section>
        </>
    );
}
