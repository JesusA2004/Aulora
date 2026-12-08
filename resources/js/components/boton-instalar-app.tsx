import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { alCambiarInstalable, estaInstalada, instalarApp } from '@/lib/pwa';
import { cn } from '@/lib/utils';

/**
 * Botón discreto «Instalar app». Solo aparece cuando el navegador ofrece la
 * instalación (beforeinstallprompt) y la app no está ya instalada.
 */
export function BotonInstalarApp({
    className,
    tono = 'claro',
}: {
    className?: string;
    tono?: 'claro' | 'oscuro';
}) {
    const [disponible, setDisponible] = useState(false);

    useEffect(() => {
        if (estaInstalada()) {
            return;
        }

        return alCambiarInstalable(setDisponible);
    }, []);

    if (!disponible) {
        return null;
    }

    return (
        <button
            type="button"
            onClick={() => void instalarApp()}
            className={cn(
                'inline-flex h-9 items-center gap-2 rounded-md border px-3 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-laton-400',
                tono === 'oscuro'
                    ? 'border-papel/20 text-papel/85 hover:border-papel/50 hover:text-papel'
                    : 'border-border text-muted-foreground hover:border-border-strong hover:text-foreground',
                className,
            )}
        >
            <Download aria-hidden="true" className="size-4" />
            Instalar app
        </button>
    );
}
