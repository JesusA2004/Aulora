import { EyeOff } from 'lucide-react';
import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { bloques as registro } from '@/components/comercial/bloques/registro';
import type {
    BloquePagina,
    PresetAnimacion,
} from '@/components/comercial/bloques/tipos';
import { RenderizadorPagina } from '@/components/comercial/renderizador-pagina';
import { anchoDispositivo } from '@/components/studio/tipos';
import type { Dispositivo } from '@/components/studio/tipos';
import { transicion } from '@/lib/movimiento';
import { cn } from '@/lib/utils';

const DOCUMENTO_VACIO =
    '<!DOCTYPE html><html lang="es-MX"><head><meta charset="utf-8"></head><body></body></html>';

/**
 * Documento aislado para la vista previa: así las media queries responden al
 * ancho del dispositivo elegido y no al de la ventana del editor.
 */
export function MarcoAislado({
    titulo,
    className,
    style,
    alTeclear,
    children,
}: {
    titulo: string;
    className?: string;
    style?: React.CSSProperties;
    alTeclear?: (evento: KeyboardEvent) => void;
    children: (documento: Document) => ReactNode;
}) {
    const marco = useRef<HTMLIFrameElement>(null);
    const [documento, setDocumento] = useState<Document | null>(null);
    const teclear = useRef(alTeclear);

    useEffect(() => {
        teclear.current = alTeclear;
    }, [alTeclear]);

    useEffect(() => {
        const iframe = marco.current;

        if (!iframe) {
            return;
        }

        let observador: MutationObserver | null = null;
        const quitarTeclado: (() => void)[] = [];

        const preparar = () => {
            const doc = iframe.contentDocument;

            if (!doc || !doc.body) {
                return;
            }

            // Copia las hojas de estilo del sistema (y las que Vite agregue después).
            const copiar = (nodo: Node) => {
                if (
                    nodo instanceof HTMLStyleElement ||
                    (nodo instanceof HTMLLinkElement &&
                        nodo.rel === 'stylesheet')
                ) {
                    doc.head.appendChild(nodo.cloneNode(true));
                }
            };

            document.head.childNodes.forEach(copiar);
            observador = new MutationObserver((cambios) => {
                cambios.forEach((cambio) => {
                    if (
                        cambio.type === 'characterData' ||
                        cambio.type === 'childList'
                    ) {
                        // En desarrollo Vite reescribe <style>: se resincroniza todo.
                        doc.head
                            .querySelectorAll('style, link[rel="stylesheet"]')
                            .forEach((n) => n.remove());
                        document.head.childNodes.forEach(copiar);
                    }
                });
            });
            observador.observe(document.head, {
                childList: true,
                subtree: true,
                characterData: true,
            });

            doc.documentElement.className = 'scroll-smooth';
            doc.body.className =
                'bg-background font-sans text-foreground antialiased';

            const manejador = (e: KeyboardEvent) => teclear.current?.(e);
            doc.addEventListener('keydown', manejador);
            quitarTeclado.push(() =>
                doc.removeEventListener('keydown', manejador),
            );

            setDocumento(doc);
        };

        if (
            iframe.contentDocument?.readyState === 'complete' &&
            iframe.contentDocument.body
        ) {
            preparar();
        }

        iframe.addEventListener('load', preparar);

        return () => {
            iframe.removeEventListener('load', preparar);
            observador?.disconnect();
            quitarTeclado.forEach((f) => f());
        };
    }, []);

    return (
        <iframe
            ref={marco}
            title={titulo}
            srcDoc={DOCUMENTO_VACIO}
            className={className}
            style={style}
        >
            {documento && createPortal(children(documento), documento.body)}
        </iframe>
    );
}

export type VistaPreviaAnimacion = {
    id: string;
    animacion: PresetAnimacion;
    n: number;
} | null;

