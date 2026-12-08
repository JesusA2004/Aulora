import { useId } from 'react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Envoltura de un campo de formulario: etiqueta, ayuda y error asociados por
 * aria. `children` recibe el id para el control.
 */
export function Campo({
    etiqueta,
    ayuda,
    error,
    requerido,
    className,
    children,
}: {
    etiqueta: ReactNode;
    ayuda?: ReactNode;
    error?: string;
    requerido?: boolean;
    className?: string;
    children: (props: {
        id: string;
        'aria-describedby'?: string;
        'aria-invalid'?: boolean;
    }) => ReactNode;
}) {
    const id = useId();
    const idAyuda = `${id}-ayuda`;
    const idError = `${id}-error`;
    const describedBy =
        [ayuda ? idAyuda : null, error ? idError : null]
            .filter(Boolean)
            .join(' ') || undefined;

    return (
        <div className={cn('grid gap-1.5', className)}>
            <label
                htmlFor={id}
                className="text-[13px] font-medium text-foreground"
            >
                {etiqueta}
                {requerido && (
                    <span className="ml-0.5 text-brass" aria-hidden="true">
                        *
                    </span>
                )}
            </label>
            {children({
                id,
                'aria-describedby': describedBy,
                'aria-invalid': error ? true : undefined,
            })}
            {ayuda && !error && (
                <p id={idAyuda} className="text-xs text-muted-foreground">
                    {ayuda}
                </p>
            )}
            {error && (
                <p
                    id={idError}
                    className="animate-aparecer text-xs font-medium text-danger"
                >
                    {error}
                </p>
            )}
        </div>
    );
}

/** Clases de un control de texto, compartidas por inputs nativos y de React Aria. */
export const claseControl =
    'h-9 w-full min-w-0 rounded-md border border-input bg-surface px-3 text-sm text-foreground shadow-xs transition-[border-color,box-shadow,background-color] duration-150 ease-[var(--ease-salida)] outline-none placeholder:text-muted-foreground/70 hover:border-border-strong focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-danger aria-invalid:ring-danger/15 data-[focus-within]:border-ring data-[focus-within]:ring-[3px] data-[focus-within]:ring-ring/20 data-[invalid]:border-danger';
