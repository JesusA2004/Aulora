import { cn } from '@/lib/utils';

export type TonoEstado =
    | 'neutro'
    | 'exito'
    | 'aviso'
    | 'peligro'
    | 'info'
    | 'marca';

const tonos: Record<TonoEstado, string> = {
    neutro: 'bg-muted text-muted-foreground',
    exito: 'bg-success-soft text-success',
    aviso: 'bg-warning-soft text-warning',
    peligro: 'bg-danger-soft text-danger',
    info: 'bg-info-soft text-info',
    marca: 'bg-secondary text-secondary-foreground',
};

/**
 * Estado de un registro (pagado, vencido, activo…). Lleva un punto de color y
 * texto: nunca solo color, para que se lea también sin distinguir tonos.
 */
export function Estado({
    tono = 'neutro',
    children,
    className,
}: {
    tono?: TonoEstado;
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <span
            className={cn(
                'inline-flex h-[22px] items-center gap-1.5 rounded-full pr-2.5 pl-2 text-xs font-medium whitespace-nowrap transition-colors duration-200',
                tonos[tono],
                className,
            )}
        >
            <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-current"
            />
            {children}
        </span>
    );
}

/** Tonos de los estados de negocio más comunes, en un solo lugar. */
export const tonoPorEstado: Record<string, TonoEstado> = {
    activo: 'exito',
    activa: 'exito',
    pagado: 'exito',
    concluida: 'neutro',
    prueba: 'info',
    pendiente: 'neutro',
    parcial: 'aviso',
    vencido: 'peligro',
    baja: 'peligro',
    baja_temporal: 'aviso',
    suspendida: 'peligro',
    cancelado: 'neutro',
    cancelada: 'neutro',
    egresado: 'marca',
    nueva: 'info',
};
