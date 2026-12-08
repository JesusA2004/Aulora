import { motion } from 'motion/react';
import { formatoNumero } from '@/lib/formato';
import { transicion } from '@/lib/movimiento';
import { cn } from '@/lib/utils';

/**
 * Uso de un recurso contra el límite del plan (alumnos, usuarios,
 * planteles). Sin límite se muestra solo la cifra.
 */
export function BarraUso({
    etiqueta,
    usados,
    limite,
    compacta = false,
    className,
}: {
    etiqueta: string;
    usados: number;
    limite: number | null;
    compacta?: boolean;
    className?: string;
}) {
    const fraccion = limite ? Math.min(usados / limite, 1) : 0;
    const tono =
        limite === null
            ? 'normal'
            : usados >= limite
              ? 'lleno'
              : fraccion >= 0.85
                ? 'alto'
                : 'normal';

    return (
        <div className={cn('min-w-0', className)}>
            <div
                className={cn(
                    'flex items-baseline justify-between gap-2',
                    compacta ? 'text-xs' : 'text-[13px]',
                )}
            >
                <span className="text-muted-foreground">{etiqueta}</span>
                <span className="cifras">
                    <span
                        className={cn(
                            'font-semibold',
                            tono === 'lleno' && 'text-danger',
                            tono === 'alto' && 'text-warning',
                        )}
                    >
                        {formatoNumero(usados)}
                    </span>
                    <span className="text-muted-foreground">
                        {' '}
                        {limite === null
                            ? '· sin límite'
                            : `de ${formatoNumero(limite)}`}
                    </span>
                </span>
            </div>
            <div
                className={cn(
                    'mt-1.5 overflow-hidden rounded-full bg-muted',
                    compacta ? 'h-1' : 'h-1.5',
                )}
                role="meter"
                aria-label={etiqueta}
                aria-valuemin={0}
                aria-valuemax={limite ?? usados}
                aria-valuenow={usados}
            >
                {limite !== null && (
                    <motion.div
                        className={cn(
                            'h-full rounded-full',
                            tono === 'lleno'
                                ? 'bg-danger'
                                : tono === 'alto'
                                  ? 'bg-warning'
                                  : 'bg-primary',
                        )}
                        initial={{ width: 0 }}
                        animate={{ width: `${fraccion * 100}%` }}
                        transition={transicion.base}
                    />
                )}
            </div>
        </div>
    );
}
