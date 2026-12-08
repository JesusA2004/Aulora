import { iniciales } from '@/lib/formato';
import { cn } from '@/lib/utils';

const tonos = [
    'bg-secondary text-secondary-foreground',
    'bg-info-soft text-info',
    'bg-warning-soft text-warning',
    'bg-laton-200 text-laton-700 dark:bg-brass/20 dark:text-brass',
    'bg-success-soft text-success',
];

function tonoDe(texto: string): string {
    let suma = 0;

    for (const letra of texto) {
        suma = (suma + letra.charCodeAt(0)) % 997;
    }

    return tonos[suma % tonos.length];
}

/**
 * Círculo con iniciales para identificar personas de un vistazo en listas.
 * El color sale del nombre: estable entre pantallas, sin significado.
 */
export function AvatarIniciales({
    nombre,
    tamano = 'md',
    className,
}: {
    nombre: string;
    tamano?: 'sm' | 'md' | 'lg';
    className?: string;
}) {
    return (
        <span
            aria-hidden="true"
            className={cn(
                'grid shrink-0 place-items-center rounded-full font-semibold',
                tamano === 'sm' && 'size-7 text-[10.5px]',
                tamano === 'md' && 'size-8 text-[11px]',
                tamano === 'lg' && 'size-11 text-sm',
                tonoDe(nombre),
                className,
            )}
        >
            {iniciales(nombre)}
        </span>
    );
}
