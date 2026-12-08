import {
    closestCenter,
    DndContext,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import {
    arrayMove,
    SortableContext,
    sortableKeyboardCoordinates,
    useSortable,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
    ChevronDown,
    Copy,
    GripVertical,
    ImageIcon,
    Plus,
    Replace,
    Trash2,
    X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useId, useState } from 'react';
import type {
    CampoEsquema,
    EnlaceBloque,
    ImagenBloque,
} from '@/components/comercial/bloques/tipos';
import { Campo, claseControl } from '@/components/sistema/campo';
import { Selector } from '@/components/sistema/selector';
import { SelectorMedios } from '@/components/studio/selector-medios';
import {
    clonar,
    elementoInicial,
    enlaceValido,
    valorInicial,
} from '@/components/studio/utilidades';
import { transicion } from '@/lib/movimiento';
import { cn } from '@/lib/utils';

export type AlCambiarCampo = (valor: unknown, agrupar?: string) => void;

/** Paleta de marca para campos de color sin opciones propias. */
const PALETA: Record<string, { etiqueta: string; clase: string }> = {
    bosque: { etiqueta: 'Bosque', clase: 'bg-bosque-800' },
    salvia: { etiqueta: 'Salvia', clase: 'bg-salvia-200' },
    laton: { etiqueta: 'Latón', clase: 'bg-laton-400' },
    papel: { etiqueta: 'Papel', clase: 'bg-papel' },
    blanco: { etiqueta: 'Blanco', clase: 'bg-white' },
    tinta: { etiqueta: 'Tinta', clase: 'bg-tinta' },
    lago: { etiqueta: 'Lago', clase: 'bg-lago-500' },
    ladrillo: { etiqueta: 'Ladrillo', clase: 'bg-ladrillo-500' },
};

/** Sugerencias para enlaces: anclas comunes y páginas del sitio. */
export type SugerenciaEnlace = { valor: string; etiqueta: string };

export function CampoFormulario({
    campo,
    valor,
    alCambiar,
    ruta,
    sugerencias,
}: {
    campo: CampoEsquema;
    valor: unknown;
    alCambiar: AlCambiarCampo;
    /** Identifica el campo para agrupar pasos de deshacer. */
    ruta: string;
    sugerencias: SugerenciaEnlace[];
}) {
    switch (campo.tipo) {
        case 'texto':
        case 'textoLargo': {
            const texto = typeof valor === 'string' ? valor : '';
            const largo = campo.tipo === 'textoLargo';

            return (
                <Campo
                    etiqueta={
                        <span className="flex items-baseline justify-between gap-2">
                            {campo.etiqueta}
                            {campo.maximo && (
                                <span
                                    className={cn(
                                        'cifras text-xs font-normal',
                                        texto.length > campo.maximo
                                            ? 'text-danger'
                                            : 'text-muted-foreground',
                                    )}
                                >
                                    {texto.length}/{campo.maximo}
                                </span>
                            )}
                        </span>
                    }
                    ayuda={campo.ayuda}
                >
                    {(props) =>
                        largo ? (
                            <textarea
                                {...props}
                                value={texto}
                                maxLength={campo.maximo}
                                rows={Math.min(
                                    8,
                                    Math.max(3, Math.ceil(texto.length / 38)),
                                )}
                                onChange={(e) =>
                                    alCambiar(e.target.value, ruta)
                                }
                                className={cn(
                                    claseControl,
                                    'h-auto resize-y py-2 leading-relaxed',
                                )}
                            />
                        ) : (
                            <input
                                {...props}
                                value={texto}
                                maxLength={campo.maximo}
                                onChange={(e) =>
                                    alCambiar(e.target.value, ruta)
                                }
                                className={claseControl}
                            />
                        )
                    }
                </Campo>
            );
        }

        case 'imagen':
            return (
                <CampoImagen
                    campo={campo}
                    valor={(valor as ImagenBloque) ?? null}
                    alCambiar={alCambiar}
                    ruta={ruta}
                />
            );

        case 'enlace':
            return (
                <CampoEnlace
                    campo={campo}
                    valor={valor as EnlaceBloque | undefined}
                    alCambiar={alCambiar}
                    ruta={ruta}
                    sugerencias={sugerencias}
                />
            );

        case 'color': {
            const opciones = campo.opciones?.length
                ? campo.opciones
                : Object.keys(PALETA);

            return (
                <fieldset className="grid gap-2">
                    <legend className="mb-1.5 text-[13px] font-medium">
                        {campo.etiqueta}
                    </legend>
                    <div className="flex flex-wrap gap-2">
                        {opciones.map((opcion) => {
                            const muestra = PALETA[opcion];
                            const activo = valor === opcion;

                            return (
                                <button
                                    key={opcion}
                                    type="button"
                                    onClick={() => alCambiar(opcion)}
                                    aria-pressed={activo}
                                    title={muestra?.etiqueta ?? opcion}
                                    className={cn(
                                        'relative size-9 rounded-full ring-1 ring-border ring-offset-2 ring-offset-surface transition-shadow outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                        muestra?.clase,
                                        activo && 'ring-2 ring-laton-400',
                                    )}
                                    style={
                                        !muestra && opcion.startsWith('#')
                                            ? { backgroundColor: opcion }
                                            : undefined
                                    }
                                >
                                    <span className="sr-only">
                                        {muestra?.etiqueta ?? opcion}
                                    </span>
                                    {!muestra && !opcion.startsWith('#') && (
                                        <span className="text-[10px]">
                                            {opcion.slice(0, 3)}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </fieldset>
            );
        }

        case 'seleccion': {
            const actual =
                typeof valor === 'string'
                    ? valor
                    : (campo.opciones[0]?.valor ?? '');
            const corto =
                campo.opciones.length <= 4 &&
                campo.opciones.every((o) => o.etiqueta.length <= 12);

            if (corto) {
                return (
                    <Segmentado
                        etiqueta={campo.etiqueta}
                        opciones={campo.opciones}
                        valor={actual}
                        alCambiar={(v) => alCambiar(v)}
                    />
                );
            }

            return (
                <Campo etiqueta={campo.etiqueta}>
                    {(props) => (
                        <Selector
                            id={props.id}
                            opciones={campo.opciones.map((o) => ({
                                valor: o.valor,
                                etiqueta: o.etiqueta,
                            }))}
                            valor={actual}
                            alCambiar={(v) =>
                                alCambiar(v ?? campo.opciones[0]?.valor ?? '')
                            }
                        />
                    )}
                </Campo>
            );
        }

        case 'interruptor':
            return (
                <Interruptor
                    etiqueta={campo.etiqueta}
                    valor={valor === true}
                    alCambiar={(v) => alCambiar(v)}
                />
            );

        case 'lista':
            return (
                <CampoLista
                    campo={campo}
                    valor={Array.isArray(valor) ? valor : []}
                    alCambiar={alCambiar}
                    ruta={ruta}
                    sugerencias={sugerencias}
                />
            );
    }
}

export function Segmentado({
    etiqueta,
    opciones,
    valor,
    alCambiar,
}: {
    etiqueta: string;
    opciones: { valor: string; etiqueta: string }[];
    valor: string;
    alCambiar: (valor: string) => void;
}) {
    const id = useId();

    return (
        <div className="grid gap-1.5">
            <span id={id} className="text-[13px] font-medium">
                {etiqueta}
            </span>
            <div
                role="radiogroup"
                aria-labelledby={id}
                className="relative flex rounded-md bg-muted p-0.5"
            >
                {opciones.map((opcion) => {
                    const activo = opcion.valor === valor;

                    return (
                        <button
                            key={opcion.valor}
                            type="button"
                            role="radio"
                            aria-checked={activo}
                            onClick={() => alCambiar(opcion.valor)}
                            className={cn(
                                'relative z-10 h-8 flex-1 rounded-[6px] px-2 text-[13px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                activo
                                    ? 'text-foreground'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            {activo && (
                                <motion.span
                                    layoutId={`${id}-activo`}
                                    transition={transicion.resorte}
                                    className="absolute inset-0 -z-10 rounded-[6px] bg-surface shadow-xs"
                                />
                            )}
                            {opcion.etiqueta}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

export function Interruptor({
    etiqueta,
    valor,
    alCambiar,
    ayuda,
}: {
    etiqueta: string;
    valor: boolean;
    alCambiar: (valor: boolean) => void;
    ayuda?: string;
}) {
    return (
        <label className="flex cursor-pointer items-start justify-between gap-4">
            <span className="grid gap-0.5">
                <span className="text-[13px] font-medium">{etiqueta}</span>
                {ayuda && (
                    <span className="text-xs text-muted-foreground">
                        {ayuda}
                    </span>
                )}
            </span>
            <button
                type="button"
                role="switch"
                aria-checked={valor}
                onClick={() => alCambiar(!valor)}
                className={cn(
                    'relative mt-0.5 inline-flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30',
                    valor ? 'bg-primary' : 'bg-border-strong',
                )}
            >
                <motion.span
                    layout
                    transition={transicion.resorte}
                    className={cn(
                        'size-5 rounded-full bg-surface shadow-xs',
                        valor && 'ml-auto',
                    )}
                />
            </button>
        </label>
    );
}

function CampoImagen({
    campo,
    valor,
    alCambiar,
    ruta,
}: {
    campo: Extract<CampoEsquema, { tipo: 'imagen' }>;
    valor: ImagenBloque;
    alCambiar: AlCambiarCampo;
    ruta: string;
}) {
    const [abierto, setAbierto] = useState(false);

    return (
        <div className="grid gap-1.5">
            <span className="text-[13px] font-medium">{campo.etiqueta}</span>
            <div className="overflow-hidden rounded-xl border border-border bg-surface">
                <button
                    type="button"
                    onClick={() => setAbierto(true)}
                    className="group relative block aspect-[16/9] w-full bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                >
                    {valor?.url ? (
                        <>
                            <img
                                src={valor.url}
                                alt=""
                                className="size-full object-cover"
                            />
                            <span className="absolute inset-0 grid place-items-center bg-tinta/0 text-sm font-medium text-white opacity-0 transition group-hover:bg-tinta/45 group-hover:opacity-100">
                                <span className="flex items-center gap-1.5">
                                    <Replace
                                        className="size-4"
                                        aria-hidden="true"
                                    />{' '}
                                    Cambiar imagen
                                </span>
                            </span>
                        </>
                    ) : (
                        <span className="grid size-full place-items-center text-sm text-muted-foreground">
                            <span className="flex flex-col items-center gap-1.5">
                                <ImageIcon
                                    className="size-6"
                                    aria-hidden="true"
                                />
                                Elegir imagen
                            </span>
                        </span>
                    )}
                </button>
                {valor?.url && (
                    <div className="flex items-center gap-2 border-t border-border p-2">
                        <input
                            aria-label="Texto alternativo"
                            placeholder="Describe la imagen (accesibilidad)"
                            value={valor.alt ?? ''}
                            onChange={(e) =>
                                alCambiar(
                                    { ...valor, alt: e.target.value },
                                    `${ruta}.alt`,
                                )
                            }
                            className={cn(claseControl, 'h-8 text-[13px]')}
                        />
                        <button
                            type="button"
                            onClick={() => alCambiar(null)}
                            className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-danger"
                            aria-label="Quitar imagen"
                        >
                            <X className="size-4" aria-hidden="true" />
                        </button>
                    </div>
                )}
            </div>
            {campo.ayuda && (
                <p className="text-xs text-muted-foreground">{campo.ayuda}</p>
            )}
            <SelectorMedios
                abierto={abierto}
                alCambiar={setAbierto}
                actual={valor?.url}
                alElegir={(medio) =>
                    alCambiar({
                        url: medio.url,
                        alt: valor?.alt || medio.alt || '',
                    })
                }
            />
        </div>
    );
}

function CampoEnlace({
    campo,
    valor,
    alCambiar,
    ruta,
    sugerencias,
}: {
    campo: Extract<CampoEsquema, { tipo: 'enlace' }>;
    valor: EnlaceBloque | undefined;
    alCambiar: AlCambiarCampo;
    ruta: string;
    sugerencias: SugerenciaEnlace[];
}) {
    const enlace = valor ?? { texto: '', href: '' };
    const invalido = !enlaceValido(enlace.href ?? '');
    const lista = useId();

    return (
        <fieldset className="grid gap-2 rounded-xl border border-border p-3">
            <legend className="px-1 text-[13px] font-medium">
                {campo.etiqueta}
            </legend>
            <input
                aria-label={`${campo.etiqueta}: texto`}
                placeholder="Texto del botón"
                value={enlace.texto ?? ''}
                onChange={(e) =>
                    alCambiar(
                        { ...enlace, texto: e.target.value },
                        `${ruta}.texto`,
                    )
                }
                className={claseControl}
            />
            <input
                aria-label={`${campo.etiqueta}: destino`}
                placeholder="/p/precios, #demo, https://…"
                value={enlace.href ?? ''}
                list={lista}
                aria-invalid={invalido || undefined}
                onChange={(e) =>
                    alCambiar(
                        { ...enlace, href: e.target.value },
                        `${ruta}.href`,
                    )
                }
                className={cn(claseControl, 'font-mono text-[13px]')}
            />
            <datalist id={lista}>
                {sugerencias.map((s) => (
                    <option key={s.valor} value={s.valor}>
                        {s.etiqueta}
                    </option>
                ))}
            </datalist>
            {invalido ? (
                <p className="text-xs font-medium text-danger">
                    Usa https://, una ruta del sitio (/…), #sección, mailto:,
                    tel: o wa.me/número.
                </p>
            ) : (
                campo.ayuda && (
                    <p className="text-xs text-muted-foreground">
                        {campo.ayuda}
                    </p>
                )
            )}
        </fieldset>
    );
}

function CampoLista({
    campo,
    valor,
    alCambiar,
    ruta,
    sugerencias,
}: {
    campo: Extract<CampoEsquema, { tipo: 'lista' }>;
    valor: unknown[];
    alCambiar: AlCambiarCampo;
    ruta: string;
    sugerencias: SugerenciaEnlace[];
}) {
    const [abierto, setAbierto] = useState<number | null>(null);
    const sensores = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        }),
    );
    // Lista de textos simples: un solo campo sin clave.
    const simple =
        campo.elemento.length === 1 && campo.elemento[0].clave === '';
    const lleno = campo.maximo !== undefined && valor.length >= campo.maximo;
    const ids = valor.map((_, i) => `${ruta}-${i}`);

    const alSoltar = ({ active, over }: DragEndEvent) => {
        if (!over || active.id === over.id) {
            return;
        }

        const de = ids.indexOf(String(active.id));
        const a = ids.indexOf(String(over.id));
        alCambiar(arrayMove(valor, de, a));
        setAbierto((x) => (x === de ? a : x));
    };

    const agregar = () => {
        alCambiar([
            ...valor,
            simple
                ? valorInicial(campo.elemento[0])
                : elementoInicial(campo.elemento),
        ]);
        setAbierto(valor.length);
    };

    return (
        <div className="grid gap-2">
            <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium">
                    {campo.etiqueta}
                </span>
                <span className="cifras text-xs text-muted-foreground">
                    {valor.length}
                    {campo.maximo ? `/${campo.maximo}` : ''}
                </span>
            </div>
            <DndContext
                sensors={sensores}
                collisionDetection={closestCenter}
                onDragEnd={alSoltar}
            >
                <SortableContext
                    items={ids}
                    strategy={verticalListSortingStrategy}
                >
                    <ul className="grid gap-1.5">
                        {valor.map((elemento, i) => (
                            <ElementoLista
                                key={ids[i]}
                                id={ids[i]}
                                titulo={tituloElemento(
                                    elemento,
                                    campo.elemento,
                                    i,
                                )}
                                abierto={abierto === i}
                                alAlternar={() =>
                                    setAbierto((x) => (x === i ? null : i))
                                }
                                alDuplicar={
                                    lleno
                                        ? undefined
                                        : () => {
                                              const copia = [...valor];
                                              copia.splice(
                                                  i + 1,
                                                  0,
                                                  clonar(elemento),
                                              );
                                              alCambiar(copia);
                                          }
                                }
                                alEliminar={() => {
                                    alCambiar(valor.filter((_, j) => j !== i));
                                    setAbierto(null);
                                }}
                            >
                                {simple ? (
                                    <CampoFormulario
                                        campo={
                                            {
                                                ...campo.elemento[0],
                                                etiqueta:
                                                    campo.elemento[0]
                                                        .etiqueta || 'Texto',
                                            } as CampoEsquema
                                        }
                                        valor={elemento}
                                        ruta={`${ruta}.${i}`}
                                        sugerencias={sugerencias}
                                        alCambiar={(v, agrupar) =>
                                            alCambiar(
                                                valor.map((x, j) =>
                                                    j === i ? v : x,
                                                ),
                                                agrupar,
                                            )
                                        }
                                    />
                                ) : (
                                    campo.elemento.map((sub) => (
                                        <CampoFormulario
                                            key={sub.clave}
                                            campo={sub}
                                            valor={
                                                (
                                                    elemento as Record<
                                                        string,
                                                        unknown
                                                    >
                                                )?.[sub.clave]
                                            }
                                            ruta={`${ruta}.${i}.${sub.clave}`}
                                            sugerencias={sugerencias}
                                            alCambiar={(v, agrupar) =>
                                                alCambiar(
                                                    valor.map((x, j) =>
                                                        j === i
                                                            ? {
                                                                  ...(x as Record<
                                                                      string,
                                                                      unknown
                                                                  >),
                                                                  [sub.clave]:
                                                                      v,
                                                              }
                                                            : x,
                                                    ),
                                                    agrupar,
                                                )
                                            }
                                        />
                                    ))
                                )}
                            </ElementoLista>
                        ))}
                    </ul>
                </SortableContext>
            </DndContext>
            <button
                type="button"
                onClick={agregar}
                disabled={lleno}
                className="flex h-9 items-center justify-center gap-1.5 rounded-md border border-dashed border-border-strong text-[13px] font-medium text-muted-foreground transition-colors hover:border-primary hover:text-foreground disabled:opacity-50"
            >
                <Plus className="size-4" aria-hidden="true" />
                {lleno ? `Máximo ${campo.maximo}` : 'Agregar elemento'}
            </button>
        </div>
    );
}

function tituloElemento(
    elemento: unknown,
    campos: CampoEsquema[],
    i: number,
): string {
    if (typeof elemento === 'string' && elemento.trim()) {
        return elemento;
    }

    if (elemento && typeof elemento === 'object') {
        for (const c of campos) {
            const v = (elemento as Record<string, unknown>)[c.clave];

            if (
                (c.tipo === 'texto' || c.tipo === 'textoLargo') &&
                typeof v === 'string' &&
                v.trim()
            ) {
                return v;
            }

            if (
                c.tipo === 'enlace' &&
                v &&
                typeof v === 'object' &&
                (v as EnlaceBloque).texto
            ) {
                return (v as EnlaceBloque).texto;
            }
        }
    }

    return `Elemento ${i + 1}`;
}

function ElementoLista({
    id,
    titulo,
    abierto,
    alAlternar,
    alDuplicar,
    alEliminar,
    children,
}: {
    id: string;
    titulo: string;
    abierto: boolean;
    alAlternar: () => void;
    alDuplicar?: () => void;
    alEliminar: () => void;
    children: React.ReactNode;
}) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id });

    return (
        <li
            ref={setNodeRef}
            style={{ transform: CSS.Translate.toString(transform), transition }}
            className={cn(
                'rounded-lg border border-border bg-surface',
                isDragging && 'relative z-10 shadow-lg',
                abierto && 'border-border-strong',
            )}
        >
            <div className="flex items-center gap-1 pr-1">
                <button
                    type="button"
                    {...attributes}
                    {...listeners}
                    className="grid h-9 w-7 shrink-0 cursor-grab place-items-center text-muted-foreground hover:text-foreground active:cursor-grabbing"
                    aria-label={`Mover ${titulo}`}
                >
                    <GripVertical className="size-4" aria-hidden="true" />
                </button>
                <button
                    type="button"
                    onClick={alAlternar}
                    aria-expanded={abierto}
                    className="flex h-9 min-w-0 flex-1 items-center gap-2 text-left text-[13px]"
                >
                    <span className="truncate">{titulo}</span>
                    <ChevronDown
                        className={cn(
                            'ml-auto size-4 shrink-0 text-muted-foreground transition-transform',
                            abierto && 'rotate-180',
                        )}
                        aria-hidden="true"
                    />
                </button>
                {alDuplicar && (
                    <button
                        type="button"
                        onClick={alDuplicar}
                        className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                        aria-label={`Duplicar ${titulo}`}
                    >
                        <Copy className="size-3.5" aria-hidden="true" />
                    </button>
                )}
                <button
                    type="button"
                    onClick={alEliminar}
                    className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-danger-soft hover:text-danger"
                    aria-label={`Eliminar ${titulo}`}
                >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                </button>
            </div>
            <AnimatePresence initial={false}>
                {abierto && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={transicion.base}
                        className="overflow-hidden"
                    >
                        <div className="grid gap-3 border-t border-border p-3">
                            {children}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </li>
    );
}
