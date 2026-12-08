import { urlFichasMasivas } from './tipos';

/**
 * Imprime fichas de pago de varios cargos con la vista rápida (HTML con QR,
 * tres por hoja): abre otra pestaña que lanza el diálogo de impresión.
 */
export function imprimirFichas(cargos: number[]): boolean {
    const consulta = new URLSearchParams({ cargos: cargos.join(',') });

    return (
        window.open(
            `${urlFichasMasivas}/imprimir?${consulta.toString()}`,
            '_blank',
        ) !== null
    );
}
