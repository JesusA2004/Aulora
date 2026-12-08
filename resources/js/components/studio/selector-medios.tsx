import { Check, ImagePlus, LoaderCircle, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { peticionJson } from '@/components/studio/api';
import type { Medio } from '@/components/studio/tipos';
import { formatoBytes } from '@/components/studio/utilidades';
import { transicion } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import {
    destroy as eliminarMedio,
    index as listarMedios,
    store as subirMedio,
} from '@/routes/studio/medios';

const ACEPTAR = 'image/jpeg,image/png,image/webp';
const MAXIMO_MB = 8;

/** Subida de imágenes compartida por el selector y la biblioteca. */
export function useSubirMedios(alSubir: (medio: Medio) => void) {
    const [subiendo, setSubiendo] = useState(0);

    const subir = useCallback(
        async (archivos: FileList | File[]) => {
            for (const archivo of Array.from(archivos)) {
                if (!ACEPTAR.split(',').includes(archivo.type)) {
                    toast.error(
                        `${archivo.name}: sube una imagen JPG, PNG o WebP.`,
                    );
                    continue;
                }

                if (archivo.size > MAXIMO_MB * 1024 * 1024) {
                    toast.error(`${archivo.name} pesa más de ${MAXIMO_MB} MB.`);
                    continue;
                }

                const datos = new FormData();
                datos.append('archivo', archivo);
                setSubiendo((n) => n + 1);

                try {
                    const { medio } = await peticionJson<{ medio: Medio }>(
                        subirMedio.url(),
                        { metodo: 'POST', cuerpo: datos },
                    );
                    alSubir(medio);
                } catch (error) {
                    toast.error(`${archivo.name}: ${(error as Error).message}`);
                } finally {
                    setSubiendo((n) => n - 1);
                }
            }
        },
        [alSubir],
    );

    return { subir, subiendo: subiendo > 0 };
}

export function ZonaSubida({
    alElegir,
    subiendo,
    compacta,
}: {
    alElegir: (archivos: FileList) => void;
    subiendo: boolean;
    compacta?: boolean;
}) {
    const entrada = useRef<HTMLInputElement>(null);
    const [arrastrando, setArrastrando] = useState(false);

    return (
        <div
            onDragOver={(e) => {
                e.preventDefault();
                setArrastrando(true);
            }}
            onDragLeave={() => setArrastrando(false)}
            onDrop={(e) => {
                e.preventDefault();
                setArrastrando(false);
                alElegir(e.dataTransfer.files);
            }}
            className={cn(
                'flex items-center gap-3 rounded-xl border border-dashed px-4 transition-colors',
                compacta ? 'py-3' : 'py-5',
                arrastrando
                    ? 'border-laton-400 bg-laton-200/40'
                    : 'border-border-strong bg-surface',
            )}
        >
            <span className="grid size-10 shrink-0 place-items-center rounded-md bg-secondary text-secondary-foreground">
                {subiendo ? (
                    <LoaderCircle
                        className="size-5 animate-spin"
                        aria-hidden="true"
                    />
                ) : (
                    <ImagePlus className="size-5" aria-hidden="true" />
                )}
            </span>
            <div className="min-w-0 flex-1 text-sm">
                <p className="font-medium">
                    {subiendo
                        ? 'Optimizando imagen…'
                        : 'Arrastra imágenes aquí'}
                </p>
                <p className="text-xs text-muted-foreground">
                    JPG, PNG o WebP hasta {MAXIMO_MB} MB. Se convierten a WebP.
                </p>
            </div>
            <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => entrada.current?.click()}
                disabled={subiendo}
            >
                Elegir archivos
            </Button>
            <input
                ref={entrada}
                type="file"
                accept={ACEPTAR}
                multiple
                className="sr-only"
                tabIndex={-1}
                onChange={(e) => {
                    if (e.target.files) {
                        alElegir(e.target.files);
                    }

                    e.target.value = '';
                }}
            />
        </div>
    );
}

/**
 * Diálogo para elegir una imagen de la biblioteca (o subir una nueva).
 */
