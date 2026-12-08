import { toast } from 'sonner';

/**
 * Peticiones del constructor de reportes que no son visitas de Inertia:
 * vista previa (JSON), PDF en línea y descargas. Laravel valida el CSRF con
 * la cookie XSRF-TOKEN.
 */
function tokenXsrf(): string {
    const cookie = document.cookie
        .split('; ')
        .find((c) => c.startsWith('XSRF-TOKEN='));

    return cookie ? decodeURIComponent(cookie.split('=')[1]) : '';
}

export class ErrorReporte extends Error {
    constructor(
        message: string,
        public readonly estado: number,
        public readonly errores: Record<string, string[]> = {},
    ) {
        super(message);
    }
}

async function error(respuesta: Response): Promise<ErrorReporte> {
    let mensaje =
        'No se pudo completar la operación. Revisa tu conexión e intenta de nuevo.';
    let errores: Record<string, string[]> = {};

    try {
        const cuerpo = (await respuesta.json()) as {
            message?: string;
            errors?: Record<string, string[]>;
        };
        errores = cuerpo.errors ?? {};
        mensaje = Object.values(errores)[0]?.[0] ?? cuerpo.message ?? mensaje;
    } catch {
        // Respuesta sin JSON.
    }

    if (
        respuesta.status === 403 &&
        mensaje === 'This action is unauthorized.'
    ) {
        mensaje = 'No tienes permiso para esta acción.';
    }

    if (respuesta.status === 419) {
        mensaje = 'Tu sesión expiró. Recarga la página para continuar.';
    }

    return new ErrorReporte(mensaje, respuesta.status, errores);
}

export async function enviar(
    url: string,
    cuerpo: unknown,
    signal?: AbortSignal,
): Promise<Response> {
    const respuesta = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'X-XSRF-TOKEN': tokenXsrf(),
        },
        credentials: 'same-origin',
        body: JSON.stringify(cuerpo),
        signal,
    });

    if (!respuesta.ok) {
        throw await error(respuesta);
    }

    return respuesta;
}

export async function obtenerJson<T>(
    url: string,
    signal?: AbortSignal,
): Promise<T> {
    const respuesta = await fetch(url, {
        headers: { Accept: 'application/json' },
        credentials: 'same-origin',
        signal,
    });

    if (!respuesta.ok) {
        throw await error(respuesta);
    }

    return (await respuesta.json()) as T;
}

function nombreArchivo(respuesta: Response, respaldo: string): string {
    const disposicion = respuesta.headers.get('Content-Disposition') ?? '';
    const coincidencia = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(
        disposicion,
    );

    return coincidencia ? decodeURIComponent(coincidencia[1]) : respaldo;
}

function guardarBlob(blob: Blob, nombre: string) {
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Descarga un archivo (GET o POST) y muestra el error legible si el servidor
 * no pudo generarlo (p. ej. el servicio de impresión no está disponible).
 */
export async function descargar(
    url: string,
    cuerpo?: unknown,
    respaldo = 'reporte',
): Promise<boolean> {
    const aviso = toast.loading('Generando archivo…');

    try {
        const respuesta =
            cuerpo === undefined
                ? await fetch(url, {
                      headers: {
                          Accept: 'application/pdf, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/json',
                      },
                      credentials: 'same-origin',
                  })
                : await enviar(url, cuerpo);

        if (!respuesta.ok) {
            throw await error(respuesta);
        }

        guardarBlob(await respuesta.blob(), nombreArchivo(respuesta, respaldo));
        toast.success('Archivo descargado.', { id: aviso });

        return true;
    } catch (e) {
        toast.error(
            e instanceof Error ? e.message : 'No se pudo generar el archivo.',
            { id: aviso },
        );

        return false;
    }
}
