import { router } from '@inertiajs/react';

/**
 * Cambia filtros de la URL actual conservando los demás y regresando a la
 * primera página. `null` o '' quita el parámetro.
 */
export function cambiarFiltros(
    cambios: Record<string, string | number | null | undefined>,
    soloProps?: string[],
): void {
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