export function SelectorMedios({
    abierto,
    alCambiar,
    actual,
    alElegir,
}: {
    abierto: boolean;
    alCambiar: (abierto: boolean) => void;
    actual?: string | null;
    alElegir: (medio: Medio) => void;
}) {
    const [medios, setMedios] = useState<Medio[] | null>(null);
    const [elegido, setElegido] = useState<Medio | null>(null);

    useEffect(() => {
        if (!abierto) {
            return;
        }

        const control = new AbortController();
        peticionJson<{ medios: Medio[] }>(listarMedios.url(), {
            signal: control.signal,
        })
            .then(({ medios }) => {
                setMedios(medios);
                setElegido(medios.find((m) => m.url === actual) ?? null);
            })
            .catch((e) => {
                if ((e as Error).name !== 'AbortError') {
                    toast.error((e as Error).message);
                }
            });

        return () => control.abort();
    }, [abierto, actual]);

    const alSubir = useCallback((medio: Medio) => {
        setMedios((lista) => [medio, ...(lista ?? [])]);
        setElegido(medio);
    }, []);
    const { subir, subiendo } = useSubirMedios(alSubir);

    const eliminar = async (medio: Medio) => {
        try {
            await peticionJson(eliminarMedio.url(medio.id), {
                metodo: 'DELETE',
            });
            setMedios(
                (lista) => lista?.filter((m) => m.id !== medio.id) ?? null,
            );
            setElegido((e) => (e?.id === medio.id ? null : e));
            toast.success('Imagen eliminada.');
        } catch (e) {
            toast.error((e as Error).message);
        }
    };

    return (
        <Dialog open={abierto} onOpenChange={alCambiar}>
            <DialogContent className="flex max-h-[min(88dvh,760px)] flex-col gap-4 sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>Biblioteca de imágenes</DialogTitle>
                    <DialogDescription>
                        Elige una imagen o sube una nueva. Se optimiza
                        automáticamente para la web.
                    </DialogDescription>
                </DialogHeader>

                <ZonaSubida alElegir={subir} subiendo={subiendo} compacta />

                <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
                    {medios === null ? (
                        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                            {Array.from({ length: 8 }).map((_, i) => (
                                <div
                                    key={i}
                                    className="aspect-[4/3] animate-pulse rounded-lg bg-muted"
                                />
                            ))}
                        </div>
                    ) : medios.length === 0 ? (
                        <Vacio
                            compacto
                            titulo="Aún no hay imágenes"
                            descripcion="Sube la primera: fotos del colegio, capturas del sistema o ilustraciones."
                        />
                    ) : (
                        <ul
                            className="grid grid-cols-2 gap-3 sm:grid-cols-4"
                            role="listbox"
                            aria-label="Imágenes"
                        >
                            {medios.map((medio) => {
                                const activo = elegido?.id === medio.id;

                                return (
                                    <li
                                        key={medio.id}
                                        role="option"
                                        aria-selected={activo}
                                        className="group relative"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => setElegido(medio)}
                                            onDoubleClick={() => {
                                                alElegir(medio);
                                                alCambiar(false);
                                            }}
                                            className={cn(
                                                'block w-full overflow-hidden rounded-lg bg-muted text-left ring-offset-2 ring-offset-surface outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                                activo &&
                                                    'ring-2 ring-laton-400',
                                            )}
                                        >
                                            <img
                                                src={medio.url}
                                                alt={medio.alt ?? ''}
                                                loading="lazy"
                                                className="aspect-[4/3] w-full object-cover"
                                            />
                                            <span className="block truncate px-2 py-1.5 text-xs text-muted-foreground">
                                                {medio.ancho}×{medio.alto} px,{' '}
                                                {formatoBytes(medio.tamano)}
                                            </span>
                                        </button>
                                        <AnimatePresence>
                                            {activo && (
                                                <motion.span
                                                    initial={{
                                                        scale: 0.6,
                                                        opacity: 0,
                                                    }}
                                                    animate={{
                                                        scale: 1,
                                                        opacity: 1,
                                                    }}
                                                    exit={{
                                                        scale: 0.6,
                                                        opacity: 0,
                                                    }}
                                                    transition={
                                                        transicion.resorte
                                                    }
                                                    className="pointer-events-none absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-laton-400 text-tinta"
                                                >
                                                    <Check
                                                        className="size-3.5"
                                                        aria-hidden="true"
                                                    />
                                                </motion.span>
                                            )}
                                        </AnimatePresence>
                                        <button
                                            type="button"
                                            onClick={() => eliminar(medio)}
                                            className="absolute top-2 left-2 grid size-7 place-items-center rounded-md bg-surface/90 text-muted-foreground opacity-0 shadow-xs transition-opacity group-hover:opacity-100 hover:text-danger focus-visible:opacity-100"
                                            aria-label={`Eliminar ${medio.nombre}`}
                                        >
                                            <Trash2
                                                className="size-3.5"
                                                aria-hidden="true"
                                            />
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>

                <DialogFooter className="items-center gap-2 sm:justify-between">
                    <p className="truncate text-xs text-muted-foreground">
                        {elegido
                            ? elegido.nombre
                            : 'Doble clic para elegir rápido.'}
                    </p>
                    <div className="flex gap-2">
                        <Button
                            variant="ghost"
                            onClick={() => alCambiar(false)}
                        >
                            Cancelar
                        </Button>
                        <Button
                            disabled={!elegido}
                            onClick={() => {
                                if (elegido) {
                                    alElegir(elegido);
                                    alCambiar(false);
                                }
                            }}
                        >
                            Usar imagen
                        </Button>
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
