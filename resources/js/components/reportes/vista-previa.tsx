import { AlertTriangle, TableProperties } from 'lucide-react';
import { useMemo } from 'react';
import type { ColumnDef } from '@/components/sistema/tabla-datos';
import { TablaDatos } from '@/components/sistema/tabla-datos';
import { Vacio } from '@/components/sistema/vacio';
import { formatoNumero } from '@/lib/formato';
import { GraficaPrevia } from './grafica-previa';
import type { ResultadoVistaPrevia } from './tipos';
import { esNumerico } from './tipos';

type Fila = { _i: number } & Record<string, string | number>;

/**
 * Vista previa en vivo: cifras clave, avisos, gráfica, resumen por grupo y las
 * primeras filas en la tabla del sistema. Los textos ya llegan formateados por
 * el servidor (iguales al PDF).
 */
export function VistaPrevia({
    resultado,
    cargando,
    acento,
    paleta,
}: {
    resultado: ResultadoVistaPrevia;
    cargando: boolean;
    acento: string;
    paleta: string[];
}) {
    const columnas = useMemo<ColumnDef<Fila>[]>(
        () =>
            resultado.columnas.map((c, i) => ({
                id: `c${i}`,
                accessorKey: `c${i}`,
                header: c.etiqueta,
                enableSorting: false,
                meta: {
                    numerica: esNumerico(c.tipo),
                    etiqueta: c.etiqueta,
                    className:
                        c.tipo === 'texto'
                            ? 'min-w-40 max-w-80'
                            : 'whitespace-nowrap',
                },
                cell: ({ getValue }) => {
                    const valor = String(getValue() ?? '');

                    return valor === '—' ? (
                        <span className="text-muted-foreground/60">—</span>
                    ) : (
                        valor
                    );
                },
            })),
        [resultado.columnas],
    );
    const datos = useMemo<Fila[]>(
        () =>
            resultado.filas.map(
                (fila, i) =>
                    Object.fromEntries([
                        ['_i', i],
                        ...fila.map((v, j) => [`c${j}`, v]),
                    ]) as Fila,
            ),
        [resultado.filas],
    );
    const totales = resultado.totales
        ? resultado.columnas
              .map((c, i) => ({
                  etiqueta: c.etiqueta,
                  valor: resultado.totales![i],
              }))
              .filter((t, i) => i > 0 || t.valor !== 'Total')
              .filter((t) => t.valor !== null && t.valor !== '')
        : [];
    const indiceSubtotal = resultado.columnas.findIndex((c) =>
        esNumerico(c.tipo),
    );

    return (
        <div className="space-y-4" aria-busy={cargando}>
            <dl className="flex flex-wrap gap-x-6 gap-y-2">
                <div>
                    <dt className="text-xs text-muted-foreground">Registros</dt>
                    <dd className="font-display text-xl font-bold tabular-nums">
                        {formatoNumero(resultado.total)}
                    </dd>
                </div>
                {resultado.agrupado_por && resultado.grupos && (
                    <div className="border-l border-border pl-6">
                        <dt className="text-xs text-muted-foreground">
                            Grupos por{' '}
                            {resultado.agrupado_por.toLocaleLowerCase('es-MX')}
                        </dt>
                        <dd className="font-display text-xl font-bold tabular-nums">
                            {formatoNumero(resultado.grupos.length)}
                        </dd>
                    </div>
                )}
                {totales.slice(0, 2).map((t) => (
                    <div
                        key={t.etiqueta}
                        className="border-l border-border pl-6"
                    >
                        <dt className="text-xs text-muted-foreground">
                            {t.etiqueta}
                        </dt>
                        <dd className="font-display text-xl font-bold tabular-nums">
                            {t.valor}
                        </dd>
                    </div>
                ))}
            </dl>

            {resultado.filtros_texto.length > 0 && (
                <ul
                    className="flex flex-wrap gap-1.5"
                    aria-label="Filtros aplicados"
                >
                    {resultado.filtros_texto.map((f) => (
                        <li
                            key={f}
                            className="rounded-full bg-secondary px-2.5 py-0.5 text-xs text-secondary-foreground"
                        >
                            {f}
                        </li>
                    ))}
                </ul>
            )}

            {resultado.avisos.map((aviso) => (
                <p
                    key={aviso}
                    className="flex items-start gap-2 rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning"
                >
                    <AlertTriangle
                        className="mt-0.5 size-4 shrink-0"
                        aria-hidden="true"
                    />
                    {aviso}
                </p>
            ))}

            {resultado.grafica && (
                <figure className="rounded-xl border border-border bg-surface p-4">
                    <figcaption className="mb-3 text-sm font-semibold">
                        {resultado.grafica.titulo}
                    </figcaption>
                    <GraficaPrevia
                        grafica={resultado.grafica}
                        acento={acento}
                        paleta={paleta}
                    />
                </figure>
            )}

            {resultado.grupos && resultado.grupos.length > 0 && (
                <details className="group rounded-xl border border-border bg-surface">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-medium">
                        Resumen por{' '}
                        {resultado.agrupado_por?.toLocaleLowerCase('es-MX')}
                        <span className="text-xs font-normal text-muted-foreground group-open:hidden">
                            Ver {resultado.grupos.length} grupos
                        </span>
                    </summary>
                    <table className="w-full border-t border-border text-sm">
                        <thead className="text-xs text-muted-foreground">
                            <tr>
                                <th className="px-4 py-2 text-left font-medium">
                                    {resultado.agrupado_por}
                                </th>
                                <th className="px-4 py-2 text-right font-medium">
                                    Registros
                                </th>
                                {indiceSubtotal >= 0 && (
                                    <th className="px-4 py-2 text-right font-medium">
                                        {
                                            resultado.columnas[indiceSubtotal]
                                                .etiqueta
                                        }
                                    </th>
                                )}
                            </tr>
                        </thead>
                        <tbody>
                            {resultado.grupos.map((g) => (
                                <tr
                                    key={g.etiqueta}
                                    className="border-t border-border"
                                >
                                    <td className="px-4 py-1.5">
                                        {g.etiqueta}
                                    </td>
                                    <td className="px-4 py-1.5 text-right tabular-nums">
                                        {formatoNumero(g.conteo)}
                                    </td>
                                    {indiceSubtotal >= 0 && (
                                        <td className="px-4 py-1.5 text-right tabular-nums">
                                            {g.subtotales[indiceSubtotal] ??
                                                '—'}
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </details>
            )}

            <TablaDatos<Fila>
                columnas={columnas}
                datos={datos}
                idFila={(f) => String(f._i)}
                cargando={cargando && datos.length === 0}
                columnasConfigurables={false}
                altoMaximo="560px"
                vacio={
                    <Vacio
                        compacto
                        icono={TableProperties}
                        titulo="Sin registros"
                        descripcion="Ningún registro cumple los filtros. Prueba quitando alguno."
                    />
                }
            />

            <p className="text-xs text-muted-foreground">
                {resultado.total > resultado.filas.length
                    ? `Vista previa de las primeras ${formatoNumero(resultado.filas.length)} filas de ${formatoNumero(resultado.total)}. El PDF y el Excel incluyen todas.`
                    : `Se muestran las ${formatoNumero(resultado.total)} filas.`}
                {resultado.agrupado_por &&
                    ' En el PDF cada grupo lleva su encabezado y subtotales.'}
            </p>
        </div>
    );
}
