import { Link } from '@inertiajs/react';
import { ArrowUpRight, CalendarClock, Inbox } from 'lucide-react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Indicador } from '@/components/sistema/cifra';
import { Vacio } from '@/components/sistema/vacio';
import { formatoFecha, formatoNumero, formatoRelativo } from '@/lib/formato';
import { cn } from '@/lib/utils';

type Props = {
    estados: { valor: string; etiqueta: string; total: number }[];
    indicadores: {
        instituciones: number;
        operando: number;
        alumnos: number;
        usuarios: number;
        solicitudes_nuevas: number;
    };
    altasPorMes: { mes: string; etiqueta: string; altas: number }[];
    pruebasPorVencer: {
        id: number;
        nombre: string;
        plan: string | null;
        prueba_hasta: string;
        dias: number;
    }[];
    solicitudesNuevas: {
        id: number;
        nombre: string;
        institucion: string;
        numero_alumnos: string | null;
        recibida_en: string;
    }[];
};

const TONO_ESTADO: Record<string, string> = {
    activa: 'bg-success',
    prueba: 'bg-info',
    suspendida: 'bg-danger',
    cancelada: 'bg-border-strong',
};

export default function PlataformaInicio({
    estados,
    indicadores,
    altasPorMes,
    pruebasPorVencer,
    solicitudesNuevas,
}: Props) {
    const total = Math.max(indicadores.instituciones, 1);
    const altasAnio = altasPorMes.reduce((s, m) => s + m.altas, 0);

    return (
        <>
            <EncabezadoPagina
                titulo="Resumen de la plataforma"
                descripcion="Cartera de instituciones, alumnos atendidos y seguimiento comercial."
            />

            <div className="grid grid-cols-2 gap-x-8 gap-y-6 border-b border-border pb-7 lg:grid-cols-4">
                <Indicador
                    etiqueta="Instituciones operando"
                    valor={indicadores.operando}
                    contexto={`de ${formatoNumero(indicadores.instituciones)} registradas`}
                />
                <Indicador
                    etiqueta="Alumnos activos atendidos"
                    valor={indicadores.alumnos}
                    contexto="en instituciones activas o en prueba"
                />
                <Indicador
                    etiqueta="Usuarios institucionales"
                    valor={indicadores.usuarios}
                    contexto="con acceso activo"
                />
                <Indicador
                    etiqueta="Solicitudes de demo nuevas"
                    valor={indicadores.solicitudes_nuevas}
                    contexto={
                        <Link
                            href="/plataforma/solicitudes?estado=nueva"
                            className="font-medium text-primary hover:underline"
                        >
                            Atender
                        </Link>
                    }
                />
            </div>

            <section className="mt-7" aria-labelledby="estados-titulo">
                <h2
                    id="estados-titulo"
                    className="mb-3 font-display text-[15px] font-bold"
                >
                    Instituciones por estado
                </h2>
                <div
                    className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-muted"
                    role="img"
                    aria-label={estados
                        .map((e) => `${e.etiqueta}: ${e.total}`)
                        .join(', ')}
                >
                    {estados
                        .filter((e) => e.total > 0)
                        .map((e) => (
                            <div
                                key={e.valor}
                                className={cn(
                                    'h-full first:rounded-l-full last:rounded-r-full',
                                    TONO_ESTADO[e.valor],
                                )}
                                style={{ width: `${(e.total / total) * 100}%` }}
                            />
                        ))}
                </div>
                <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
                    {estados.map((e) => (
                        <li key={e.valor}>
                            <Link
                                href={`/plataforma/instituciones?estado=${e.valor}`}
                                className="flex items-center gap-2 text-sm hover:underline"
                            >
                                <span
                                    className={cn(
                                        'size-2.5 rounded-full',
                                        TONO_ESTADO[e.valor],
                                    )}
                                    aria-hidden="true"
                                />
                                {e.etiqueta}
                                <span className="cifras font-semibold">
                                    {e.total}
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </section>

            <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                <section
                    className="rounded-xl border border-border bg-surface p-5 shadow-xs"
                    aria-labelledby="altas-titulo"
                >
                    <div className="mb-4 flex items-baseline justify-between gap-3">
                        <h2
                            id="altas-titulo"
                            className="font-display text-[15px] font-bold"
                        >
                            Altas por mes
                        </h2>
                        <p className="text-[13px] text-muted-foreground">
                            <span className="cifras font-semibold text-foreground">
                                {altasAnio}
                            </span>{' '}
                            en los últimos 12 meses
                        </p>
                    </div>
                    <div className="h-56">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                                data={altasPorMes}
                                margin={{
                                    top: 4,
                                    right: 0,
                                    bottom: 0,
                                    left: -28,
                                }}
                                barCategoryGap={6}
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
                                />
                                <YAxis
                                    allowDecimals={false}
                                    tickLine={false}
                                    axisLine={false}
                                    tick={{
                                        fill: 'var(--muted-foreground)',
                                        fontSize: 11,
                                    }}
                                />
                                <Tooltip
                                    cursor={{ fill: 'var(--accent)' }}
                                    content={({ active, payload }) =>
                                        active && payload?.[0] ? (
                                            <div className="rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs shadow-lg">
                                                <p className="text-muted-foreground">
                                                    {
                                                        (
                                                            payload[0]
                                                                .payload as {
                                                                etiqueta: string;
                                                            }
                                                        ).etiqueta
                                                    }
                                                </p>
                                                <p className="cifras font-semibold">
                                                    {payload[0].value}{' '}
                                                    {payload[0].value === 1
                                                        ? 'alta'
                                                        : 'altas'}
                                                </p>
                                            </div>
                                        ) : null
                                    }
                                />
                                <Bar
                                    dataKey="altas"
                                    fill="var(--chart-1)"
                                    radius={[4, 4, 0, 0]}
                                    maxBarSize={28}
                                />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                    <table className="sr-only">
                        <caption>Altas de instituciones por mes</caption>
                        <tbody>
                            {altasPorMes.map((m) => (
                                <tr key={m.mes}>
                                    <th scope="row">{m.etiqueta}</th>
                                    <td>{m.altas}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </section>

                <div className="space-y-6">
                    <section
                        className="rounded-xl border border-border bg-surface shadow-xs"
                        aria-labelledby="pruebas-titulo"
                    >
                        <h2
                            id="pruebas-titulo"
                            className="flex items-center gap-2 border-b border-border px-5 py-3.5 font-display text-[15px] font-bold"
                        >
                            <CalendarClock
                                className="size-4 text-brass"
                                aria-hidden="true"
                            />
                            Pruebas que vencen en 14 días
                        </h2>
                        {pruebasPorVencer.length === 0 ? (
                            <Vacio
                                compacto
                                titulo="Ninguna prueba por vencer"
                                descripcion="Las instituciones en prueba con menos de dos semanas aparecerán aquí."
                            />
                        ) : (
                            <ul className="divide-y divide-border">
                                {pruebasPorVencer.map((p) => (
                                    <li key={p.id}>
                                        <Link
                                            href={`/plataforma/instituciones/${p.id}`}
                                            className="flex items-center gap-3 px-5 py-2.5 hover:bg-accent/60"
                                        >
                                            <span className="min-w-0 flex-1">
                                                <span className="block truncate text-sm font-medium">
                                                    {p.nombre}
                                                </span>
                                                <span className="block text-xs text-muted-foreground">
                                                    {p.plan ?? 'Sin plan'} ·{' '}
                                                    {formatoFecha(
                                                        p.prueba_hasta,
                                                    )}
                                                </span>
                                            </span>
                                            <span
                                                className={cn(
                                                    'cifras text-xs font-semibold whitespace-nowrap',
                                                    p.dias < 0
                                                        ? 'text-danger'
                                                        : p.dias <= 3
                                                          ? 'text-warning'
                                                          : 'text-muted-foreground',
                                                )}
                                            >
                                                {p.dias < 0
                                                    ? `venció hace ${Math.abs(p.dias)} d`
                                                    : p.dias === 0
                                                      ? 'vence hoy'
                                                      : `${p.dias} d`}
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    <section
                        className="rounded-xl border border-border bg-surface shadow-xs"
                        aria-labelledby="solicitudes-titulo"
                    >
                        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
                            <h2
                                id="solicitudes-titulo"
                                className="flex items-center gap-2 font-display text-[15px] font-bold"
                            >
                                <Inbox
                                    className="size-4 text-brass"
                                    aria-hidden="true"
                                />
                                Solicitudes nuevas
                            </h2>
                            <Link
                                href="/plataforma/solicitudes"
                                className="inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:underline"
                            >
                                Ver bandeja{' '}
                                <ArrowUpRight
                                    className="size-3.5"
                                    aria-hidden="true"
                                />
                            </Link>
                        </div>
                        {solicitudesNuevas.length === 0 ? (
                            <Vacio
                                compacto
                                titulo="Bandeja al día"
                                descripcion="No hay solicitudes de demostración sin atender."
                            />
                        ) : (
                            <ul className="divide-y divide-border">
                                {solicitudesNuevas.map((s) => (
                                    <li
                                        key={s.id}
                                        className="flex items-center gap-3 px-5 py-2.5"
                                    >
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-sm font-medium">
                                                {s.institucion}
                                            </span>
                                            <span className="block truncate text-xs text-muted-foreground">
                                                {s.nombre}
                                                {s.numero_alumnos &&
                                                    ` · ${s.numero_alumnos} alumnos`}
                                            </span>
                                        </span>
                                        <span className="text-xs whitespace-nowrap text-muted-foreground">
                                            {formatoRelativo(s.recibida_en)}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                </div>
            </div>
        </>
    );
}
