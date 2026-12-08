import {
    Copy,
    Eye,
    EyeOff,
    MousePointerClick,
    Play,
    RotateCcw,
    Trash2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useId, useState } from 'react';
import { etiquetasAnimacion } from '@/components/comercial/animaciones';
import { bloques as registro } from '@/components/comercial/bloques/registro';
import type {
    BloquePagina,
    PresetAnimacion,
} from '@/components/comercial/bloques/tipos';
import { CampoFormulario } from '@/components/studio/campos-esquema';
import type {
    AlCambiarCampo,
    SugerenciaEnlace,
} from '@/components/studio/campos-esquema';
import { animacionesPorDefecto, clonar } from '@/components/studio/utilidades';
import { transicion } from '@/lib/movimiento';
import { cn } from '@/lib/utils';

/** Cómo se mueve cada preset, en una frase y con un gesto en miniatura. */
const descripcionAnimacion: Record<PresetAnimacion, string> = {
    ninguna: 'El bloque aparece quieto.',
    revelar: 'Sube y aparece suavemente al entrar en pantalla.',
    escalonado: 'Los elementos entran uno tras otro.',
    parallax: 'Las capas se desplazan a distinta velocidad.',
    marquesina: 'El contenido se desliza sin fin.',
    contador: 'Las cifras cuentan desde cero.',
    flotar: 'Los elementos flotan con un vaivén lento.',
    'zoom-suave': 'La imagen se acerca al hacer scroll.',
};

function Gesto({
    animacion,
    activo,
}: {
    animacion: PresetAnimacion;
    activo: boolean;
}) {
    const barra = cn(
        'h-1.5 rounded-full',
        activo ? 'bg-laton-400' : 'bg-border-strong',
    );
    const repetir = {
        repeat: Infinity,
        repeatDelay: 0.6,
        duration: 1.1,
        ease: [0.22, 1, 0.36, 1] as const,
    };

    switch (animacion) {
        case 'revelar':
            return (
                <motion.span
                    className={cn(barra, 'w-8')}
                    animate={{ y: [6, 0], opacity: [0, 1] }}
                    transition={repetir}
                />
            );
        case 'escalonado':
            return (
                <span className="flex gap-1">
                    {[0, 1, 2].map((i) => (
                        <motion.span
                            key={i}
                            className={cn(barra, 'w-2.5')}
                            animate={{ y: [6, 0], opacity: [0, 1] }}
                            transition={{ ...repetir, delay: i * 0.12 }}
                        />
                    ))}
                </span>
            );
        case 'parallax':
            return (
                <span className="relative h-4 w-8">
                    <motion.span
                        className={cn(
                            barra,
                            'absolute top-0 left-0 w-6 opacity-50',
                        )}
                        animate={{ x: [0, 3, 0] }}
                        transition={{ ...repetir, repeatDelay: 0 }}
                    />
                    <motion.span
                        className={cn(barra, 'absolute bottom-0 left-1 w-6')}
                        animate={{ x: [0, -3, 0] }}
                        transition={{ ...repetir, repeatDelay: 0 }}
                    />
                </span>
            );
        case 'marquesina':
            return (
                <span className="w-8 overflow-hidden">
                    <motion.span
                        className="flex w-16 gap-1"
                        animate={{ x: [0, -18] }}
                        transition={{
                            repeat: Infinity,
                            duration: 1.4,
                            ease: 'linear',
                        }}
                    >
                        {[0, 1, 2, 3, 4, 5].map((i) => (
                            <span
                                key={i}
                                className={cn(barra, 'w-2 shrink-0')}
                            />
                        ))}
                    </motion.span>
                </span>
            );
        case 'contador':
            return (
                <motion.span
                    className={cn(barra, 'origin-left')}
                    style={{ width: 32 }}
                    animate={{ scaleX: [0.1, 1] }}
                    transition={repetir}
                />
            );
        case 'flotar':
            return (
                <motion.span
                    className={cn(barra, 'w-6')}
                    animate={{ y: [-2, 2, -2] }}
                    transition={{
                        repeat: Infinity,
                        duration: 2,
                        ease: 'easeInOut',
                    }}
                />
            );
        case 'zoom-suave':
            return (
                <motion.span
                    className={cn(
                        'size-3.5 rounded-sm',
                        activo ? 'bg-laton-400' : 'bg-border-strong',
                    )}
                    animate={{ scale: [0.75, 1.1] }}
                    transition={repetir}
                />
            );
        default:
            return <span className={cn(barra, 'w-8')} />;
    }
}

