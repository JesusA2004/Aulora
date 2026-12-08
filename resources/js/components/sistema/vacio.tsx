import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Estado vacío útil: dice qué falta y ofrece la acción para resolverlo.
 */
export function Vacio({
    icono: Icono,
    titulo,
    descripcion,
    accion,
    className,
    compacto = false,
}: {
    icono?: LucideIcon;
    titulo: string;
    descripcion?: ReactNode;
    accion?: ReactNode;
    className?: string;
    compacto?: boolean;
}) {
    return (
        <div
            className={cn(
                'flex animate-aparecer flex-col items-center justify-center text-center',
                compacto ? 'gap-2 px-4 py-8' : 'gap-3 px-6 py-16',
                className,
            )}
        >
            {Icono && (
                <span className="grid size-11 place-items-center rounded-xl border border-dashed border-border-strong text-muted-foreground">
                    <Icono className="size-5" aria-hidden="true" />
                </span>
            )}
            <div className="max-w-sm">
                <p className="font-display text-[15px] font-semibold text-foreground">
                    {titulo}
                </p>
                {descripcion && (
                    <p className="mt-1 text-sm text-muted-foreground">
                        {descripcion}
                    </p>
                )}
            </div>
            {accion && <div className="mt-1">{accion}</div>}
        </div>
    );
}
