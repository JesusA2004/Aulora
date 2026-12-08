import { cn } from '@/lib/utils';

/**
 * Ocupación de un grupo (inscritos / cupo). La barra es verde hasta el 90 %;
 * cerca del límite pasa a aviso y lleno a peligro, siempre con la cifra.
 */
export function Ocupacion({
    inscritos,
    cupo,
    className,
    compacta = false,
}: {
    inscritos: number;
    cupo: number;
    className?: string;
    compacta?: boolean;
}) {
    const fraccion = cupo > 0 ? Math.min(inscritos / cupo, 1) : 0;
    const tono =
        inscritos >= cupo
            ? 'bg-danger'
            : fraccion >= 0.9
              ? 'bg-warning'
              : 'bg-primary';
    const libres = Math.max(cupo - inscritos, 0);

    return (
        <div className={cn('min-w-0', className)}>
            <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="cifras font-medium text-foreground">
                    {inscritos}
                    <span className="text-muted-foreground">/{cupo}</span>
                </span>
                {!compacta && (
                    <span className="text-muted-foreground">
                        {inscritos >= cupo
                            ? 'Lleno'
                            : `${libres} ${libres === 1 ? 'lugar' : 'lugares'}`}
                    </span>
                )}
            </div>
            <div
                className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted"
                role="meter"
                aria-valuemin={0}
                aria-valuemax={cupo}
                aria-valuenow={inscritos}
                aria-label={`${inscritos} de ${cupo} lugares ocupados`}
            >
                <div
                    className={cn(
                        'h-full rounded-full transition-[width] duration-300',
                        tono,
                    )}
                    style={{ width: `${fraccion * 100}%` }}
                />
            </div>
        </div>
    );
}