export function Inspector({
    bloque,
    sugerencias,
    alCambiarContenido,
    alCambiarBloque,
    alPrevisualizar,
    alDuplicar,
    alEliminar,
}: {
    bloque: BloquePagina | null;
    sugerencias: SugerenciaEnlace[];
    alCambiarContenido: (
        clave: string,
        valor: unknown,
        agrupar?: string,
    ) => void;
    alCambiarBloque: (cambios: Partial<BloquePagina>) => void;
    alPrevisualizar: (animacion: PresetAnimacion | null) => void;
    alDuplicar: () => void;
    alEliminar: () => void;
}) {
    const [pestana, setPestana] = useState<'contenido' | 'animacion'>(
        'contenido',
    );
    const idPestanas = useId();

    if (!bloque) {
        return (
            <div className="grid h-full place-items-center p-8 text-center">
                <div className="grid justify-items-center gap-3">
                    <span className="grid size-11 place-items-center rounded-xl bg-secondary text-secondary-foreground">
                        <MousePointerClick
                            className="size-5"
                            aria-hidden="true"
                        />
                    </span>
                    <p className="font-display text-[15px] font-semibold">
                        Selecciona un bloque
                    </p>
                    <p className="max-w-[220px] text-[13px] text-muted-foreground">
                        Haz clic en el lienzo o en la lista para editar su
                        contenido y su animación.
                    </p>
                </div>
            </div>
        );
    }

    const definicion = registro[bloque.tipo];

    if (!definicion) {
        return (
            <p className="p-5 text-sm text-danger">
                Este tipo de bloque ya no existe en el sitio. Elimínalo para
                poder publicar.
            </p>
        );
    }

    const permitidas = definicion.animaciones?.length
        ? definicion.animaciones
        : animacionesPorDefecto;
    const opciones: PresetAnimacion[] = permitidas.includes('ninguna')
        ? permitidas
        : ['ninguna', ...permitidas];

    return (
        <div className="flex h-full min-h-0 flex-col">
            <div className="border-b border-border px-4 pt-4">
                <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                        <p className="text-xs text-muted-foreground">
                            {definicion.categoria}
                        </p>
                        <h2 className="truncate font-display text-[17px] font-bold tracking-tight">
                            {definicion.etiqueta}
                        </h2>
                    </div>
                    <BotonIcono
                        etiqueta={
                            bloque.visible
                                ? 'Ocultar en el sitio'
                                : 'Mostrar en el sitio'
                        }
                        alPulsar={() =>
                            alCambiarBloque({ visible: !bloque.visible })
                        }
                    >
                        {bloque.visible ? (
                            <Eye className="size-4" />
                        ) : (
                            <EyeOff className="size-4" />
                        )}
                    </BotonIcono>
                    <BotonIcono
                        etiqueta="Duplicar bloque"
                        alPulsar={alDuplicar}
                    >
                        <Copy className="size-4" />
                    </BotonIcono>
                    <BotonIcono
                        etiqueta="Eliminar bloque"
                        alPulsar={alEliminar}
                        peligro
                    >
                        <Trash2 className="size-4" />
                    </BotonIcono>
                </div>

                <div
                    role="tablist"
                    aria-label="Secciones del inspector"
                    className="mt-3 flex gap-5"
                >
                    {(['contenido', 'animacion'] as const).map((p) => (
                        <button
                            key={p}
                            role="tab"
                            id={`${idPestanas}-${p}`}
                            aria-selected={pestana === p}
                            aria-controls={`${idPestanas}-${p}-panel`}
                            onClick={() => setPestana(p)}
                            className={cn(
                                'relative pb-2.5 text-[13px] font-medium transition-colors outline-none focus-visible:text-foreground',
                                pestana === p
                                    ? 'text-foreground'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            {p === 'contenido' ? 'Contenido' : 'Animación'}
                            {pestana === p && (
                                <motion.span
                                    layoutId={`${idPestanas}-linea`}
                                    transition={transicion.resorte}
                                    className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-laton-400"
                                />
                            )}
                        </button>
                    ))}
                </div>
            </div>

            <div
                id={`${idPestanas}-${pestana}-panel`}
                role="tabpanel"
                aria-labelledby={`${idPestanas}-${pestana}`}
                className="min-h-0 flex-1 overflow-y-auto px-4 py-4"
            >
                {pestana === 'contenido' ? (
                    <div className="grid gap-4">
                        {definicion.esquema.length === 0 && (
                            <p className="text-[13px] text-muted-foreground">
                                Este bloque no tiene contenido editable; solo
                                puedes moverlo, ocultarlo o cambiar su
                                animación.
                            </p>
                        )}
                        {definicion.esquema.map((campo) => (
                            <CampoFormulario
                                key={`${bloque.id}-${campo.clave}`}
                                campo={campo}
                                valor={
                                    bloque.contenido?.[campo.clave] ??
                                    definicion.porDefecto?.[campo.clave]
                                }
                                ruta={`${bloque.id}.${campo.clave}`}
                                sugerencias={sugerencias}
                                alCambiar={
                                    ((valor, agrupar) =>
                                        alCambiarContenido(
                                            campo.clave,
                                            valor,
                                            agrupar,
                                        )) as AlCambiarCampo
                                }
                            />
                        ))}
                        <button
                            type="button"
                            onClick={() =>
                                alCambiarBloque({
                                    contenido: clonar(
                                        definicion.porDefecto ?? {},
                                    ),
                                })
                            }
                            className="mt-2 flex items-center gap-1.5 justify-self-start text-xs font-medium text-muted-foreground hover:text-foreground"
                        >
                            <RotateCcw
                                className="size-3.5"
                                aria-hidden="true"
                            />
                            Restablecer contenido del bloque
                        </button>
                    </div>
                ) : (
                    <div
                        className="grid gap-2"
                        onMouseLeave={() => alPrevisualizar(null)}
                    >
                        <p className="mb-1 text-[13px] text-muted-foreground">
                            Pasa el cursor sobre una opción para verla en el
                            lienzo.
                        </p>
                        <div
                            role="radiogroup"
                            aria-label="Animación del bloque"
                            className="grid gap-1.5"
                        >
                            {opciones.map((animacion) => {
                                const activa = bloque.animacion === animacion;

                                return (
                                    <button
                                        key={animacion}
                                        type="button"
                                        role="radio"
                                        aria-checked={activa}
                                        onMouseEnter={() =>
                                            alPrevisualizar(animacion)
                                        }
                                        onFocus={() =>
                                            alPrevisualizar(animacion)
                                        }
                                        onClick={() => {
                                            alCambiarBloque({ animacion });
                                            alPrevisualizar(animacion);
                                        }}
                                        className={cn(
                                            'group flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25',
                                            activa
                                                ? 'border-laton-400 bg-laton-200/35'
                                                : 'border-border hover:border-border-strong hover:bg-muted/50',
                                        )}
                                    >
                                        <span className="grid h-8 w-11 shrink-0 place-items-center rounded-md bg-muted">
                                            <Gesto
                                                animacion={animacion}
                                                activo={activa}
                                            />
                                        </span>
                                        <span className="min-w-0">
                                            <span className="block text-[13px] font-medium">
                                                {etiquetasAnimacion[
                                                    animacion
                                                ] ?? animacion}
                                            </span>
                                            <span className="block text-xs text-muted-foreground">
                                                {
                                                    descripcionAnimacion[
                                                        animacion
                                                    ]
                                                }
                                            </span>
                                        </span>
                                        {animacion ===
                                            definicion.animacionPorDefecto && (
                                            <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">
                                                Sugerida
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                        <button
                            type="button"
                            onClick={() => alPrevisualizar(bloque.animacion)}
                            className="mt-2 flex h-9 items-center justify-center gap-1.5 rounded-md border border-border text-[13px] font-medium hover:bg-muted"
                        >
                            <Play className="size-3.5" aria-hidden="true" />
                            Reproducir animación
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}

function BotonIcono({
    etiqueta,
    alPulsar,
    peligro,
    children,
}: {
    etiqueta: string;
    alPulsar: () => void;
    peligro?: boolean;
    children: React.ReactNode;
}) {
    return (
        <button
            type="button"
            onClick={alPulsar}
            title={etiqueta}
            aria-label={etiqueta}
            className={cn(
                'grid size-8 place-items-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&_svg]:pointer-events-none',
                peligro && 'hover:bg-danger-soft hover:text-danger',
            )}
        >
            {children}
        </button>
    );
}
