import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    LabelList,
    Line,
    LineChart,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import {
    formatoMoneda,
    formatoMonedaCorta,
    formatoNumero,
} from '@/lib/formato';
import type { GraficaResultado } from './tipos';

const TINTA = 'var(--foreground)';
const TENUE = 'var(--muted-foreground)';
const REJILLA = 'var(--border)';

/**
 * Vista previa interactiva de la gráfica (el PDF usa el SVG equivalente que
 * dibuja el servidor con los mismos datos). Texto en tinta, nunca en el color
 * de la serie; tooltip al pasar el cursor.
 */
export function GraficaPrevia({
    grafica,
    acento,
    paleta,
}: {
    grafica: GraficaResultado;
    acento: string;
    paleta: string[];
}) {
    const cifra = (v: number) =>
        grafica.moneda ? formatoMoneda(v) : formatoNumero(v);
    const corta = (v: number) =>
        grafica.moneda ? formatoMonedaCorta(v) : formatoNumero(v);
    const datos = grafica.puntos;
    const total = datos.reduce((s, p) => s + p.valor, 0);

    if (datos.length === 0 || total === 0) {
        return (
            <p className="py-6 text-center text-sm text-muted-foreground">
                Sin datos para graficar con los filtros actuales.
            </p>
        );
    }

    const tooltip = (
        <Tooltip
            cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
            formatter={(v) => [cifra(Number(v)), grafica.serie]}
            contentStyle={{
                borderRadius: 8,
                border: '1px solid var(--border)',
                background: 'var(--popover)',
                color: 'var(--popover-foreground)',
                fontSize: 12,
                boxShadow: '0 8px 24px rgb(0 0 0 / 0.08)',
            }}
            labelStyle={{ color: TINTA, fontWeight: 600 }}
        />
    );

    if (grafica.tipo === 'pastel') {
        return (
            <div className="grid items-center gap-4 sm:grid-cols-[200px_1fr]">
                <div className="relative h-[200px]">
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                            <Pie
                                data={datos}
                                dataKey="valor"
                                nameKey="etiqueta"
                                innerRadius={58}
                                outerRadius={92}
                                paddingAngle={0}
                                stroke="var(--surface)"
                                strokeWidth={2}
                                isAnimationActive={false}
                            >
                                {datos.map((p, i) => (
                                    <Cell
                                        key={p.etiqueta}
                                        fill={
                                            p.etiqueta === 'Otros'
                                                ? '#9AA59F'
                                                : (paleta[i] ?? '#9AA59F')
                                        }
                                    />
                                ))}
                            </Pie>
                            {tooltip}
                        </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                        <div>
                            <p className="font-display text-lg font-bold tabular-nums">
                                {corta(total)}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                                total
                            </p>
                        </div>
                    </div>
                </div>
                <ul className="space-y-1.5 text-sm">
                    {datos.map((p, i) => (
                        <li
                            key={p.etiqueta}
                            className="flex items-center gap-2"
                        >
                            <span
                                className="size-2.5 shrink-0 rounded-[3px]"
                                style={{
                                    backgroundColor:
                                        p.etiqueta === 'Otros'
                                            ? '#9AA59F'
                                            : (paleta[i] ?? '#9AA59F'),
                                }}
                                aria-hidden="true"
                            />
                            <span className="min-w-0 flex-1 truncate">
                                {p.etiqueta}
                            </span>
                            <span className="font-medium tabular-nums">
                                {cifra(p.valor)}
                            </span>
                            <span className="w-12 text-right text-xs text-muted-foreground tabular-nums">
                                {((p.valor / total) * 100).toFixed(1)} %
                            </span>
                        </li>
                    ))}
                </ul>
            </div>
        );
    }

    if (grafica.tipo === 'lineas') {
        return (
            <div className="h-[230px]">
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                        data={datos}
                        margin={{ top: 18, right: 16, left: 4, bottom: 0 }}
                    >
                        <CartesianGrid vertical={false} stroke={REJILLA} />
                        <XAxis
                            dataKey="etiqueta"
                            tick={{ fill: TENUE, fontSize: 11 }}
                            tickLine={false}
                            axisLine={{ stroke: REJILLA }}
                        />
                        <YAxis
                            tickFormatter={corta}
                            tick={{ fill: TENUE, fontSize: 11 }}
                            tickLine={false}
                            axisLine={false}
                            width={64}
                        />
                        {tooltip}
                        <Line
                            type="linear"
                            dataKey="valor"
                            stroke={acento}
                            strokeWidth={2}
                            dot={{
                                r: 4,
                                fill: acento,
                                stroke: 'var(--surface)',
                                strokeWidth: 2,
                            }}
                            activeDot={{ r: 5 }}
                            isAnimationActive={false}
                        />
                    </LineChart>
                </ResponsiveContainer>
            </div>
        );
    }

    return (
        <div style={{ height: Math.max(120, datos.length * 28 + 16) }}>
            <ResponsiveContainer width="100%" height="100%">
                <BarChart
                    data={datos}
                    layout="vertical"
                    margin={{ top: 4, right: 72, left: 4, bottom: 4 }}
                    barCategoryGap={8}
                >
                    <XAxis type="number" hide />
                    <YAxis
                        type="category"
                        dataKey="etiqueta"
                        width={170}
                        tick={{ fill: TINTA, fontSize: 12 }}
                        tickLine={false}
                        axisLine={{ stroke: REJILLA }}
                        interval={0}
                    />
                    {tooltip}
                    <Bar
                        dataKey="valor"
                        fill={acento}
                        radius={[0, 4, 4, 0]}
                        maxBarSize={14}
                        isAnimationActive={false}
                    >
                        <LabelList
                            dataKey="valor"
                            position="right"
                            formatter={(v) => cifra(Number(v))}
                            style={{
                                fill: TINTA,
                                fontSize: 12,
                                fontWeight: 600,
                            }}
                        />
                    </Bar>
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
}
