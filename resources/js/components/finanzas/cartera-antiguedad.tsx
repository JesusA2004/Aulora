import { motion } from 'motion/react';
import { CifraAnimada } from '@/components/sistema/cifra';
import { formatoMoneda, formatoNumero } from '@/lib/formato';
import { transicion } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import type { Cartera } from './tipos';

/** Un solo tono que se oscurece con la antigüedad (rampa secuencial). */
const OPACIDAD: Record<string, number> = {
    d30: 0.3,
    d60: 0.52,
    d90: 0.76,
    d90mas: 1,
};

/**
 * Cartera vencida por antigüedad: barra segmentada (proporción) y desglose
 * con importes. El color solo refuerza; cada tramo lleva su etiqueta y cifra.
 */
export function CarteraAntiguedad({
    cartera,
    compacta = false,
}: {
    cartera: Cartera;
    compacta?: boolean;
}) {
    const total = Number(cartera.total);

    return (
        <div>
            <div className="flex items-baseline justify-between gap-3">
                <p
                    className={cn(
                        'font-display font-bold tracking-tight',
                        compacta ? 'text-[1.6rem]' : 'text-[2rem]',
                    )}
                >
                    <CifraAnimada valor={total} formato="moneda" />
                </p>
                <p className="text-xs text-muted-foreground">
                    {formatoNumero(cartera.alumnos)}{' '}
                    {cartera.alumnos === 1 ? 'alumno' : 'alumnos'}
                </p>
            </div>

            <div
                className="mt-3 flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-muted"
                role="img"
                aria-label={`Cartera vencida por antigüedad: ${cartera.tramos.map((t) => `${t.etiqueta} ${formatoMoneda(t.total)}`).join(', ')}`}
            >
                {total > 0 &&
                    cartera.tramos
                        .filter((t) => Number(t.total) > 0)
                        .map((t) => (
                            <motion.span
                                key={t.clave}
                                initial={{ flexGrow: 0 }}
                                animate={{ flexGrow: Number(t.total) / total }}
                                transition={transicion.resorteSuave}
                                className="h-full min-w-1 basis-0"
                                style={{
                                    background: 'var(--chart-5)',
                                    opacity: OPACIDAD[t.clave],
                                }}
                            />
                        ))}
            </div>

            <dl
                className={cn(
                    'mt-4 grid gap-x-6',
                    compacta
                        ? 'grid-cols-2 gap-y-2.5'
                        : 'grid-cols-2 gap-y-3 sm:grid-cols-4',
                )}
            >
                {cartera.tramos.map((t) => (
                    <div key={t.clave} className="min-w-0">
                        <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <span
                                aria-hidden="true"
                                className="size-2 shrink-0 rounded-[2px]"
                                style={{
                                    background: 'var(--chart-5)',
                                    opacity: OPACIDAD[t.clave],
                                }}
                            />
                            {t.etiqueta}
                        </dt>
                        <dd className="cifras mt-0.5 text-sm font-semibold">
                            {formatoMoneda(t.total)}
                            {!compacta && (
                                <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                                    {t.cargos}{' '}
                                    {t.cargos === 1 ? 'cargo' : 'cargos'}
                                </span>
                            )}
                        </dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}
