/**
 * Peticiones JSON del Studio que no deben recargar la vista Inertia
 * (guardado automático y biblioteca de medios).
 */

function tokenXsrf(): string {
    const coincidencia = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);

    return coincidencia ? decodeURIComponent(coincidencia[1]) : '';
}

export class ErrorPeticion extends Error {
    constructor(
        message: string,
        public estado: number,
        public errores: Record<string, string[]> = {},
    ) {
        super(message);
    }
}

export async function peticionJson<T>(
    url: string,
    opciones: {
        metodo?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
        cuerpo?: unknown;
        keepalive?: boolean;
        signal?: AbortSignal;
    } = {},
): Promise<T> {
    const esFormulario = opciones.cuerpo instanceof FormData;
    const respuesta = await fetch(url, {
        method: opciones.metodo ?? 'GET',
        credentials: 'same-origin',
        keepalive: opciones.keepalive,
        signal: opciones.signal,
        headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'X-XSRF-TOKEN': tokenXsrf(),
            ...(esFormulario || opciones.cuerpo === undefined
                ? {}
                : { 'Content-Type': 'application/json' }),
        },
        body:
            opciones.cuerpo === undefined
                ? undefined
                : esFormulario
                  ? (opciones.cuerpo as FormData)
                  : JSON.stringify(opciones.cuerpo),
    });

    const datos = await respuesta.json().catch(() => ({}));

    if (!respuesta.ok) {
        const errores = (datos?.errors ?? {}) as Record<string, string[]>;
        const primero = Object.values(errores)[0]?.[0];

        throw new ErrorPeticion(
            primero ??
                datos?.message ??
                (respuesta.status === 419
                    ? 'Tu sesión expiró. Recarga la página.'
                    : 'No se pudo completar la acción. Revisa tu conexión.'),
            respuesta.status,
            errores,
        );
    }

    return datos as T;
}
