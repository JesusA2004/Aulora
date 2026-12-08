import { usePage } from '@inertiajs/react';
import { AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Interruptor accesible (role="switch") para valores sí/no en formularios. */
export function Interruptor({
    activo,
    alCambiar,
    etiqueta,
    descripcion,
    id,
}: {
    activo: boolean;
    alCambiar: (activo: boolean) => void;
    etiqueta: string;
    descripcion?: string;
    id?: string;
}) {
    return (
        <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
                <label
                    htmlFor={id}
                    className="text-[13px] font-medium text-foreground"
                >
                    {etiqueta}
                </label>
                {descripcion && (
                    <p className="text-xs text-muted-foreground">
                        {descripcion}
                    </p>
                )}
            </div>
            <button
                id={id}
                type="button"
                role="switch"
                aria-checked={activo}
                onClick={() => alCambiar(!activo)}
                className={cn(
                    'relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border border-transparent transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30',
                    activo ? 'bg-primary' : 'bg-border-strong',
                )}
            >
                <span
                    aria-hidden="true"
                    className={cn(
                        'size-5 rounded-full bg-surface shadow-xs transition-transform',
                        activo ? 'translate-x-4' : 'translate-x-0.5',
                    )}
                />
            </button>
        </div>
    );
}

/**
 * Errores de validación que no pertenecen a un campo (p. ej. «plantel»,
 * «ciclo», «grado», «grupo» al eliminar). Lee los errores compartidos de la página.
 */
export function ErroresGenerales({
    claves,
    className,
}: {
    claves: string[];
    className?: string;
}) {
    const errores = (usePage().props.errors ?? {}) as Record<string, string>;
    const mensajes = claves.map((c) => errores[c]).filter(Boolean);

    if (mensajes.length === 0) {
        return null;
    }

    return (
        <div
            role="alert"
            className={cn(
                'mb-4 flex items-start gap-2 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2.5 text-sm text-danger',
                className,
            )}
        >
            <AlertCircle
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
            />
            <div className="space-y-0.5">
                {mensajes.map((m) => (
                    <p key={m}>{m}</p>
                ))}
            </div>
        </div>
    );
}
