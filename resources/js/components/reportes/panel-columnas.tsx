import {
    DndContext,
    KeyboardSensor,
    PointerSensor,
    TouchSensor,
    closestCenter,
    useSensor,
    useSensors,
    type DragEndEvent,
    type Modifier,
} from '@dnd-kit/core';
import {
    SortableContext,
    arrayMove,
    sortableKeyboardCoordinates,
    useSortable,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Lock, Plus, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { cn } from '@/lib/utils';
import type { CampoCatalogo, ColumnaDefinicion } from './tipos';
import { ETIQUETAS_TIPO } from './tipos';

const restrictToVerticalAxis: Modifier = ({ transform }) => ({
    ...transform,
    x: 0,
});

/**
 * Columnas del reporte: arriba las elegidas, en orden (arrastrar, o tomar con
 * Espacio y mover con flechas); el encabezado se renombra ahí mismo. Abajo las
 * disponibles, agrupadas y con buscador; un clic las agrega al final.
 */
export function PanelColumnas({
    campos,
    columnas,
    alCambiar,
    maximo,
}: {
    campos: CampoCatalogo[];
    columnas: ColumnaDefinicion[];
    alCambiar: (columnas: ColumnaDefinicion[]) => void;
    maximo: number;
}) {
    const [busqueda, setBusqueda] = useState('');
    const porClave = useMemo(
        () => new Map(campos.map((c) => [c.clave, c])),
        [campos],
    );
    const elegidas = new Set(columnas.map((c) => c.campo));
    const sensores = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
        useSensor(TouchSensor, {
            activationConstraint: { delay: 160, tolerance: 6 },
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        }),
    );

    const grupos = useMemo(() => {
        const termino = busqueda.trim().toLocaleLowerCase('es-MX');
        const mapa = new Map<string, CampoCatalogo[]>();

        for (const campo of campos) {
            if (
                termino !== '' &&
                !campo.etiqueta.toLocaleLowerCase('es-MX').includes(termino)
            ) {
                continue;
            }

            mapa.set(campo.grupo, [...(mapa.get(campo.grupo) ?? []), campo]);
        }

        return [...mapa.entries()];
    }, [campos, busqueda]);

    const alSoltar = ({ active, over }: DragEndEvent) => {
        if (!over || active.id === over.id) {
            return;
        }

        const desde = columnas.findIndex((c) => c.campo === active.id);
        const hasta = columnas.findIndex((c) => c.campo === over.id);
        alCambiar(arrayMove(columnas, desde, hasta));
    };

    const alternar = (campo: string) => {
        if (elegidas.has(campo)) {
            alCambiar(columnas.filter((c) => c.campo !== campo));
        } else if (columnas.length < maximo) {
            alCambiar([...columnas, { campo, etiqueta: '' }]);
        }
    };

    return (
        <div className="space-y-4">
            {columnas.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border-strong px-4 py-5 text-center text-sm text-muted-foreground">
                    Elige abajo las columnas que quieres ver. Después podrás
                    arrastrarlas para ordenarlas.
                </p>
            ) : (
                <DndContext
                    id="reporte-columnas"
                    sensors={sensores}
                    collisionDetection={closestCenter}
                    onDragEnd={alSoltar}
                    modifiers={[restrictToVerticalAxis]}
                >
                    <SortableContext
                        items={columnas.map((c) => c.campo)}
                        strategy={verticalListSortingStrategy}
                    >
                        <ol
                            className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface"
                            aria-label="Columnas del reporte, en orden"
                        >
                            {columnas.map((columna, i) => (
                                <FilaColumna
                                    key={columna.campo}
                                    posicion={i + 1}
                                    columna={columna}
                                    campo={porClave.get(columna.campo)}
                                    alRenombrar={(etiqueta) =>
                                        alCambiar(
                                            columnas.map((c) =>
                                                c.campo === columna.campo
                                                    ? { ...c, etiqueta }
                                                    : c,
                                            ),
                                        )
                                    }
                                    alQuitar={() => alternar(columna.campo)}
                                />
                            ))}
                        </ol>
                    </SortableContext>
                </DndContext>
            )}

            <div>
                <div className="relative">
                    <Search
                        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                        aria-hidden="true"
                    />
                    <input
                        type="search"
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        placeholder="Buscar campo…"
                        aria-label="Buscar campo para agregar"
                        className="h-9 w-full rounded-md border border-input bg-surface pr-3 pl-8 text-sm outline-none placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20"
                    />
                </div>
                <div className="mt-3 max-h-72 space-y-3 overflow-y-auto pr-1">
                    {grupos.length === 0 && (
                        <p className="text-sm text-muted-foreground">
                            Ningún campo coincide con «{busqueda}».
                        </p>
                    )}
                    {grupos.map(([grupo, lista]) => (
                        <div key={grupo}>
                            <p className="mb-1.5 text-xs font-medium text-muted-foreground">
                                {grupo}
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                                {lista.map((campo) => {
                                    const activo = elegidas.has(campo.clave);

                                    return (
                                        <button
                                            key={campo.clave}
                                            type="button"
                                            onClick={() =>
                                                alternar(campo.clave)
                                            }
                                            aria-pressed={activo}
                                            disabled={
                                                !activo &&
                                                columnas.length >= maximo
                                            }
                                            title={`${ETIQUETAS_TIPO[campo.tipo]}${campo.restringido ? ' · dato protegido' : ''}`}
                                            className={cn(
                                                'inline-flex min-h-8 items-center gap-1 rounded-full border px-2.5 text-[13px] transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25 disabled:opacity-40',
                                                activo
                                                    ? 'border-primary/30 bg-secondary text-secondary-foreground'
                                                    : 'border-border bg-surface text-foreground hover:border-border-strong',
                                            )}
                                        >
                                            {!activo && (
                                                <Plus
                                                    className="size-3.5 text-muted-foreground"
                                                    aria-hidden="true"
                                                />
                                            )}
                                            {campo.etiqueta}
                                            {campo.restringido && (
                                                <Lock
                                                    className="size-3 text-muted-foreground"
                                                    aria-label="Dato protegido"
                                                />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

function FilaColumna({
    posicion,
    columna,
    campo,
    alRenombrar,
    alQuitar,
}: {
    posicion: number;
    columna: ColumnaDefinicion;
    campo: CampoCatalogo | undefined;
    alRenombrar: (etiqueta: string) => void;
    alQuitar: () => void;
}) {
    const {
        attributes,
        listeners,
        setNodeRef,
        setActivatorNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: columna.campo });
    const original = campo?.etiqueta ?? columna.campo;

    return (
        <li
            ref={setNodeRef}
            style={{ transform: CSS.Transform.toString(transform), transition }}
            className={cn(
                'relative flex items-center gap-1.5 bg-surface py-1 pr-1 pl-1',
                isDragging && 'z-10 shadow-lg ring-1 ring-border-strong',
            )}
        >
            <button
                ref={setActivatorNodeRef}
                type="button"
                {...attributes}
                {...listeners}
                aria-label={`Mover ${original}. Posición ${posicion}`}
                className="grid size-8 shrink-0 cursor-grab touch-none place-items-center rounded-md text-muted-foreground hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/25 focus-visible:outline-none active:cursor-grabbing"
            >
                <GripVertical className="size-4" aria-hidden="true" />
            </button>
            <span
                className="w-5 shrink-0 text-right text-xs text-muted-foreground tabular-nums"
                aria-hidden="true"
            >
                {posicion}
            </span>
            <input
                value={columna.etiqueta}
                onChange={(e) => alRenombrar(e.target.value)}
                placeholder={original}
                maxLength={60}
                aria-label={`Encabezado de ${original}`}
                className="h-8 min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 text-sm text-foreground outline-none placeholder:text-foreground hover:border-border focus:border-ring focus:bg-surface focus:ring-[3px] focus:ring-ring/20 focus:placeholder:text-muted-foreground/60"
            />
            {columna.etiqueta !== '' && columna.etiqueta !== original && (
                <span
                    className="hidden max-w-28 truncate text-xs text-muted-foreground sm:inline"
                    title={`Campo: ${original}`}
                >
                    {original}
                </span>
            )}
            {campo && (
                <span className="hidden shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground sm:inline">
                    {ETIQUETAS_TIPO[campo.tipo]}
                </span>
            )}
            <button
                type="button"
                onClick={alQuitar}
                aria-label={`Quitar ${original}`}
                className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-danger-soft hover:text-danger focus-visible:ring-[3px] focus-visible:ring-ring/25 focus-visible:outline-none"
            >
                <X className="size-4" aria-hidden="true" />
            </button>
        </li>
    );
}
