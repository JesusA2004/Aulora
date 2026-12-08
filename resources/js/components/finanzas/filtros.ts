import { router } from '@inertiajs/react';

/** Cambia parámetros de la URL actual (vacío = quitar) y recarga conservando estado. */
export function cambiarFiltros(
    cambios: Record<string, string | number | null | undefined>,
    soloProps?: string[],
) {
    const url = new URL(window.location.href);
    const consulta = Object.fromEntries(url.searchParams.entries());
    delete consulta.page;

    for (const [clave, valor] of Object.entries(cambios)) {
        if (valor === null || valor === undefined || valor === '') {
            delete consulta[clave];
        } else {
            consulta[clave] = String(valor);
        }
    }

    router.get(url.pathname, consulta, {
        preserveState: true,
        preserveScroll: true,
        replace: true,
        only: soloProps,
    });
}

export const centavos = (v: string | number | null | undefined) =>
    Math.round(Number(v ?? 0) * 100);
