import { usePage } from '@inertiajs/react';
import { CalendarClock, X } from 'lucide-react';
import { useState } from 'react';
import { formatoFecha } from '@/lib/formato';
import { cn } from '@/lib/utils';

const CLAVE = 'aviso_suscripcion_oculto';

/**
 * Aviso discreto para quien administra la institución cuando su
 * suscripción está por vencer o vencida. Se puede ocultar durante la
 * sesión; nunca bloquea el trabajo.
 */
export function AvisoSuscripcion() {
    const { avisoSuscripcion: aviso } = usePage().props;
    const [oculto, setOculto] = useState(
        () =>
            typeof sessionStorage !== 'undefined' &&
            aviso !== null &&
            sessionStorage.getItem(CLAVE) === aviso.vigente_hasta,
    );

    if (!aviso || oculto) {
        return null;
    }

    const vencida = aviso.estado === 'vencida';
    const fecha = formatoFecha(aviso.vigente_hasta, 'larga');

    return (
        <div
            role="status"
            className={cn(
                'mb-5 flex items-center gap-3 rounded-lg border px-4 py-2.5 text-sm',
                vencida
                    ? 'border-danger/20 bg-danger-soft text-danger'
                    : 'border-warning/20 bg-warning-soft text-warning',
            )}
        >
            <CalendarClock className="size-4 shrink-0" aria-hidden="true" />
            <p className="min-w-0 flex-1">
                {vencida
                    ? `Tu suscripción venció el ${fecha}.`
                    : aviso.dias === 0
                      ? 'Tu suscripción vence hoy.'
                      : `Tu suscripción vence el ${fecha}.`}{' '}
                <span className="text-foreground/70">
                    Contacta a Aulora para renovarla.
                </span>
            </p>
            <button
                type="button"
                onClick={() => {
                    sessionStorage.setItem(CLAVE, aviso.vigente_hasta);
                    setOculto(true);
                }}
                className="grid size-7 shrink-0 place-items-center rounded-md hover:bg-black/5"
                aria-label="Ocultar aviso"
            >
                <X className="size-4" aria-hidden="true" />
            </button>
        </div>
    );
}
