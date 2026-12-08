import type { CSSProperties } from 'react';
import type { Proximos } from '@/components/finanzas/tipos';
import { formatoMoneda, formatoNumero } from '@/lib/formato';
import { cn } from '@/lib/utils';

const dia = new Intl.DateTimeFormat('es-MX', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
});

function aFecha(valor: string) {
    const [a, m, d] = valor.split('-').map(Number);

    return new Date(a, m - 1, d);
}

/**
 * Vencimientos próximos agrupados por día, con una barra proporcional al
 * importe para ver de un vistazo qué días concentran la cobranza.
 */
export function ProximosVencimientos({
    proximos,
    maximo = 6,
}: {
    proximos: Proximos;
    maximo?: number;
}) {
    if (proximos.dias.length === 0) {
        return (
            <p className="text-sm text-muted-foreground">
                No hay cargos por vencer en estos días.
            </p>
        );
    }

    const mayor = Math.max(...proximos.dias.map((d) => Number(d.total)), 1);
    const visibles = proximos.dias.slice(0, maximo);
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    return (
        <div>
            <ul className="grid gap-2.5">
                {visibles.map((d, i) => {
                    const fecha = aFecha(d.fecha);
                    const esHoy = fecha.getTime() === hoy.getTime();

                    return (
                        <li
                            key={d.fecha}
                            className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-3 text-sm"
                        >
                            <span
                                className={cn(
                                    'first-letter:uppercase',
                                    esHoy
                                        ? 'font-semibold text-foreground'
                                        : 'text-muted-foreground',
                                )}
                            >
                                {esHoy
                                    ? 'Hoy'
                                    : dia.format(fecha).replace('.', '')}
                            </span>
                            <span
                                className="relative h-1.5 overflow-hidden rounded-full bg-muted"
                                aria-hidden="true"
                            >
                                <span
                                    className={cn(
                                        'crecer-x absolute inset-y-0 left-0 rounded-full',
                                        esHoy ? 'bg-brass' : 'bg-primary/70',
                                    )}
                                    style={
                                        {
                                            width: `${Math.max(4, (Number(d.total) / mayor) * 100)}%`,
                                            '--i': i,
                                        } as CSSProperties
                                    }
                                />
                            </span>
                            <span className="cifras text-right">
                                <span className="font-medium">
                                    {formatoMoneda(d.total)}
                                </span>
                                <span className="ml-1.5 text-xs text-muted-foreground">
                                    {formatoNumero(d.cargos)}{' '}
                                    <span className="hidden sm:inline">
                                        {d.cargos === 1 ? 'cargo' : 'cargos'}
                                    </span>
                                </span>
                            </span>
                        </li>
                    );
                })}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">
                {formatoMoneda(proximos.total)} en{' '}
                {formatoNumero(proximos.cargos)}{' '}
                {proximos.cargos === 1 ? 'cargo' : 'cargos'}
                {proximos.dias.length > maximo
                    ? `, ${proximos.dias.length - maximo} días más`
                    : ''}
            </p>
        </div>
    );
}
