import { Lock } from 'lucide-react';

/** Valor oculto por falta del permiso de datos sensibles. */
export function DatoRestringido() {
    return (
        <span
            className="inline-flex items-center gap-1 text-muted-foreground"
            title="Requiere permiso para ver datos sensibles"
        >
            <Lock className="size-3.5" aria-hidden="true" />
            Restringido
        </span>
    );
}
