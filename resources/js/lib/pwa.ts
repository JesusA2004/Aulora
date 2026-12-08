/**
 * PWA de Aulora: registro del service worker y aviso de instalación.
 *
 * El service worker se registra en producción y, en desarrollo, solo si el
 * origen es seguro (https o localhost) y no está el servidor de Vite (hot),
 * para no cachear módulos en caliente.
 */

type EventoInstalacion = Event & {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

let aviso: EventoInstalacion | null = null;
const oyentes = new Set<(disponible: boolean) => void>();

function notificar(): void {
    oyentes.forEach((o) => o(aviso !== null));
}

export function registrarPwa(): void {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
        return;
    }

    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        aviso = e as EventoInstalacion;
        notificar();
    });

    window.addEventListener('appinstalled', () => {
        aviso = null;
        notificar();
    });

    const seguro = window.isSecureContext;
    const conViteEnCaliente = import.meta.hot !== undefined;

    if (!seguro || (!import.meta.env.PROD && conViteEnCaliente)) {
        return;
    }

    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
            // Sin service worker la aplicación sigue funcionando en línea.
        });
    });
}

/** Suscribe a cambios en la disponibilidad del aviso de instalación. */
export function alCambiarInstalable(
    oyente: (disponible: boolean) => void,
): () => void {
    oyentes.add(oyente);
    oyente(aviso !== null);

    return () => {
        oyentes.delete(oyente);
    };
}

export function estaInstalada(): boolean {
    return (
        typeof window !== 'undefined' &&
        (window.matchMedia('(display-mode: standalone)').matches ||
            (navigator as Navigator & { standalone?: boolean }).standalone ===
                true)
    );
}

/** Muestra el diálogo nativo de instalación. Devuelve true si la persona aceptó. */
export async function instalarApp(): Promise<boolean> {
    if (!aviso) {
        return false;
    }

    const evento = aviso;
    aviso = null;
    notificar();
    await evento.prompt();
    const { outcome } = await evento.userChoice;

    return outcome === 'accepted';
}
