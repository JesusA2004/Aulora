import { CircleAlert, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Mensaje de estado de Fortify y del sistema en las pantallas de acceso
 * (enlace enviado, contraseña restablecida, institución suspendida…).
 */
export function AvisoEstado({
    mensaje,
    tono = 'info',
    className,
}: {
    mensaje?: string | null;
    tono?: 'info' | 'alerta';
    className?: string;
}) {
    if (!mensaje) {
        return null;
    }

    const Icono = tono === 'alerta' ? CircleAlert : Info;

    return (
        <div
            role={tono === 'alerta' ? 'alert' : 'status'}
            className={cn(
                'flex gap-3 rounded-lg border px-3.5 py-3 text-sm',
                tono === 'alerta'
                    ? 'border-warning/25 bg-warning-soft text-warning'
                    : 'border-success/20 bg-success-soft text-success',
                className,
            )}
        >
            <Icono aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <p className="leading-relaxed">{mensaje}</p>
        </div>
    );
}

/** Heurística: los estados de Fortify son confirmaciones; los del sistema que bloquean el acceso son alertas. */
export function tonoDeEstado(
    mensaje: string | null | undefined,
): 'info' | 'alerta' {
    if (!mensaje) {
        return 'info';
    }

    return /suspend|inactiv|cancelad|venci|bloque|no tiene acceso|desactivad/i.test(
        mensaje,
    )
        ? 'alerta'
        : 'info';
}
