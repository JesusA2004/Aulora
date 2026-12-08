import type {
    ColumnDef,
    OnChangeFn,
    Row,
    RowSelectionState,
    SortingState,
    VisibilityState,
} from '@tanstack/react-table';
import {
    flexRender,
    getCoreRowModel,
    getSortedRowModel,
    useReactTable,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ArrowDown, ArrowUp, ArrowUpDown, Columns3, Check } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { CSSProperties, ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { transicion } from '@/lib/movimiento';
import { cn } from '@/lib/utils';

export type { ColumnDef } from '@tanstack/react-table';

/** Metadatos de columna que entiende la tabla. */
declare module '@tanstack/react-table' {
    interface ColumnMeta<TData, TValue> {
        /** Alinea a la derecha y usa cifras tabulares. */
        numerica?: boolean;
        /** Nombre legible para el menú de columnas. */
        etiqueta?: string;
        className?: string;
        /** Columna fija que no se puede ocultar. */
        fija?: boolean;
        _?: [TData, TValue];
    }
}

const ALTO_FILA = 44;
const UMBRAL_VIRTUAL = 120;
/** Solo las primeras filas entran escalonadas; el resto aparece de inmediato. */
const FILAS_ANIMADAS = 12;

/**
 * Tabla de datos del sistema (TanStack Table). Densidad cómoda, encabezado
 * fijo, orden, columnas configurables, selección múltiple con barra de
 * acciones masivas y virtualización automática con listas grandes.
 *
 * Con paginación del servidor, pasa `orden`/`alOrdenar` con `ordenManual`.
 */
export function TablaDatos<T>({
    columnas,
    datos,
    idFila,
    alSeleccionarFila,
    filaActiva,
    seleccionable = false,
    seleccion,
    alSeleccionar,
    accionesMasivas,
    orden,
    alOrdenar,
    ordenManual = false,
    cargando = false,
    vacio,
    columnasConfigurables = true,
    visibilidadInicial,
    claveAlmacen,
    herramientas,
    altoMaximo,
    className,
}: {
    columnas: ColumnDef<T, any>[];
    datos: T[];
    idFila: (fila: T) => string;
    alSeleccionarFila?: (fila: T) => void;
    filaActiva?: string | null;
    seleccionable?: boolean;
    seleccion?: RowSelectionState;
    alSeleccionar?: OnChangeFn<RowSelectionState>;
    accionesMasivas?: (filas: T[], limpiar: () => void) => ReactNode;
    orden?: SortingState;
    alOrdenar?: OnChangeFn<SortingState>;
    ordenManual?: boolean;
    cargando?: boolean;
    vacio?: ReactNode;
    columnasConfigurables?: boolean;
    visibilidadInicial?: VisibilityState;
    /** Guarda en localStorage qué columnas están visibles. */
    claveAlmacen?: string;
    /** Controles a la izquierda de la barra superior (búsqueda, filtros). */
    herramientas?: ReactNode;
    altoMaximo?: string;
    className?: string;
}) {
    const [ordenLocal, setOrdenLocal] = useState<SortingState>([]);
    const [seleccionLocal, setSeleccionLocal] = useState<RowSelectionState>({});
    // Empieza igual en servidor y navegador; las preferencias guardadas y las
    // que dependen del ancho de pantalla se aplican después de montar, para
    // que la hidratación no encuentre diferencias.
    const [visibilidad, setVisibilidad] = useState<VisibilityState>({});
    const visibilidadAlMontar = useRef(visibilidadInicial);
    useEffect(() => {
        if (claveAlmacen) {
            const guardada = window.localStorage.getItem(
                `tabla:${claveAlmacen}`,
            );

            if (guardada) {
                try {
                    setVisibilidad(JSON.parse(guardada) as VisibilityState);

                    return;
                } catch {
                    // Preferencia corrupta: se ignora.
                }
            }
        }

        setVisibilidad(visibilidadAlMontar.current ?? {});
    }, [claveAlmacen]);

    const columnasFinales: ColumnDef<T, any>[] = seleccionable
        ? [
              {
                  id: '__seleccion',
                  enableSorting: false,
                  enableHiding: false,
                  meta: { className: 'w-10', fija: true },
                  header: ({ table }) => (
                      <Casilla
                          marcada={table.getIsAllRowsSelected()}
                          parcial={table.getIsSomeRowsSelected()}
                          alCambiar={() => table.toggleAllRowsSelected()}
                          etiqueta="Seleccionar todas las filas"
                      />
                  ),
                  cell: ({ row }) => (
                      <Casilla
                          marcada={row.getIsSelected()}
                          alCambiar={() => row.toggleSelected()}
                          etiqueta="Seleccionar fila"
                      />
                  ),
              },
              ...columnas,
          ]
        : columnas;

    const tabla = useReactTable({
        data: datos,
        columns: columnasFinales,
        getRowId: idFila,
        state: {
            sorting: orden ?? ordenLocal,
            rowSelection: seleccion ?? seleccionLocal,
            columnVisibility: visibilidad,
        },
        onSortingChange: alOrdenar ?? setOrdenLocal,
        onRowSelectionChange: alSeleccionar ?? setSeleccionLocal,
        onColumnVisibilityChange: (cambio) => {
            setVisibilidad((previa) => {
                const nueva =
                    typeof cambio === 'function' ? cambio(previa) : cambio;

                if (claveAlmacen) {
                    window.localStorage.setItem(
                        `tabla:${claveAlmacen}`,
                        JSON.stringify(nueva),
                    );
                }

                return nueva;
            });
        },
        manualSorting: ordenManual,
        enableRowSelection: seleccionable,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: ordenManual ? undefined : getSortedRowModel(),
    });

    const filas = tabla.getRowModel().rows;
    const contenedor = useRef<HTMLDivElement>(null);
    const virtual = filas.length > UMBRAL_VIRTUAL;
    const virtualizador = useVirtualizer({
        count: filas.length,
        getScrollElement: () => contenedor.current,
        estimateSize: () => ALTO_FILA,
        overscan: 12,
        enabled: virtual,
    });

    const seleccionadas = tabla
        .getSelectedRowModel()
        .rows.map((r) => r.original);
    const limpiar = () => tabla.resetRowSelection();
    const ocultables = tabla
        .getAllLeafColumns()
        .filter((c) => c.getCanHide() && !c.columnDef.meta?.fija);
    const filasVisibles = virtual ? virtualizador.getVirtualItems() : null;
    const relleno =
        filasVisibles && filasVisibles.length > 0
            ? {
                  arriba: filasVisibles[0].start,
                  abajo:
                      virtualizador.getTotalSize() -
                      filasVisibles[filasVisibles.length - 1].end,
              }
            : { arriba: 0, abajo: 0 };

    const renderFila = (
        fila: Row<T>,
        indiceVirtual?: number,
        indiceEntrada?: number,
    ) => (
        <tr
            key={fila.id}
            data-index={indiceVirtual}
            data-state={
                fila.getIsSelected()
                    ? 'selected'
                    : filaActiva === fila.id
                      ? 'active'
                      : undefined
            }
            onClick={
                alSeleccionarFila
                    ? () => alSeleccionarFila(fila.original)
                    : undefined
            }
            className={cn(
                'group/fila border-b border-border transition-colors duration-150 last:border-b-0',
                alSeleccionarFila
                    ? 'cursor-pointer hover:bg-accent/60'
                    : 'hover:bg-muted/45',
                'data-[state=active]:bg-accent data-[state=selected]:bg-secondary/55',
                indiceEntrada !== undefined &&
                    indiceEntrada < FILAS_ANIMADAS &&
                    'entrada-escalonada',
            )}
            style={
                virtual
                    ? { height: ALTO_FILA }
                    : indiceEntrada !== undefined &&
                        indiceEntrada < FILAS_ANIMADAS
                      ? ({ '--i': indiceEntrada } as CSSProperties)
                      : undefined
            }
        >
            {fila.getVisibleCells().map((celda) => (
                <td
                    key={celda.id}
                    onClick={
                        celda.column.id === '__seleccion'
                            ? (e) => e.stopPropagation()
                            : undefined
                    }
                    className={cn(
                        'h-11 px-3 align-middle text-sm first:pl-4 last:pr-4',
                        celda.column.columnDef.meta?.numerica &&
                            'cifras text-right',
                        celda.column.columnDef.meta?.className,
                    )}
                >
                    {flexRender(
                        celda.column.columnDef.cell,
                        celda.getContext(),
                    )}
                </td>
            ))}
        </tr>
    );

    return (
        <div
            className={cn(
                'relative overflow-hidden rounded-xl border border-border bg-surface shadow-xs',
                className,
            )}
        >
            {(herramientas ||
                (columnasConfigurables && ocultables.length > 0)) && (
                <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2.5">
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                        {herramientas}
                    </div>
                    {columnasConfigurables && ocultables.length > 0 && (
                        <DropdownMenu>
                            <DropdownMenuTrigger className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
                                <Columns3
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Columnas
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-56">
                                <DropdownMenuLabel>
                                    Columnas visibles
                                </DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                {ocultables.map((columna) => (
                                    <DropdownMenuCheckboxItem
                                        key={columna.id}
                                        checked={columna.getIsVisible()}
                                        onCheckedChange={(v) =>
                                            columna.toggleVisibility(Boolean(v))
                                        }
                                        onSelect={(e) => e.preventDefault()}
                                    >
                                        {columna.columnDef.meta?.etiqueta ??
                                            columna.id}
                                    </DropdownMenuCheckboxItem>
                                ))}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                </div>
            )}

            <div
                ref={contenedor}
                className="scroll-fino overflow-auto"
                style={{
                    maxHeight: altoMaximo ?? (virtual ? '70vh' : undefined),
                }}
            >
                <table className="w-full border-separate border-spacing-0 text-left">
                    <thead className="sticky top-0 z-10 bg-surface/95 backdrop-blur-sm">
                        {tabla.getHeaderGroups().map((grupo) => (
                            <tr key={grupo.id}>
                                {grupo.headers.map((encabezado) => {
                                    const meta =
                                        encabezado.column.columnDef.meta;
                                    const ordenable =
                                        encabezado.column.getCanSort();
                                    const direccion =
                                        encabezado.column.getIsSorted();

                                    return (
                                        <th
                                            key={encabezado.id}
                                            scope="col"
                                            aria-sort={
                                                direccion === 'asc'
                                                    ? 'ascending'
                                                    : direccion === 'desc'
                                                      ? 'descending'
                                                      : undefined
                                            }
                                            className={cn(
                                                'h-10 border-b border-border px-3 text-xs font-medium whitespace-nowrap text-muted-foreground first:pl-4 last:pr-4',
                                                meta?.numerica && 'text-right',
                                                meta?.className,
                                            )}
                                        >
                                            {encabezado.isPlaceholder ? null : ordenable ? (
                                                <button
                                                    type="button"
                                                    onClick={encabezado.column.getToggleSortingHandler()}
                                                    className={cn(
                                                        '-mx-1 inline-flex items-center gap-1 rounded px-1 py-0.5 transition-colors hover:text-foreground',
                                                        direccion &&
                                                            'text-foreground',
                                                        meta?.numerica &&
                                                            'flex-row-reverse',
                                                    )}
                                                >
                                                    {flexRender(
                                                        encabezado.column
                                                            .columnDef.header,
                                                        encabezado.getContext(),
                                                    )}
                                                    {direccion === 'asc' ? (
                                                        <ArrowUp
                                                            className="size-3.5"
                                                            aria-hidden="true"
                                                        />
                                                    ) : direccion === 'desc' ? (
                                                        <ArrowDown
                                                            className="size-3.5"
                                                            aria-hidden="true"
                                                        />
                                                    ) : (
                                                        <ArrowUpDown
                                                            className="size-3.5 opacity-40"
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                </button>
                                            ) : (
                                                flexRender(
                                                    encabezado.column.columnDef
                                                        .header,
                                                    encabezado.getContext(),
                                                )
                                            )}
                                        </th>
                                    );
                                })}
                            </tr>
                        ))}
                    </thead>
                    <tbody
                        className={cn(
                            cargando && 'opacity-55 transition-opacity',
                        )}
                    >
                        {cargando && filas.length === 0
                            ? Array.from({ length: 8 }, (_, i) => (
                                  <tr
                                      key={`esqueleto-${i}`}
                                      className="border-b border-border"
                                  >
                                      {tabla
                                          .getVisibleLeafColumns()
                                          .map((c) => (
                                              <td
                                                  key={c.id}
                                                  className="h-11 px-3 first:pl-4"
                                              >
                                                  <Skeleton className="h-3.5 w-[70%] rounded-sm" />
                                              </td>
                                          ))}
                                  </tr>
                              ))
                            : virtual && filasVisibles
                              ? [
                                    relleno.arriba > 0 && (
                                        <tr
                                            key="__arriba"
                                            style={{ height: relleno.arriba }}
                                        />
                                    ),
                                    ...filasVisibles.map((v) =>
                                        renderFila(filas[v.index], v.index),
                                    ),
                                    relleno.abajo > 0 && (
                                        <tr
                                            key="__abajo"
                                            style={{ height: relleno.abajo }}
                                        />
                                    ),
                                ]
                              : filas.map((fila, i) =>
                                    renderFila(fila, undefined, i),
                                )}
                    </tbody>
                </table>
                {!cargando && filas.length === 0 && vacio}
            </div>

            <AnimatePresence>
                {seleccionable &&
                    seleccionadas.length > 0 &&
                    accionesMasivas && (
                        <motion.div
                            initial={{ y: 16, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            exit={{ y: 16, opacity: 0 }}
                            transition={transicion.resorte}
                            className="pointer-events-auto sticky bottom-3 z-20 mx-auto mb-3 flex w-fit items-center gap-3 rounded-xl bg-primary py-1.5 pr-1.5 pl-4 text-sm text-primary-foreground shadow-lg"
                            role="toolbar"
                            aria-label="Acciones para la selección"
                        >
                            <span className="cifras font-medium">
                                {seleccionadas.length}{' '}
                                {seleccionadas.length === 1
                                    ? 'seleccionado'
                                    : 'seleccionados'}
                            </span>
                            <span
                                className="h-5 w-px bg-primary-foreground/20"
                                aria-hidden="true"
                            />
                            <div className="flex items-center gap-1">
                                {accionesMasivas(seleccionadas, limpiar)}
                            </div>
                            <button
                                type="button"
                                onClick={limpiar}
                                className="rounded-md px-2 py-1 text-primary-foreground/70 hover:bg-primary-foreground/10 hover:text-primary-foreground"
                            >
                                Quitar selección
                            </button>
                        </motion.div>
                    )}
            </AnimatePresence>
        </div>
    );
}

function Casilla({
    marcada,
    parcial = false,
    alCambiar,
    etiqueta,
}: {
    marcada: boolean;
    parcial?: boolean;
    alCambiar: () => void;
    etiqueta: string;
}) {
    return (
        <button
            type="button"
            role="checkbox"
            aria-checked={parcial ? 'mixed' : marcada}
            aria-label={etiqueta}
            onClick={alCambiar}
            className={cn(
                'grid size-4 place-items-center rounded-[4px] border border-border-strong bg-surface transition-colors',
                (marcada || parcial) &&
                    'border-primary bg-primary text-primary-foreground',
            )}
        >
            {marcada ? (
                <Check className="size-3" strokeWidth={3} aria-hidden="true" />
            ) : parcial ? (
                <span className="h-0.5 w-2 rounded bg-current" />
            ) : null}
        </button>
    );
}