export function Lienzo({
    bloques,
    dispositivo,
    seleccionado,
    alSeleccionar,
    alMostrar,
    enfocar,
    vistaPrevia,
    alTeclear,
}: {
    bloques: BloquePagina[];
    dispositivo: Dispositivo;
    seleccionado: string | null;
    alSeleccionar: (id: string | null) => void;
    alMostrar: (id: string) => void;
    /** Desplaza la vista previa hasta este bloque cuando `n` cambia. */
    enfocar: { id: string; n: number } | null;
    vistaPrevia: VistaPreviaAnimacion;
    alTeclear?: (evento: KeyboardEvent) => void;
}) {
    const contenedor = useRef<HTMLDivElement>(null);
    const [area, setArea] = useState({ ancho: 0, alto: 0 });
    const docRef = useRef<Document | null>(null);

    useLayoutEffect(() => {
        const nodo = contenedor.current;

        if (!nodo) {
            return;
        }

        const medir = () =>
            setArea({ ancho: nodo.clientWidth, alto: nodo.clientHeight });
        medir();
        const observador = new ResizeObserver(medir);
        observador.observe(nodo);

        return () => observador.disconnect();
    }, []);

    useEffect(() => {
        if (!enfocar || !docRef.current) {
            return;
        }

        docRef.current
            .querySelector(`[data-bloque-id="${CSS.escape(enfocar.id)}"]`)
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, [enfocar]);

    const ancho = anchoDispositivo[dispositivo];
    const margen = dispositivo === 'escritorio' ? 32 : 48;
    const escala =
        area.ancho > 0 ? Math.min(1, (area.ancho - margen) / ancho) : 1;
    const alto = Math.max(
        area.alto - (dispositivo === 'escritorio' ? 32 : 48),
        200,
    );

    return (
        <div
            ref={contenedor}
            className="relative flex h-full min-h-0 w-full justify-center overflow-hidden"
            onClick={() => alSeleccionar(null)}
        >
            <motion.div
                className={cn(
                    'relative mt-4 overflow-hidden bg-background shadow-lg ring-1 ring-border',
                    dispositivo === 'escritorio'
                        ? 'rounded-xl'
                        : 'mt-6 rounded-[22px] ring-4 ring-tinta/85',
                )}
                initial={false}
                animate={{ width: ancho * escala, height: alto }}
                transition={transicion.resorteSuave}
                onClick={(e) => e.stopPropagation()}
            >
                <motion.div
                    className="absolute top-0 left-0 origin-top-left"
                    initial={false}
                    animate={{
                        scale: escala,
                        width: ancho,
                        height: alto / escala,
                    }}
                    transition={transicion.resorteSuave}
                >
                    <MarcoAislado
                        titulo="Vista previa de la página"
                        className="block size-full border-0 bg-background"
                        alTeclear={alTeclear}
                    >
                        {(doc) => {
                            docRef.current = doc;

                            return (
                                <div
                                    className="min-h-full"
                                    onClick={() => alSeleccionar(null)}
                                >
                                    {bloques.map((bloque) => (
                                        <BloqueEnLienzo
                                            key={
                                                vistaPrevia?.id === bloque.id
                                                    ? `${bloque.id}-vista-${vistaPrevia.n}`
                                                    : bloque.id
                                            }
                                            bloque={
                                                vistaPrevia?.id === bloque.id
                                                    ? {
                                                          ...bloque,
                                                          animacion:
                                                              vistaPrevia.animacion,
                                                      }
                                                    : bloque
                                            }
                                            seleccionado={
                                                seleccionado === bloque.id
                                            }
                                            alSeleccionar={alSeleccionar}
                                            alMostrar={alMostrar}
                                        />
                                    ))}
                                </div>
                            );
                        }}
                    </MarcoAislado>
                </motion.div>
            </motion.div>
        </div>
    );
}

function BloqueEnLienzo({
    bloque,
    seleccionado,
    alSeleccionar,
    alMostrar,
}: {
    bloque: BloquePagina;
    seleccionado: boolean;
    alSeleccionar: (id: string) => void;
    alMostrar: (id: string) => void;
}) {
    const etiqueta = registro[bloque.tipo]?.etiqueta ?? bloque.tipo;

    if (!bloque.visible) {
        return (
            <div
                data-bloque-id={bloque.id}
                className={cn(
                    'flex items-center justify-center gap-3 border-y border-dashed border-border-strong bg-muted/60 px-4 py-3 text-sm text-muted-foreground',
                    seleccionado && 'bg-laton-200/60',
                )}
                onClick={(e) => {
                    e.stopPropagation();
                    alSeleccionar(bloque.id);
                }}
            >
                <EyeOff className="size-4" aria-hidden="true" />
                <span>{etiqueta} oculto en el sitio</span>
                <button
                    type="button"
                    className="rounded-md px-2 py-1 font-medium text-foreground underline-offset-4 hover:underline"
                    onClick={(e) => {
                        e.stopPropagation();
                        alMostrar(bloque.id);
                    }}
                >
                    Mostrar
                </button>
            </div>
        );
    }

    return (
        <div
            data-bloque-id={bloque.id}
            className="group/bloque relative"
            onClickCapture={(e) => {
                const destino = e.target as HTMLElement;

                // Los enlaces nunca navegan dentro del editor.
                if (destino.closest('a, [type="submit"]')) {
                    e.preventDefault();
                }

                if (!seleccionado) {
                    e.preventDefault();
                    e.stopPropagation();
                    alSeleccionar(bloque.id);
                }
            }}
            onClick={(e) => e.stopPropagation()}
            onSubmitCapture={(e) => e.preventDefault()}
        >
            {!registro[bloque.tipo] ? (
                <div className="bg-danger-soft px-6 py-8 text-center text-sm text-danger">
                    Este bloque ({bloque.tipo}) ya no existe. Elimínalo de la
                    página.
                </div>
            ) : (
                // Cada bloque se pinta por separado: se anula la altura mínima de página del renderizador.
                <div className="[&>div]:min-h-0!">
                    <RenderizadorPagina bloques={[bloque]} enEditor />
                </div>
            )}
            <div
                aria-hidden="true"
                className={cn(
                    'pointer-events-none absolute inset-0 z-[70] transition-shadow duration-150',
                    seleccionado
                        ? 'shadow-[inset_0_0_0_2px_var(--color-laton-400)]'
                        : 'group-hover/bloque:shadow-[inset_0_0_0_1px_var(--color-laton-400)]',
                )}
            />
            <span
                aria-hidden="true"
                className={cn(
                    'pointer-events-none absolute top-2 left-2 z-[71] rounded-md bg-laton-400 px-2 py-0.5 text-xs font-semibold text-tinta transition-opacity duration-150',
                    seleccionado
                        ? 'opacity-100'
                        : 'opacity-0 group-hover/bloque:opacity-100',
                )}
            >
                {etiqueta}
            </span>
        </div>
    );
}
