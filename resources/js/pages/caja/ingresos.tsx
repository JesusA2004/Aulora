import { router } from '@inertiajs/react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { urlsCaja } from '@/components/caja/api';
import { Indicador } from '@/components/sistema/cifra';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { SelectorRangoFechas } from '@/components/sistema/selector-fecha';
import {
    formatoFecha,
    formatoMoneda,
    formatoMonedaCorta,
    formatoPorcentaje,
} from '@/lib/formato';

type Props = {
    rango: { desde: string; hasta: string };
    datos: {
        totales: {
            colegiaturas: string;
            ventas: string;
            total: string;
            num_pagos: number;
            num_ventas: number;
        };
        por_dia: { fecha: string; colegiaturas: string; ventas: string }[];
        por_metodo: {
            metodo: string;
            etiqueta: string;
            colegiaturas: string;
            ventas: string;
            total: string;
        }[];
    };
};

const SERIES = [
    {
        clave: 'colegiaturas',
        nombre: 'Colegiaturas y cuotas',
        color: 'var(--chart-1)',
    },
    {
        clave: 'ventas',
        nombre: 'Ventas de inventario',
        color: 'var(--chart-2)',
    },
] as const;

const diaCorto = new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'short',
});

export default function Ingresos({ rango, datos }: Props) {
    const t = datos.totales;
    const total = Number(t.total);
    const serie = datos.por_dia.map((d) => {
        const [a, m, dia] = d.fecha.split('-').map(Number);

        return {
            fecha: d.fecha,
            etiqueta: diaCorto.format(new Date(a, m - 1, dia)).replace('.', ''),
            colegiaturas: Number(d.colegiaturas),
            ventas: Number(d.ventas),
        };
    });
    const vacia = serie.every((d) => d.colegiaturas === 0 && d.ventas === 0);

    return (
        <>
            <EncabezadoPagina
                titulo="Ingresos"
                migas={[
                    { titulo: 'Caja', href: urlsCaja.caja },
                    { titulo: 'Ingresos' },
                ]}
                descripcion="Colegiaturas y cuotas por un lado, ventas de inventario por otro. Las colegiaturas incluyen las cobradas en caja y en Finanzas."
                acciones={
                    <SelectorRangoFechas
                        aria-label="Periodo"
                        className="w-64"
                        valor={rango}
                        alCambiar={(r) =>
                            r &&
                            router.get(
                                urlsCaja.ingresos,
                                { desde: r.desde, hasta: r.hasta },
                                {
                                    preserveState: true,
                                    preserveScroll: true,
                                    replace: true,
                                },
                            )
                        }
                    />
                }
            />

            <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
                <Indicador
                    etiqueta="Ingresos totales"
                    valor={total}
                    formato="moneda"
                    contexto={`${formatoFecha(rango.desde)} – ${formatoFecha(rango.hasta)}`}
                />
                <Indicador
                    etiqueta="Colegiaturas y cuotas"
                    valor={Number(t.colegiaturas)}
                    formato="moneda"
                    contexto={`${t.num_pagos} pagos${total > 0 ? ` · ${formatoPorcentaje(Number(t.colegiaturas) / total)}` : ''}`}
                />
                <Indicador
                    etiqueta="Ventas de inventario"
                    valor={Number(t.ventas)}
                    formato="moneda"
                    contexto={`${t.num_ventas} ventas${total > 0 ? ` · ${formatoPorcentaje(Number(t.ventas) / total)}` : ''}`}
                />
                <Indicador
                    etiqueta="Promedio diario"
                    valor={serie.length ? total / serie.length : 0}
                    formato="moneda"
                    contexto={`${serie.length} días`}
                />
            </div>

            <section className="mt-8 rounded-xl border border-border bg-surface p-5 shadow-xs">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-display text-[15px] font-bold">
                        Por día
                    </h2>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        {SERIES.map((s) => (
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
                    </div>
                </div>
                <div
                    className="relative h-72"
                    role="img"
                    aria-label="Ingresos por día, apilados por tipo"
                >
                    {vacia && (
                        <p className="absolute inset-0 z-10 grid place-items-center text-sm text-muted-foreground">
                            Sin ingresos en este periodo.
                        </p>
                    )}
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                            data={serie}
                            margin={{ top: 4, right: 4, bottom: 0, left: 0 }}
                            barCategoryGap="22%"
                        >
                            <CartesianGrid
                                vertical={false}
                                stroke="var(--border)"
                            />
                            <XAxis
                                dataKey="etiqueta"
                                tickLine={false}
                                axisLine={false}
                                tick={{
                                    fill: 'var(--muted-foreground)',
                                    fontSize: 11,
                                }}
                                interval="preserveStartEnd"
                                minTickGap={12}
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
                                content={({ active, payload }) => {
                                    const p = payload?.[0]?.payload as
                                        | (typeof serie)[number]
                                        | undefined;

                                    if (!active || !p) {
                                        return null;
                                    }

                                    return (
                                        <div className="rounded-lg border border-border bg-popover px-3 py-2 text-[13px] shadow-lg">
                                            <p className="mb-1 font-medium">
                                                {formatoFecha(p.fecha, 'larga')}
                                            </p>
                                            {SERIES.map((s) => (
                                                <p
                                                    key={s.clave}
                                                    className="flex items-center justify-between gap-6"
                                                >
                                                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                                                        <span
                                                            aria-hidden="true"
                                                            className="size-2 rounded-[2px]"
                                                            style={{
                                                                background:
                                                                    s.color,
                                                            }}
                                                        />
                                                        {s.nombre}
                                                    </span>
                                                    <span className="cifras">
                                                        {formatoMoneda(
                                                            p[s.clave],
                                                        )}
                                                    </span>
                                                </p>
                                            ))}
                                        </div>
                                    );
                                }}
                            />
                            {SERIES.map((s, i) => (
                                <Bar
                                    key={s.clave}
                                    dataKey={s.clave}
                                    name={s.nombre}
                                    stackId="ingresos"
                                    fill={s.color}
                                    radius={
                                        i === SERIES.length - 1
                                            ? [3, 3, 0, 0]
                                            : 0
                                    }
                                    maxBarSize={28}
                                    isAnimationActive={false}
                                />
                            ))}
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </section>

            <section className="mt-6 overflow-x-auto rounded-xl border border-border bg-surface shadow-xs">
                <table className="w-full min-w-[520px] text-sm">
                    <caption className="px-5 pt-4 pb-2 text-left font-display text-[15px] font-bold">
                        Por método de pago
                    </caption>
                    <thead>
                        <tr className="border-y border-border bg-muted/50 text-[12.5px] text-muted-foreground">
                            <th className="px-5 py-2 text-left font-medium">
                                Método
                            </th>
                            <th className="px-5 py-2 text-right font-medium">
                                Colegiaturas y cuotas
                            </th>
                            <th className="px-5 py-2 text-right font-medium">
                                Ventas
                            </th>
                            <th className="px-5 py-2 text-right font-medium">
                                Total
                            </th>
                        </tr>
                    </thead>
                    <tbody className="cifras">
                        {datos.por_metodo.length === 0 ? (
                            <tr>
                                <td
                                    colSpan={4}
                                    className="px-5 py-6 text-center text-muted-foreground"
                                >
                                    Sin ingresos en este periodo.
                                </td>
                            </tr>
                        ) : (
                            datos.por_metodo.map((m) => (
                                <tr
                                    key={m.metodo}
                                    className="border-b border-border/70 last:border-0"
                                >
                                    <td className="px-5 py-2.5">
                                        {m.etiqueta}
                                    </td>
                                    <td className="px-5 py-2.5 text-right">
                                        {formatoMoneda(m.colegiaturas)}
                                    </td>
                                    <td className="px-5 py-2.5 text-right">
                                        {formatoMoneda(m.ventas)}
                                    </td>
                                    <td className="px-5 py-2.5 text-right font-semibold">
                                        {formatoMoneda(m.total)}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </section>
        </>
    );
}
