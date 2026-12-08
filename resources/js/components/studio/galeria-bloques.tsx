import { Plus } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { bloques as registro } from '@/components/comercial/bloques/registro';
import type { DefinicionBloque } from '@/components/comercial/bloques/tipos';
import { RenderizadorPagina } from '@/components/comercial/renderizador-pagina';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { MarcoAislado } from '@/components/studio/lienzo';
import { clonar } from '@/components/studio/utilidades';
import { transicion } from '@/lib/movimiento';
import { cn } from '@/lib/utils';

const ORDEN_CATEGORIAS: DefinicionBloque['categoria'][] = [
    'Estructura',
    'Presentación',
    'Producto',
    'Contenido',
    'Conversión',
];
const ANCHO_MUESTRA = 1280;

/**
 * Galería para agregar bloques: lista por categoría y vista previa real del
 * bloque con su contenido de ejemplo.
 */
export function GaleriaBloques({
    abierto,
    alCambiar,
    alAgregar,
    destino,
}: {
    abierto: boolean;
    alCambiar: (abierto: boolean) => void;
    alAgregar: (tipo: string) => void;
    /** Texto que explica dónde se insertará. */
    destino: string;
}) {
    const tipos = useMemo(
        () => Object.entries(registro) as [string, DefinicionBloque][],
        [],
    );
    const [categoria, setCategoria] = useState<
        DefinicionBloque['categoria'] | 'Todas'
    >('Todas');
    const [enfocado, setEnfocado] = useState<string | null>(
        tipos[0]?.[0] ?? null,
    );
    const categorias = ORDEN_CATEGORIAS.filter((c) =>
        tipos.some(([, d]) => d.categoria === c),
    );
    const visibles = tipos.filter(
        ([, d]) => categoria === 'Todas' || d.categoria === categoria,
    );
    const definicion = enfocado ? registro[enfocado] : null;

    const agregar = (tipo: string) => {
        alAgregar(tipo);
        alCambiar(false);
    };

    return (
        <Dialog open={abierto} onOpenChange={alCambiar}>
            <DialogContent className="flex h-[min(86dvh,720px)] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
                <DialogHeader className="border-b border-border px-5 py-4 text-left">
                    <DialogTitle className="font-display text-lg">
                        Agregar bloque
                    </DialogTitle>
                    <DialogDescription>{destino}</DialogDescription>
                </DialogHeader>

                <div
                    className="flex gap-1.5 overflow-x-auto border-b border-border px-5 py-2.5"
                    role="tablist"
                    aria-label="Categorías"
                >
                    {(['Todas', ...categorias] as const).map((c) => (
                        <button
                            key={c}
                            type="button"
                            role="tab"
                            aria-selected={categoria === c}
                            onClick={() => setCategoria(c)}
                            className={cn(
                                'relative h-8 shrink-0 rounded-full px-3 text-[13px] font-medium transition-colors',
                                categoria === c
                                    ? 'text-primary-foreground'
                                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                            )}
                        >
                            {categoria === c && (
                                <motion.span
                                    layoutId="galeria-categoria"
                                    transition={transicion.resorte}
                                    className="absolute inset-0 -z-0 rounded-full bg-primary"
                                />
                            )}
                            <span className="relative">{c}</span>
                        </button>
                    ))}
                </div>

                <div className="grid min-h-0 flex-1 md:grid-cols-[300px_1fr]">
                    <ul
                        className="min-h-0 overflow-y-auto p-2 md:border-r md:border-border"
                        aria-label="Bloques disponibles"
                    >
                        {visibles.map(([tipo, d]) => (
                            <li key={tipo}>
                                <button
                                    type="button"
                                    onMouseEnter={() => setEnfocado(tipo)}
                                    onFocus={() => setEnfocado(tipo)}
                                    onClick={() =>
                                        window.matchMedia('(min-width: 768px)')
                                            .matches && enfocado !== tipo
                                            ? setEnfocado(tipo)
                                            : agregar(tipo)
                                    }
                                    onDoubleClick={() => agregar(tipo)}
                                    className={cn(
                                        'group flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                        enfocado === tipo
                                            ? 'bg-secondary'
                                            : 'hover:bg-muted',
                                    )}
                                >
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-sm font-medium">
                                            {d.etiqueta}
                                        </span>
                                        {d.descripcion && (
                                            <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                                                {d.descripcion}
                                            </span>
                                        )}
                                    </span>
                                    <span
                                        className={cn(
                                            'mt-0.5 grid size-7 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground transition-opacity',
                                            enfocado === tipo
                                                ? 'opacity-100'
                                                : 'opacity-0 group-hover:opacity-100',
                                        )}
                                        aria-hidden="true"
                                    >
                                        <Plus className="size-4" />
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>

                    <div className="hidden min-h-0 flex-col bg-muted/50 md:flex">
                        <AnimatePresence mode="wait">
                            {definicion && enfocado && (
                                <motion.div
                                    key={enfocado}
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0 }}
                                    transition={transicion.base}
                                    className="flex min-h-0 flex-1 flex-col gap-4 p-5"
                                >
                                    <MuestraBloque
                                        tipo={enfocado}
                                        definicion={definicion}
                                    />
                                    <div className="flex items-center justify-between gap-4">
                                        <div className="min-w-0">
                                            <p className="font-display text-[15px] font-semibold">
                                                {definicion.etiqueta}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {definicion.categoria}. Puedes
                                                cambiar textos, imágenes y
                                                animación después.
                                            </p>
                                        </div>
                                        <Button
                                            onClick={() => agregar(enfocado)}
                                        >
                                            <Plus aria-hidden="true" />
                                            Agregar bloque
                                        </Button>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

function MuestraBloque({
    tipo,
    definicion,
}: {
    tipo: string;
    definicion: DefinicionBloque;
}) {
    const caja = useRef<HTMLDivElement>(null);
    const [ancho, setAncho] = useState(0);

    useLayoutEffect(() => {
        const nodo = caja.current;

        if (!nodo) {
            return;
        }

        const medir = () => setAncho(nodo.clientWidth);
        medir();
        const observador = new ResizeObserver(medir);
        observador.observe(nodo);

        return () => observador.disconnect();
    }, []);

    const escala = ancho > 0 ? ancho / ANCHO_MUESTRA : 0.4;
    const bloque = useMemo(
        () => ({
            id: `muestra-${tipo}`,
            tipo,
            contenido: clonar(definicion.porDefecto ?? {}) as Record<
                string,
                unknown
            >,
            animacion: definicion.animacionPorDefecto,
            visible: true,
        }),
        [tipo, definicion],
    );

    return (
        <div
            ref={caja}
            className="relative min-h-0 flex-1 overflow-hidden rounded-xl bg-background shadow-xs ring-1 ring-border"
            aria-hidden="true"
        >
            <div
                className="pointer-events-none absolute top-0 left-0 origin-top-left"
                style={{
                    width: ANCHO_MUESTRA,
                    height: `${100 / escala}%`,
                    transform: `scale(${escala})`,
                }}
            >
                <MarcoAislado
                    titulo={`Muestra de ${definicion.etiqueta}`}
                    className="block size-full border-0"
                >
                    {() => (
                        <div className="[&>div]:min-h-0!">
                            <RenderizadorPagina bloques={[bloque]} enEditor />
                        </div>
                    )}
                </MarcoAislado>
            </div>
        </div>
    );
}
