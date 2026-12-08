import {
    closestCenter,
    DndContext,
    DragOverlay,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import type { DragEndEvent, DragStartEvent, Modifier } from '@dnd-kit/core';
import {
    SortableContext,
    sortableKeyboardCoordinates,
    useSortable,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
    Copy,
    Eye,
    EyeOff,
    GripVertical,
    MoreHorizontal,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { bloques as registro } from '@/components/comercial/bloques/registro';
import type { BloquePagina } from '@/components/comercial/bloques/tipos';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { resumenBloque } from '@/components/studio/utilidades';
import { cn } from '@/lib/utils';

const soloVertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

export function ListaBloques({
    bloques,
    seleccionado,
    alSeleccionar,
    alMover,
    alAlternarVisible,
    alDuplicar,
    alEliminar,
}: {
    bloques: BloquePagina[];
    seleccionado: string | null;
    alSeleccionar: (id: string) => void;
    alMover: (de: number, a: number) => void;
    alAlternarVisible: (id: string) => void;
    alDuplicar: (id: string) => void;
    alEliminar: (id: string) => void;
}) {
    const [arrastrado, setArrastrado] = useState<string | null>(null);
    const sensores = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        }),
    );

    const alSoltar = ({ active, over }: DragEndEvent) => {
        setArrastrado(null);

        if (over && active.id !== over.id) {
            alMover(
                bloques.findIndex((b) => b.id === active.id),
                bloques.findIndex((b) => b.id === over.id),
            );
        }
    };

    const fantasma = bloques.find((b) => b.id === arrastrado);

    return (
        <DndContext
            sensors={sensores}
            collisionDetection={closestCenter}
            modifiers={[soloVertical]}
            onDragStart={({ active }: DragStartEvent) =>
                setArrastrado(String(active.id))
            }
            onDragEnd={alSoltar}
            onDragCancel={() => setArrastrado(null)}
            accessibility={{
                screenReaderInstructions: {
                    draggable:
                        'Para mover un bloque, pulsa espacio, usa las flechas y pulsa espacio otra vez para soltarlo.',
                },
                announcements: {
                    onDragStart: ({ active }) =>
                        `Moviendo ${etiqueta(bloques, active.id)}.`,
                    onDragOver: ({ over }) =>
                        over
                            ? `Sobre la posición ${bloques.findIndex((b) => b.id === over.id) + 1}.`
                            : '',
                    onDragEnd: ({ over }) =>
                        over
                            ? `Bloque colocado en la posición ${bloques.findIndex((b) => b.id === over.id) + 1}.`
                            : 'Movimiento cancelado.',
                    onDragCancel: () => 'Movimiento cancelado.',
                },
            }}
        >
            <SortableContext
                items={bloques.map((b) => b.id)}
                strategy={verticalListSortingStrategy}
            >
                <ul
                    className="grid grid-cols-[minmax(0,1fr)] gap-0.5"
                    aria-label="Bloques de la página"
                >
                    {bloques.map((bloque, i) => (
                        <FilaBloque
                            key={bloque.id}
                            bloque={bloque}
                            posicion={i + 1}
                            activo={bloque.id === seleccionado}
                            alSeleccionar={() => alSeleccionar(bloque.id)}
                            alAlternarVisible={() =>
                                alAlternarVisible(bloque.id)
                            }
                            alDuplicar={() => alDuplicar(bloque.id)}
                            alEliminar={() => alEliminar(bloque.id)}
                        />
                    ))}
                </ul>
            </SortableContext>
            <DragOverlay
                dropAnimation={{
                    duration: 180,
                    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                }}
            >
                {fantasma && (
                    <div className="flex h-11 items-center gap-2 rounded-lg bg-surface px-2 shadow-lg ring-1 ring-laton-400">
                        <GripVertical
                            className="size-4 text-muted-foreground"
                            aria-hidden="true"
                        />
                        <span className="truncate text-[13px] font-medium">
                            {registro[fantasma.tipo]?.etiqueta ?? fantasma.tipo}
                        </span>
                    </div>
                )}
            </DragOverlay>
        </DndContext>
    );
}

