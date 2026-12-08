import NumberFlow from '@number-flow/react';
import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Formato = 'moneda' | 'numero' | 'porcentaje';

const opciones: Record<Formato, Parameters<typeof NumberFlow>[0]['format']> = {
    moneda: { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 },
    numero: { maximumFractionDigits: 0 },
    porcentaje: { style: 'percent', maximumFractionDigits: 1 },
};

/**
 * Cifra animada (Number Flow): al cambiar, los dígitos ruedan al nuevo valor.
 */
export function CifraAnimada({
    valor,
    formato = 'numero',
    className,
}: {
    valor: number;
    formato?: Formato;
    className?: string;
}) {
    return (
        <NumberFlow
            value={valor}
            locales="es-MX"
            format={opciones[formato]}
            className={cn('cifras', className)}
        />
    );
}

/**
 * Indicador del tablero. Sin tarjeta decorativa: una etiqueta, la cifra y,
 * si aplica, la comparación que le da sentido.
 */
export function Indicador({
    etiqueta,
    valor,
    formato = 'numero',
    contexto,
    tendencia,
    progreso,
    orden = 0,
    className,
}: {
    etiqueta: string;
    valor: number;
    formato?: Formato;
    contexto?: ReactNode;
    tendencia?: { texto: string; tono: 'positivo' | 'negativo' | 'neutro' };
    /** Fracción 0–1 que se dibuja como barra bajo la cifra (ocupación, avance…). */
    progreso?: number;
    /** Posición en la franja de indicadores: escalona su entrada. */
    orden?: number;
    className?: string;
}) {
    return (
        <div
            className={cn('entrada-escalonada min-w-0', className)}
            style={{ '--i': orden * 2 } as CSSProperties}
        >
            <p className="text-[13px] text-muted-foreground">{etiqueta}</p>
            <p className="mt-1 font-display text-[1.9rem] leading-none font-bold tracking-tight text-foreground">
                <CifraAnimada valor={valor} formato={formato} />
            </p>
            {progreso !== undefined && (
                <div
                    className="mt-3 h-1.5 max-w-48 overflow-hidden rounded-full bg-muted"
                    role="presentation"
                >
                    <div
                        className="crecer-x h-full rounded-full bg-primary"
                        style={
                            {
                                width: `${Math.max(0, Math.min(1, progreso)) * 100}%`,
                                '--i': orden,
                            } as CSSProperties
                        }
                    />
                </div>
            )}
            {(contexto || tendencia) && (
                <p className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                    {tendencia && (
                        <span
                            className={cn(
                                'font-medium',
                                tendencia.tono === 'positivo' && 'text-success',
                                tendencia.tono === 'negativo' && 'text-danger',
                            )}
                        >
                            {tendencia.texto}
                        </span>
                    )}
                    {contexto}
                </p>
            )}
        </div>
    );
}
