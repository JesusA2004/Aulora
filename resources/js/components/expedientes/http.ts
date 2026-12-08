/**
 * Peticiones JSON del módulo de expedientes (los componentes se incrustan en
 * cualquier página, así que no dependen de props de Inertia). Laravel valida
 * CSRF con la cookie XSRF-TOKEN.
 */

export class ErrorHttp extends Error {
    constructor(
        message: string,
        public estado: number,
        public errores: Record<string, string[]> = {},
    ) {
        super(message);
    }

    /** Primer mensaje de validación de un campo, o el general. */
    campo(nombre: string): string | undefined {
        return this.errores[nombre]?.[0];
    }
}

function xsrf(): string {
    const valor = document.cookie
        .split('; ')
        .find((c) => c.startsWith('XSRF-TOKEN='));

    return valor ? decodeURIComponent(valor.split('=')[1]) : '';
}

function cabeceras(extra: Record<string, string> = {}): Record<string, string> {
    return {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        'X-XSRF-TOKEN': xsrf(),
        ...extra,
    };
}

function errorDe(estado: number, cuerpo: unknown): ErrorHttp {
    const datos = (cuerpo ?? {}) as {
        message?: string;
        errors?: Record<string, string[]>;
    };
    const primero = datos.errors
        ? Object.values(datos.errors)[0]?.[0]
        : undefined;
    const mensaje =
        primero ??
        datos.message ??
        (estado === 403
            ? 'No tienes permiso para esta acción.'
            : estado === 413
              ? 'El archivo es demasiado grande.'
              : 'No se pudo completar la acción. Revisa tu conexión e intenta de nuevo.');

    return new ErrorHttp(mensaje, estado, datos.errors ?? {});
}

export async function pedirJson<T>(
    url: string,
    opciones: { metodo?: string; datos?: unknown; senal?: AbortSignal } = {},
): Promise<T> {
    const metodo = opciones.metodo ?? 'GET';
    const respuesta = await fetch(url, {
        method: metodo,
        credentials: 'same-origin',
        signal: opciones.senal,
        headers: cabeceras(
            opciones.datos !== undefined
                ? { 'Content-Type': 'application/json' }
                : {},
        ),
        body:
            opciones.datos !== undefined
                ? JSON.stringify(opciones.datos)
                : undefined,
    });
    const cuerpo = await respuesta.json().catch(() => null);

    if (!respuesta.ok) {
        throw errorDe(respuesta.status, cuerpo);
    }

    return cuerpo as T;
}

/**
 * Envío de archivos con progreso real de subida (fetch todavía no lo expone).
 */
export function subirConProgreso<T>(
    url: string,
    datos: FormData,
    alProgresar: (fraccion: number) => void,
    senal?: AbortSignal,
): Promise<T> {
    return new Promise((resolver, rechazar) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', url);
        xhr.withCredentials = true;
        Object.entries(cabeceras()).forEach(([k, v]) =>
            xhr.setRequestHeader(k, v),
        );
        xhr.upload.onprogress = (e) =>
            e.lengthComputable && alProgresar(e.loaded / e.total);
        xhr.onload = () => {
            let cuerpo: unknown = null;

            try {
                cuerpo = JSON.parse(xhr.responseText);
            } catch {
                // Respuesta no JSON (p. ej. 413 del servidor web).
            }

            if (xhr.status >= 200 && xhr.status < 300) {
                resolver(cuerpo as T);
            } else {
                rechazar(errorDe(xhr.status, cuerpo));
            }
        };
        xhr.onerror = () =>
            rechazar(
                new ErrorHttp(
                    'Se perdió la conexión durante la subida. Intenta de nuevo.',
                    0,
                ),
            );
        xhr.onabort = () => rechazar(new ErrorHttp('Subida cancelada.', 0));
        senal?.addEventListener('abort', () => xhr.abort());
        xhr.send(datos);
    });
}
