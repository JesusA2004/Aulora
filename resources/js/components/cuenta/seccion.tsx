import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Sección de una página de configuración: título y explicación a la
 * izquierda en pantallas anchas, contenido en una superficie a la derecha.
 */
export function SeccionCuenta({
    titulo,
    descripcion,
    acciones,
    children,
    className,
}: {
    titulo: string;
    descripcion?: ReactNode;
    acciones?: ReactNode;
    children: ReactNode;
    className?: string;
}) {
    return (
        <section
            className={cn(
                'rounded-xl border border-border bg-surface shadow-xs',
                className,
            )}
            aria-labelledby={`sec-${titulo}`}
        >
            <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
                <div className="min-w-0">
                    <h2
                        id={`sec-${titulo}`}
                        className="font-display text-[15px] font-bold"
                    >
                        {titulo}
                    </h2>
                    {descripcion && (
                        <p className="mt-0.5 max-w-xl text-sm text-muted-foreground">
                            {descripcion}
                        </p>
                    )}
                </div>
                {acciones}
            </header>
            <div className="px-5 py-5">{children}</div>
        </section>
    );
}