function etiqueta(bloques: BloquePagina[], id: string | number): string {
    const bloque = bloques.find((b) => b.id === id);

    return bloque ? (registro[bloque.tipo]?.etiqueta ?? bloque.tipo) : 'bloque';
}

function FilaBloque({
    bloque,
    posicion,
    activo,
    alSeleccionar,
    alAlternarVisible,
    alDuplicar,
    alEliminar,
}: {
    bloque: BloquePagina;
    posicion: number;
    activo: boolean;
    alSeleccionar: () => void;
    alAlternarVisible: () => void;
    alDuplicar: () => void;
    alEliminar: () => void;
}) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: bloque.id });
    const definicion = registro[bloque.tipo];
    const nombre = definicion?.etiqueta ?? bloque.tipo;
    const resumen = resumenBloque(bloque);

    return (
        <li
            ref={setNodeRef}
            style={{ transform: CSS.Translate.toString(transform), transition }}
            className={cn(
                'group relative flex items-center rounded-lg pr-1 transition-colors',
                activo ? 'bg-secondary' : 'hover:bg-muted',
                isDragging && 'opacity-30',
            )}
        >
            {activo && (
                <span
                    aria-hidden="true"
                    className="absolute top-2 bottom-2 left-0 w-[3px] rounded-full bg-laton-400"
                />
            )}
            <button
                type="button"
                {...attributes}
                {...listeners}
                aria-label={`Mover ${nombre}, posición ${posicion}`}
                className="grid h-11 w-7 shrink-0 cursor-grab place-items-center text-muted-foreground/70 hover:text-foreground active:cursor-grabbing"
            >
                <GripVertical className="size-4" aria-hidden="true" />
            </button>
            <button
                type="button"
                onClick={alSeleccionar}
                aria-current={activo || undefined}
                className="min-w-0 flex-1 py-1.5 text-left outline-none"
            >
                <span
                    className={cn(
                        'block truncate text-[13px] font-medium',
                        !bloque.visible &&
                            'text-muted-foreground line-through decoration-border-strong',
                    )}
                >
                    {nombre}
                </span>
                {resumen && (
                    <span className="block truncate text-xs text-muted-foreground">
                        {resumen}
                    </span>
                )}
            </button>
            <button
                type="button"
                onClick={alAlternarVisible}
                aria-label={
                    bloque.visible ? `Ocultar ${nombre}` : `Mostrar ${nombre}`
                }
                className={cn(
                    'grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-surface hover:text-foreground focus-visible:opacity-100',
                    bloque.visible &&
                        'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 max-lg:opacity-100',
                )}
            >
                {bloque.visible ? (
                    <Eye className="size-4" aria-hidden="true" />
                ) : (
                    <EyeOff className="size-4" aria-hidden="true" />
                )}
            </button>
            <DropdownMenu>
                <DropdownMenuTrigger
                    aria-label={`Más acciones de ${nombre}`}
                    className="grid size-8 place-items-center rounded-md text-muted-foreground opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-surface hover:text-foreground focus-visible:opacity-100 data-[state=open]:opacity-100 max-lg:opacity-100"
                >
                    <MoreHorizontal className="size-4" aria-hidden="true" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuItem onSelect={alDuplicar}>
                        <Copy aria-hidden="true" /> Duplicar
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={alAlternarVisible}>
                        {bloque.visible ? (
                            <EyeOff aria-hidden="true" />
                        ) : (
                            <Eye aria-hidden="true" />
                        )}{' '}
                        {bloque.visible ? 'Ocultar' : 'Mostrar'}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                        onSelect={alEliminar}
                        variant="destructive"
                    >
                        <Trash2 aria-hidden="true" /> Eliminar
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </li>
    );
}
