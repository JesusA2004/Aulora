import {
    Bar,
    BarChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { formatoMoneda, formatoMonedaCorta } from '@/lib/formato';
import { cn } from '@/lib/utils';
import type { PuntoSerie } from './tipos';

const nombreMes = new Intl.DateTimeFormat('es-MX', { month: 'short' });
const nombreMesLargo = new Intl.DateTimeFormat('es-MX', {
    month: 'long',
    year: 'numeric',
});

function aFecha(mes: string) {
    const [a, m] = mes.split('-').map(Number);

    return new Date(a, m - 1, 1);
}

const etiquetaMes = (mes: string) =>
    nombreMes.format(aFecha(mes)).replace('.', '');

const SERIES = [
    {
        clave: 'recaudado',
        nombre: 'Colegiaturas y cuotas',
        color: 'var(--chart-1)',
    },
    {
        clave: 'ventas',
        nombre: 'Ventas de punto de venta',
        color: 'var(--chart-2)',
    },
] as const;

type Serie = (typeof SERIES)[number];

/**
 * Ingresos mensuales apilados por tipo: colegiaturas y cuotas (pagos) abajo,
 * ventas de punto de venta arriba. El mes en curso se marca como parcial.
 */
export function GraficaIngresos({
    serie,
    conVentas,
    alto = 260,
    className,
}: {
    serie: PuntoSerie[];
    conVentas: boolean;
    alto?: number;
    className?: string;
}) {
    const series: readonly Serie[] = conVentas ? SERIES : SERIES.slice(0, 1);
    const mesActual = serie.at(-1)?.mes;
    const datos = serie.map((p) => ({ ...p, etiqueta: etiquetaMes(p.mes) }));
    const vacia = serie.every((p) => p.recaudado === 0 && p.ventas === 0);

    return (
        <figure className={cn('min-w-0', className)}>
            {series.length > 1 && (
                <figcaption className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {series.map((s) => (
                        <span
                            key={s.clave}
                            className="inline-flex items-center gap-1.5"
                        >
                            <span
                                aria-hidden="true"
                                className="size-2.5 rounded-[3px]"
                                style={{ background: s.color }}
                            />
                            {s.nombre}
                        </span>
                    ))}
                </figcaption>
            )}
            <div
                style={{ height: alto }}
                className="relative -ml-2"
                aria-hidden="true"
            >
                {vacia && (
                    <p className="absolute inset-0 z-10 grid place-items-center text-sm text-muted-foreground">
                        Aún no hay ingresos en este periodo.
                    </p>
                )}
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                        data={datos}
                        margin={{ top: 4, right: 4, bottom: 0, left: 0 }}
                        barCategoryGap="28%"
                    >
                        <CartesianGrid
                            vertical={false}
                            stroke="var(--border)"
                            strokeDasharray="0"
                        />
                        <XAxis
                            dataKey="etiqueta"
                            tickLine={false}
                            axisLine={false}
                            tick={{
                                fill: 'var(--muted-foreground)',
                                fontSize: 12,
                            }}
                            interval="preserveStartEnd"
                            minTickGap={8}
                        />
                        <YAxis
                            tickLine={false}
                            axisLine={false}
                            width={56}
                            tick={{
                                fill: 'var(--muted-foreground)',
                                fontSize: 11,
                            }}
                            tickFormatter={(v: number) =>
                                v === 0 ? '0' : formatoMonedaCorta(v)
                            }
                        />
                        <Tooltip
                            cursor={{ fill: 'var(--accent)', opacity: 0.6 }}
                            content={(props) => (
                                <Detalle
                                    active={props.active}
                                    payload={
                                        props.payload as unknown as
                                            | { payload: PuntoSerie }[]
                                            | undefined
                                    }
                                    series={series}
                                    mesActual={mesActual}
                                />
                            )}
                        />
                        {series.map((s, i) => (
                            <Bar
                                key={s.clave}
                                dataKey={s.clave}
                                name={s.nombre}
                                stackId="ingresos"
                                fill={s.color}
                                maxBarSize={36}
                                stroke="var(--surface)"
                                strokeWidth={series.length > 1 ? 1 : 0}
                                radius={
                                    i === series.length - 1
                                        ? [4, 4, 0, 0]
                                        : [0, 0, 0, 0]
                                }
                                isAnimationActive={false}
                            />
                        ))}
                    </BarChart>
                </ResponsiveContainer>
            </div>
            {/* Tabla equivalente para lectores de pantalla. */}
            {/* sr-only en un div: las tablas ignoran width y desbordan en móvil. */}
            <div className="sr-only">
                <table>
                    <caption>Ingresos por mes</caption>
                    <thead>
                        <tr>
                            <th scope="col">Mes</th>
                            {series.map((s) => (
                                <th key={s.clave} scope="col">
                                    {s.nombre}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {serie.map((p) => (
                            <tr key={p.mes}>
                                <th scope="row">
                                    {nombreMesLargo.format(aFecha(p.mes))}
                                </th>
                                {series.map((s) => (
                                    <td key={s.clave}>
                                        {formatoMoneda(p[s.clave])}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </figure>
    );
}

function Detalle({
    active,
    payload,
    series,
    mesActual,
}: {
    active?: boolean;
    payload?: readonly { payload: PuntoSerie }[];
    series: readonly Serie[];
    mesActual?: string;
}) {
    if (!active || !payload?.length) {
        return null;
    }

    const punto = payload[0].payload;
    const total = series.reduce((suma, s) => suma + punto[s.clave], 0);

    return (
        <div className="min-w-48 rounded-lg border border-border bg-popover px-3 py-2.5 text-xs text-popover-foreground shadow-lg">
            <p className="mb-1.5 font-medium capitalize">
                {nombreMesLargo.format(aFecha(punto.mes))}
                {punto.mes === mesActual && (
                    <span className="font-normal text-muted-foreground">
                        {' '}
                        (en curso)
                    </span>
                )}
            </p>
            <dl className="grid gap-1">
                {series.map((s) => (
                    <div
                        key={s.clave}
                        className="flex items-center justify-between gap-4"
                    >
                        <dt className="flex items-center gap-1.5 text-muted-foreground">
                            <span
                                aria-hidden="true"
                                className="size-2 rounded-[2px]"
                                style={{ background: s.color }}
                            />
                            {s.nombre}
                        </dt>
                        <dd className="cifras font-medium">
                            {formatoMoneda(punto[s.clave])}
                        </dd>
                    </div>
                ))}
                {series.length > 1 && (
                    <div className="mt-1 flex justify-between gap-4 border-t border-border pt-1">
                        <dt className="text-muted-foreground">Total</dt>
                        <dd className="cifras font-semibold">
                            {formatoMoneda(total)}
                        </dd>
                    </div>
                )}
                {punto.emitido > 0 && (
                    <div className="flex justify-between gap-4 text-muted-foreground">
                        <dt>Emitido en cargos</dt>
                        <dd className="cifras">
                            {formatoMoneda(punto.emitido)}
                        </dd>
                    </div>
                )}
            </dl>
        </div>
    );
}
