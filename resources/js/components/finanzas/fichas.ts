import { urlFichasMasivas } from './tipos';

function leerCookie(nombre: string): string | null {
    const par = document.cookie
        .split('; ')
        .find((c) => c.startsWith(`${nombre}=`));

    return par ? decodeURIComponent(par.split('=').slice(1).join('=')) : null;
}

/**
 * Imprime fichas de pago de varios cargos (ruta del módulo de punto de venta):
 * POST con `cargos[]` y abre el PDF resultante en otra pestaña.
 */
export async function imprimirFichas(cargos: number[]): Promise<boolean> {
    const ventana = window.open('', '_blank');
    const cuerpo = new FormData();
    cargos.forEach((id) => cuerpo.append('cargos[]', String(id)));

    try {
        const respuesta = await fetch(urlFichasMasivas, {
            method: 'POST',
            body: cuerpo,
            credentials: 'same-origin',
            headers: {
                'X-XSRF-TOKEN': leerCookie('XSRF-TOKEN') ?? '',
                Accept: 'application/pdf',
            },
        });

        if (!respuesta.ok) {
            ventana?.close();

            return false;
        }

        const url = URL.createObjectURL(await respuesta.blob());

        if (ventana) {
            ventana.location.href = url;
        } else {
            window.location.href = url;
        }

        return true;
    } catch {
        ventana?.close();

        return false;
    }
}
