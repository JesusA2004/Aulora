import { Head, Link, router } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowLeft,
    Check,
    ChevronDown,
    CloudUpload,
    Copy,
    ExternalLink,
    History,
    LayoutList,
    LoaderCircle,
    Monitor,
    MoreHorizontal,
    PanelRight,
    Plus,
    Redo2,
    Settings2,
    Smartphone,
    Sparkles,
    Tablet,
    Undo2,
    EyeOff,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { ReactNode } from 'react';
import {
    isValidElement,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { toast } from 'sonner';
import { Drawer } from 'vaul';
import { bloques as registro } from '@/components/comercial/bloques/registro';
import type {
    BloquePagina,
    PresetAnimacion,
} from '@/components/comercial/bloques/tipos';
import { paginaPorDefecto } from '@/components/comercial/pagina-por-defecto';
import { SimboloAulora } from '@/components/sistema/marca';
import { claseControl } from '@/components/sistema/campo';
import { Confirmar } from '@/components/sistema/confirmar';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { peticionJson } from '@/components/studio/api';
import type { SugerenciaEnlace } from '@/components/studio/campos-esquema';
import { GaleriaBloques } from '@/components/studio/galeria-bloques';
import { Inspector } from '@/components/studio/inspector';
import { Lienzo } from '@/components/studio/lienzo';
import type { VistaPreviaAnimacion } from '@/components/studio/lienzo';
import { ListaBloques } from '@/components/studio/lista-bloques';
import { PanelConfiguracion } from '@/components/studio/panel-configuracion';
import { PanelHistorial } from '@/components/studio/panel-historial';
import type {
    Dispositivo,
    EstadoGuardado,
    PaginaEditor,
    PaginaResumen,
    VersionResumen,
} from '@/components/studio/tipos';
import { useHistorial } from '@/components/studio/use-historial';
import { clonar, crearBloque, nuevoId } from '@/components/studio/utilidades';
import { useFlashToast } from '@/hooks/use-flash-toast';
import { transicion } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { index as studioIndex } from '@/routes/studio';
import {
    borrador,
    despublicar,
    duplicar,
    editor,
    publicar,
} from '@/routes/studio/paginas';

type Props = {
    pagina: PaginaEditor;
    paginas: PaginaResumen[];
    versiones?: VersionResumen[];
};

const ESPERA_GUARDADO_MS = 1200;

/** Copia de la página predeterminada con ids nuevos. */
function bloquesPredeterminados(): BloquePagina[] {
    return clonar(paginaPorDefecto.bloques).map((b) => ({
        ...b,
        id: nuevoId(),
    }));
}

function esCampoDeTexto(objetivo: EventTarget | null): boolean {
    const el = objetivo as HTMLElement | null;

    return (
        !!el &&
        (el.tagName === 'INPUT' ||
            el.tagName === 'TEXTAREA' ||
            el.tagName === 'SELECT' ||
            el.isContentEditable)
    );
}

export default function EditorPagina({ pagina, paginas, versiones }: Props) {
    useFlashToast();

    // La página de inicio sin borrador arranca con el contenido actual del sitio.
    const importada = useRef(pagina.bloques.length === 0 && pagina.es_inicio);
    const historial = useHistorial<BloquePagina[]>(
        importada.current ? bloquesPredeterminados() : pagina.bloques,
    );
    const bloques = historial.valor;

    const [seleccionado, setSeleccionado] = useState<string | null>(null);
    const [enfocar, setEnfocar] = useState<{ id: string; n: number } | null>(
        null,
    );
    const [vistaPrevia, setVistaPrevia] = useState<VistaPreviaAnimacion>(null);
    const [dispositivo, setDispositivo] = useState<Dispositivo>(() =>
        typeof window !== 'undefined' && window.innerWidth < 640
            ? 'movil'
            : typeof window !== 'undefined' && window.innerWidth < 1024
              ? 'tableta'
              : 'escritorio',
    );
    const [galeria, setGaleria] = useState(false);
    const [configuracion, setConfiguracion] = useState(false);
    const [verHistorial, setVerHistorial] = useState(false);
    const [publicando, setPublicando] = useState(false);
    const [confirmarPublicar, setConfirmarPublicar] = useState(false);
    const [confirmarDespublicar, setConfirmarDespublicar] = useState(false);
    const [nota, setNota] = useState('');
    const [hoja, setHoja] = useState<'bloques' | 'inspector' | null>(null);

    // ---------- Guardado automático ----------
    const [guardado, setGuardado] = useState<EstadoGuardado>(
        importada.current ? 'pendiente' : 'guardado',
    );
    const [sinPublicar, setSinPublicar] = useState(pagina.cambios_sin_publicar);
    const ultimoGuardado = useRef(
        JSON.stringify(importada.current ? [] : pagina.bloques),
    );
    const bloquesRef = useRef(bloques);
    const enCurso = useRef(false);
    const temporizador = useRef<number | undefined>(undefined);

    bloquesRef.current = bloques;

    const guardar = useCallback(
        async (keepalive = false) => {
            window.clearTimeout(temporizador.current);
            const serial = JSON.stringify(bloquesRef.current);

            if (serial === ultimoGuardado.current || enCurso.current) {
                return;
            }

            enCurso.current = true;
            setGuardado('guardando');

            try {
                const respuesta = await peticionJson<{
                    cambios_sin_publicar: boolean;
                }>(borrador.url(pagina.id), {
                    metodo: 'PUT',
                    cuerpo: { bloques: bloquesRef.current },
                    keepalive,
                });
                ultimoGuardado.current = serial;
                setSinPublicar(respuesta.cambios_sin_publicar);
                setGuardado(
                    JSON.stringify(bloquesRef.current) === serial
                        ? 'guardado'
                        : 'pendiente',
                );
            } catch (error) {
                setGuardado('error');
                toast.error((error as Error).message);
            } finally {
                enCurso.current = false;
            }

            // Hubo cambios mientras se guardaba.
            if (JSON.stringify(bloquesRef.current) !== ultimoGuardado.current) {
                temporizador.current = window.setTimeout(
                    () => void guardar(),
                    ESPERA_GUARDADO_MS,
                );
            }
        },
        [pagina.id],
    );

    useEffect(() => {
        if (JSON.stringify(bloques) === ultimoGuardado.current) {
            return;
        }

        setGuardado((g) => (g === 'guardando' ? g : 'pendiente'));
        window.clearTimeout(temporizador.current);
        temporizador.current = window.setTimeout(
            () => void guardar(),
            ESPERA_GUARDADO_MS,
        );

        return () => window.clearTimeout(temporizador.current);
    }, [bloques, guardar]);

    useEffect(() => {
        if (importada.current) {
            toast.info(
                'Cargamos el contenido actual del sitio para que empieces a editarlo.',
            );
        }
    }, []);

    // Sincroniza con el servidor tras publicar, despublicar o restaurar.
    useEffect(
        () => setSinPublicar(pagina.cambios_sin_publicar),
        [pagina.cambios_sin_publicar, pagina.estado],
    );

    const restaurada = useRef(false);
    useEffect(() => {
        if (restaurada.current) {
            restaurada.current = false;
            ultimoGuardado.current = JSON.stringify(pagina.bloques);
            historial.reiniciar(pagina.bloques);
            setGuardado('guardado');
            setSeleccionado(null);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pagina.bloques]);

    // No perder cambios al salir.
    useEffect(() => {
        const antesDeSalir = (e: BeforeUnloadEvent) => {
            if (JSON.stringify(bloquesRef.current) !== ultimoGuardado.current) {
                void guardar(true);
                e.preventDefault();
            }
        };
        window.addEventListener('beforeunload', antesDeSalir);
        const quitar = router.on('before', (evento) => {
            const destino =
                (evento as CustomEvent).detail?.visit?.url?.toString?.() ?? '';

            if (
                !destino.includes('/borrador') &&
                JSON.stringify(bloquesRef.current) !== ultimoGuardado.current
            ) {
                void guardar(true);
            }
        });

        return () => {
            window.removeEventListener('beforeunload', antesDeSalir);
            quitar();
        };
    }, [guardar]);

    // ---------- Operaciones sobre bloques ----------
    const bloqueActual = bloques.find((b) => b.id === seleccionado) ?? null;

    const seleccionarDesdeLista = (id: string) => {
        setSeleccionado(id);
        setEnfocar((e) => ({ id, n: (e?.n ?? 0) + 1 }));
    };

    const actualizarBloque = useCallback(
        (id: string, cambios: Partial<BloquePagina>, agrupar?: string) => {
            historial.cambiar(
                (lista) =>
                    lista.map((b) => (b.id === id ? { ...b, ...cambios } : b)),
                agrupar,
            );
        },
        [historial],
    );

    const duplicarBloque = (id: string) => {
        const i = bloques.findIndex((b) => b.id === id);

        if (i < 0) {
            return;
        }

        const copia = { ...clonar(bloques[i]), id: nuevoId() };
        historial.cambiar([
            ...bloques.slice(0, i + 1),
            copia,
            ...bloques.slice(i + 1),
        ]);
        setSeleccionado(copia.id);
        setEnfocar((e) => ({ id: copia.id, n: (e?.n ?? 0) + 1 }));
    };

    const eliminarBloque = (id: string) => {
        const bloque = bloques.find((b) => b.id === id);
        historial.cambiar(bloques.filter((b) => b.id !== id));

        if (seleccionado === id) {
            setSeleccionado(null);
        }

        toast(
            `${registro[bloque?.tipo ?? '']?.etiqueta ?? 'Bloque'} eliminado.`,
            {
                action: {
                    label: 'Deshacer',
                    onClick: () => historial.deshacer(),
                },
            },
        );
    };

    const agregarBloque = (tipo: string) => {
        const definicion = registro[tipo];

        if (!definicion) {
            return;
        }

        const nuevo = crearBloque(tipo, definicion);
        const i = seleccionado
            ? bloques.findIndex((b) => b.id === seleccionado)
            : -1;
        const lista =
            i >= 0
                ? [...bloques.slice(0, i + 1), nuevo, ...bloques.slice(i + 1)]
                : [...bloques, nuevo];
        historial.cambiar(lista);
        setSeleccionado(nuevo.id);
        setEnfocar((e) => ({ id: nuevo.id, n: (e?.n ?? 0) + 1 }));
        setVistaPrevia({
            id: nuevo.id,
            animacion: nuevo.animacion,
            n: Date.now(),
        });
    };

    const moverBloque = (de: number, a: number) => {
        const lista = [...bloques];
        const [movido] = lista.splice(de, 1);
        lista.splice(a, 0, movido);
        historial.cambiar(lista);
    };

    const previsualizar = (animacion: PresetAnimacion | null) => {
        setVistaPrevia(
            animacion && seleccionado
                ? { id: seleccionado, animacion, n: Date.now() }
                : null,
        );
    };

    // ---------- Teclado ----------
    const teclear = useCallback(
        (e: KeyboardEvent) => {
            const mod = e.metaKey || e.ctrlKey;
            const tecla = e.key.toLowerCase();

            if (mod && tecla === 'z') {
                e.preventDefault();

                if (e.shiftKey) {
                    historial.rehacer();
                } else {
                    historial.deshacer();
                }

                return;
            }

            if (mod && tecla === 'y') {
                e.preventDefault();
                historial.rehacer();

                return;
            }

            if (mod && tecla === 's') {
                e.preventDefault();
                void guardar();

                return;
            }

            if (
                esCampoDeTexto(e.target) ||
                document.querySelector('[role="dialog"]')
            ) {
                return;
            }

            if (e.key === 'Escape') {
                setSeleccionado(null);
            } else if (
                (e.key === 'Delete' || e.key === 'Backspace') &&
                seleccionado
            ) {
                e.preventDefault();
                eliminarBloque(seleccionado);
            } else if (mod && tecla === 'd' && seleccionado) {
                e.preventDefault();
                duplicarBloque(seleccionado);
            }
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [historial, guardar, seleccionado, bloques],
    );

    useEffect(() => {
        window.addEventListener('keydown', teclear);

        return () => window.removeEventListener('keydown', teclear);
    }, [teclear]);

    // ---------- Publicación ----------
    const publicarPagina = () => {
        window.clearTimeout(temporizador.current);
        const enviados = bloquesRef.current;
        router.post(
            publicar.url(pagina.id),
            // Los bloques son JSON plano; el tipo de Inertia no modela objetos anidados arbitrarios.
            {
                bloques: enviados as unknown as string[],
                nota: nota.trim() || null,
            },
            {
                preserveScroll: true,
                preserveState: true,
                onStart: () => setPublicando(true),
                onFinish: () => setPublicando(false),
                onSuccess: () => {
                    ultimoGuardado.current = JSON.stringify(enviados);
                    setGuardado(
                        JSON.stringify(bloquesRef.current) ===
                            ultimoGuardado.current
                            ? 'guardado'
                            : 'pendiente',
                    );
                    setConfirmarPublicar(false);
                    setNota('');
                },
                onError: (errores) => {
                    setConfirmarPublicar(false);
                    toast.error(
                        Object.values(errores)[0] ??
                            'Revisa los bloques marcados antes de publicar.',
                    );
                },
            },
        );
    };

    const despublicarPagina = () => {
        router.post(
            despublicar.url(pagina.id),
            {},
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => setConfirmarDespublicar(false),
            },
        );
    };

    const abrirHistorial = () => {
        setVerHistorial(true);
        router.reload({ only: ['versiones'] });
    };

    const sugerencias = useMemo<SugerenciaEnlace[]>(
        () => [
            { valor: '/', etiqueta: 'Inicio' },
            { valor: '#demo', etiqueta: 'Sección de demostración' },
            { valor: '/login', etiqueta: 'Iniciar sesión' },
            { valor: 'mailto:', etiqueta: 'Correo' },
            { valor: 'tel:+52', etiqueta: 'Teléfono' },
            { valor: 'wa.me/52', etiqueta: 'WhatsApp' },
            ...paginas
                .filter((p) => !p.es_inicio && p.url)
                .map((p) => ({ valor: p.url, etiqueta: p.titulo })),
        ],
        [paginas],
    );

    const publicada = pagina.estado === 'publicada';
    const destinoGaleria = bloqueActual
        ? `Se insertará después de «${registro[bloqueActual.tipo]?.etiqueta ?? bloqueActual.tipo}».`
        : 'Se agregará al final de la página.';

    // ---------- Paneles ----------
    const panelBloques = (
        <div className="flex h-full min-h-0 flex-col">
            <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-2">
                <h2 className="font-display text-[15px] font-bold">Bloques</h2>
                <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setGaleria(true)}
                >
                    <Plus aria-hidden="true" />
                    Agregar
                </Button>
            </div>
            <div className="scroll-fino min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-2 pb-4">
                {bloques.length === 0 ? (
                    <p className="px-2 py-6 text-center text-[13px] text-muted-foreground">
                        La página está vacía.
                    </p>
                ) : (
                    <ListaBloques
                        bloques={bloques}
                        seleccionado={seleccionado}
                        alSeleccionar={(id) => {
                            seleccionarDesdeLista(id);
                            setHoja((h) => (h === 'bloques' ? 'inspector' : h));
                        }}
                        alMover={moverBloque}
                        alAlternarVisible={(id) =>
                            actualizarBloque(id, {
                                visible: !bloques.find((b) => b.id === id)
                                    ?.visible,
                            })
                        }
                        alDuplicar={duplicarBloque}
                        alEliminar={eliminarBloque}
                    />
                )}
            </div>
            <p className="hidden border-t border-border px-4 py-3 text-xs leading-relaxed text-muted-foreground lg:block">
                <kbd className="font-sans font-medium text-foreground">
                    Ctrl Z
                </kbd>{' '}
                deshacer,{' '}
                <kbd className="font-sans font-medium text-foreground">
                    Ctrl D
                </kbd>{' '}
                duplicar,{' '}
                <kbd className="font-sans font-medium text-foreground">
                    Supr
                </kbd>{' '}
                eliminar.
            </p>
        </div>
    );

    const panelInspector = (
        <Inspector
            bloque={bloqueActual}
            sugerencias={sugerencias}
            alCambiarContenido={(clave, valor, agrupar) =>
                bloqueActual &&
                actualizarBloque(
                    bloqueActual.id,
                    {
                        contenido: {
                            ...bloqueActual.contenido,
                            [clave]: valor,
                        },
                    },
                    agrupar ? `${bloqueActual.id}:${agrupar}` : undefined,
                )
            }
            alCambiarBloque={(cambios) =>
                bloqueActual && actualizarBloque(bloqueActual.id, cambios)
            }
            alPrevisualizar={previsualizar}
            alDuplicar={() => bloqueActual && duplicarBloque(bloqueActual.id)}
            alEliminar={() => bloqueActual && eliminarBloque(bloqueActual.id)}
        />
    );

    return (
        <>
            <Head title={`Editar ${pagina.titulo}`} />
            <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
                {/* Barra superior */}
                <header className="relative z-20 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-surface px-2 sm:px-3">
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Link
                                href={studioIndex.url()}
                                className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                                aria-label="Volver a las páginas"
                            >
                                <ArrowLeft
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            </Link>
                        </TooltipTrigger>
                        <TooltipContent>Todas las páginas</TooltipContent>
                    </Tooltip>
                    <SimboloAulora className="hidden size-6 sm:block" />

                    <DropdownMenu>
                        <DropdownMenuTrigger className="flex h-9 min-w-0 items-center gap-1.5 rounded-md px-2 text-left hover:bg-accent">
                            <span className="truncate font-display text-[15px] font-bold">
                                {pagina.titulo}
                            </span>
                            <ChevronDown
                                className="size-4 shrink-0 text-muted-foreground"
                                aria-hidden="true"
                            />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="w-60">
                            <DropdownMenuLabel>
                                Cambiar de página
                            </DropdownMenuLabel>
                            {paginas.map((p) => (
                                <DropdownMenuItem
                                    key={p.id}
                                    onSelect={() =>
                                        router.visit(editor.url(p.id))
                                    }
                                >
                                    {p.id === pagina.id ? (
                                        <Check aria-hidden="true" />
                                    ) : (
                                        <span className="size-4" />
                                    )}
                                    <span className="truncate">{p.titulo}</span>
                                    {p.es_inicio && (
                                        <span className="ml-auto text-xs text-muted-foreground">
                                            Inicio
                                        </span>
                                    )}
                                </DropdownMenuItem>
                            ))}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                                onSelect={() => setConfiguracion(true)}
                            >
                                <Settings2 aria-hidden="true" /> Configuración
                                de la página
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <EstadoPublicacion
                        publicada={publicada}
                        sinPublicar={sinPublicar}
                    />
                    <IndicadorGuardado
                        estado={guardado}
                        alReintentar={() => void guardar()}
                    />

                    {/* Dispositivo: el gesto memorable del editor */}
                    <div className="absolute left-1/2 hidden -translate-x-1/2 md:block">
                        <SelectorDispositivo
                            valor={dispositivo}
                            alCambiar={setDispositivo}
                        />
                    </div>

                    <div className="ml-auto flex items-center gap-1">
                        <BotonBarra
                            etiqueta="Deshacer (Ctrl+Z)"
                            alPulsar={historial.deshacer}
                            deshabilitado={!historial.puedeDeshacer}
                        >
                            <Undo2 className="size-4" />
                        </BotonBarra>
                        <BotonBarra
                            etiqueta="Rehacer (Ctrl+Shift+Z)"
                            alPulsar={historial.rehacer}
                            deshabilitado={!historial.puedeRehacer}
                        >
                            <Redo2 className="size-4" />
                        </BotonBarra>
                        <span
                            className="mx-1 hidden h-5 w-px bg-border sm:block"
                            aria-hidden="true"
                        />
                        <span className="hidden sm:contents">
                            <BotonBarra
                                etiqueta="Historial de versiones"
                                alPulsar={abrirHistorial}
                            >
                                <History className="size-4" />
                            </BotonBarra>
                            <BotonBarra
                                etiqueta="Configuración de la página"
                                alPulsar={() => setConfiguracion(true)}
                            >
                                <Settings2 className="size-4" />
                            </BotonBarra>
                        </span>

                        <DropdownMenu>
                            <DropdownMenuTrigger
                                className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                                aria-label="Más acciones"
                            >
                                <MoreHorizontal
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-56">
                                {publicada && (
                                    <DropdownMenuItem asChild>
                                        <a
                                            href={pagina.url}
                                            target="_blank"
                                            rel="noopener"
                                        >
                                            <ExternalLink aria-hidden="true" />{' '}
                                            Ver en el sitio
                                        </a>
                                    </DropdownMenuItem>
                                )}
                                <DropdownMenuItem
                                    className="sm:hidden"
                                    onSelect={abrirHistorial}
                                >
                                    <History aria-hidden="true" /> Historial de
                                    versiones
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    className="sm:hidden"
                                    onSelect={() => setConfiguracion(true)}
                                >
                                    <Settings2 aria-hidden="true" />{' '}
                                    Configuración
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    onSelect={() =>
                                        router.post(duplicar.url(pagina.id))
                                    }
                                >
                                    <Copy aria-hidden="true" /> Duplicar página
                                </DropdownMenuItem>
                                {publicada && (
                                    <>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                            variant="destructive"
                                            onSelect={() =>
                                                setConfirmarDespublicar(true)
                                            }
                                        >
                                            <EyeOff aria-hidden="true" />{' '}
                                            Despublicar
                                        </DropdownMenuItem>
                                    </>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>

                        {publicada && (
                            <a
                                href={pagina.url}
                                target="_blank"
                                rel="noopener"
                                className="hidden h-9 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground xl:flex"
                            >
                                <ExternalLink
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Ver en sitio
                            </a>
                        )}

                        <Button
                            onClick={() => setConfirmarPublicar(true)}
                            disabled={publicando || bloques.length === 0}
                            className="relative ml-1"
                        >
                            {publicando ? (
                                <LoaderCircle
                                    className="animate-spin"
                                    aria-hidden="true"
                                />
                            ) : (
                                <CloudUpload aria-hidden="true" />
                            )}
                            <span className="hidden sm:inline">Publicar</span>
                            {sinPublicar && (
                                <span
                                    className="absolute -top-1 -right-1 size-2.5 rounded-full bg-laton-400 ring-2 ring-surface"
                                    aria-hidden="true"
                                />
                            )}
                        </Button>
                    </div>
                </header>

                <div className="flex min-h-0 flex-1">
                    {/* Panel izquierdo */}
                    <aside
                        className="hidden w-[272px] shrink-0 border-r border-border bg-surface lg:block"
                        aria-label="Bloques"
                    >
                        {panelBloques}
                    </aside>

                    {/* Lienzo */}
                    <main className="relative min-w-0 flex-1 bg-[radial-gradient(var(--color-border)_1px,transparent_1px)] [background-size:18px_18px]">
                        {bloques.length === 0 ? (
                            <div className="grid h-full place-items-center p-6">
                                <div className="w-full max-w-md rounded-xl border border-border bg-surface p-2 shadow-xs">
                                    <Vacio
                                        icono={Sparkles}
                                        titulo="Empieza tu página"
                                        descripcion="Agrega bloques desde la galería o parte del contenido del inicio y ajústalo."
                                        accion={
                                            <div className="flex flex-wrap justify-center gap-2">
                                                <Button
                                                    onClick={() =>
                                                        setGaleria(true)
                                                    }
                                                >
                                                    <Plus aria-hidden="true" />{' '}
                                                    Agregar bloque
                                                </Button>
                                                <Button
                                                    variant="outline"
                                                    onClick={() =>
                                                        historial.cambiar(
                                                            bloquesPredeterminados(),
                                                        )
                                                    }
                                                >
                                                    Usar el inicio como base
                                                </Button>
                                            </div>
                                        }
                                    />
                                </div>
                            </div>
                        ) : (
                            <Lienzo
                                bloques={bloques}
                                dispositivo={dispositivo}
                                seleccionado={seleccionado}
                                alSeleccionar={setSeleccionado}
                                alMostrar={(id) =>
                                    actualizarBloque(id, { visible: true })
                                }
                                enfocar={enfocar}
                                vistaPrevia={vistaPrevia}
                                alTeclear={teclear}
                            />
                        )}
                    </main>

                    {/* Inspector */}
                    <aside
                        className="hidden w-[320px] shrink-0 border-l border-border bg-surface lg:block"
                        aria-label="Inspector"
                    >
                        {panelInspector}
                    </aside>
                </div>

                {/* Móvil y tableta: barra inferior con hojas */}
                <nav
                    className="flex shrink-0 items-center gap-2 border-t border-border bg-surface px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden"
                    aria-label="Paneles del editor"
                >
                    <Button
                        variant="outline"
                        className="h-10"
                        onClick={() => setHoja('bloques')}
                    >
                        <LayoutList aria-hidden="true" /> Bloques
                    </Button>
                    <div className="md:hidden">
                        <SelectorDispositivo
                            valor={dispositivo}
                            alCambiar={setDispositivo}
                            compacto
                        />
                    </div>
                    <Button
                        className="ml-auto h-10 min-w-0"
                        variant={bloqueActual ? 'default' : 'outline'}
                        disabled={!bloqueActual}
                        onClick={() => setHoja('inspector')}
                    >
                        <PanelRight aria-hidden="true" />
                        <span className="truncate">
                            {bloqueActual
                                ? `Editar ${registro[bloqueActual.tipo]?.etiqueta ?? ''}`
                                : 'Toca un bloque'}
                        </span>
                    </Button>
                </nav>
            </div>

            <Drawer.Root
                open={hoja !== null}
                onOpenChange={(v) => !v && setHoja(null)}
            >
                <Drawer.Portal>
                    <Drawer.Overlay className="fixed inset-0 z-40 bg-tinta/25 lg:hidden" />
                    <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 flex h-[78dvh] flex-col rounded-t-xl border-t border-border bg-surface outline-none lg:hidden">
                        <div
                            className="mx-auto mt-2.5 mb-1 h-1.5 w-10 shrink-0 rounded-full bg-border-strong"
                            aria-hidden="true"
                        />
                        <Drawer.Title className="sr-only">
                            {hoja === 'bloques'
                                ? 'Bloques de la página'
                                : 'Editar bloque'}
                        </Drawer.Title>
                        <Drawer.Description className="sr-only">
                            Panel del editor
                        </Drawer.Description>
                        <div className="min-h-0 flex-1">
                            {hoja === 'bloques' ? panelBloques : panelInspector}
                        </div>
                    </Drawer.Content>
                </Drawer.Portal>
            </Drawer.Root>

            <GaleriaBloques
                abierto={galeria}
                alCambiar={setGaleria}
                alAgregar={agregarBloque}
                destino={destinoGaleria}
            />
            <PanelConfiguracion
                pagina={pagina}
                abierto={configuracion}
                alCambiar={setConfiguracion}
            />
            <PanelHistorial
                paginaId={pagina.id}
                versiones={versiones}
                abierto={verHistorial}
                alCambiar={setVerHistorial}
                alRestaurada={() => {
                    restaurada.current = true;
                }}
            />

            <Confirmar
                abierto={confirmarPublicar}
                alCambiar={setConfirmarPublicar}
                titulo={publicada ? 'Publicar cambios' : 'Publicar página'}
                descripcion={
                    pagina.es_inicio
                        ? 'La página de inicio de Aulora se actualizará para todos los visitantes en cuanto publiques.'
                        : `La página quedará visible en ${pagina.url}.`
                }
                accion={publicada ? 'Publicar cambios' : 'Publicar página'}
                alConfirmar={publicarPagina}
                procesando={publicando}
            >
                <label className="grid gap-1.5 text-[13px] font-medium">
                    Nota de la versión (opcional)
                    <input
                        value={nota}
                        onChange={(e) => setNota(e.target.value)}
                        maxLength={160}
                        placeholder="Ej. Nuevo testimonio y precios de 2027"
                        className={claseControl}
                    />
                </label>
            </Confirmar>

            <Confirmar
                abierto={confirmarDespublicar}
                alCambiar={setConfirmarDespublicar}
                titulo="Despublicar página"
                descripcion={
                    pagina.es_inicio
                        ? 'El inicio volverá a mostrar el contenido predeterminado de Aulora. Tu borrador se conserva.'
                        : 'La página dejará de estar disponible para los visitantes. Tu borrador se conserva.'
                }
                accion="Despublicar"
                peligro
                alConfirmar={despublicarPagina}
            />
        </>
    );
}

// Pantalla completa: el editor no usa el marco del sistema. Inertia llama
// primero con las props (se devuelve un elemento) y luego con la página.
EditorPagina.layout = (nodo: unknown): ReactNode =>
    isValidElement(nodo) ? nodo : <></>;

function BotonBarra({
    etiqueta,
    alPulsar,
    deshabilitado,
    children,
}: {
    etiqueta: string;
    alPulsar: () => void;
    deshabilitado?: boolean;
    children: ReactNode;
}) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <button
                    type="button"
                    onClick={alPulsar}
                    disabled={deshabilitado}
                    aria-label={etiqueta}
                    className="grid size-9 place-items-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-35 disabled:hover:bg-transparent"
                >
                    {children}
                </button>
            </TooltipTrigger>
            <TooltipContent>{etiqueta}</TooltipContent>
        </Tooltip>
    );
}

const dispositivos: {
    valor: Dispositivo;
    etiqueta: string;
    icono: typeof Monitor;
}[] = [
    { valor: 'escritorio', etiqueta: 'Escritorio (1280 px)', icono: Monitor },
    { valor: 'tableta', etiqueta: 'Tableta (820 px)', icono: Tablet },
    { valor: 'movil', etiqueta: 'Móvil (390 px)', icono: Smartphone },
];

function SelectorDispositivo({
    valor,
    alCambiar,
    compacto,
}: {
    valor: Dispositivo;
    alCambiar: (d: Dispositivo) => void;
    compacto?: boolean;
}) {
    return (
        <div
            role="radiogroup"
            aria-label="Vista previa por dispositivo"
            className="relative flex rounded-lg bg-muted p-0.5"
        >
            {dispositivos.map(({ valor: v, etiqueta, icono: Icono }) => {
                const activo = v === valor;

                return (
                    <Tooltip key={v}>
                        <TooltipTrigger asChild>
                            <button
                                type="button"
                                role="radio"
                                aria-checked={activo}
                                aria-label={etiqueta}
                                onClick={() => alCambiar(v)}
                                className={cn(
                                    'relative grid h-8 place-items-center rounded-md transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                    compacto ? 'w-9' : 'w-11',
                                    activo
                                        ? 'text-foreground'
                                        : 'text-muted-foreground hover:text-foreground',
                                )}
                            >
                                {activo && (
                                    <motion.span
                                        layoutId={
                                            compacto
                                                ? 'dispositivo-compacto'
                                                : 'dispositivo'
                                        }
                                        transition={transicion.resorte}
                                        className="absolute inset-0 rounded-md bg-surface shadow-xs"
                                    >
                                        <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-laton-400" />
                                    </motion.span>
                                )}
                                <Icono
                                    className="relative size-4"
                                    aria-hidden="true"
                                />
                            </button>
                        </TooltipTrigger>
                        <TooltipContent>{etiqueta}</TooltipContent>
                    </Tooltip>
                );
            })}
        </div>
    );
}

function IndicadorGuardado({
    estado,
    alReintentar,
}: {
    estado: EstadoGuardado;
    alReintentar: () => void;
}) {
    const contenido: Record<EstadoGuardado, ReactNode> = {
        guardado: (
            <>
                <Check className="size-3.5 text-success" aria-hidden="true" />{' '}
                Guardado
            </>
        ),
        pendiente: (
            <>
                <span
                    className="size-1.5 rounded-full bg-laton-400"
                    aria-hidden="true"
                />{' '}
                Cambios sin guardar
            </>
        ),
        guardando: (
            <>
                <LoaderCircle
                    className="size-3.5 animate-spin"
                    aria-hidden="true"
                />{' '}
                Guardando…
            </>
        ),
        error: (
            <button
                type="button"
                onClick={alReintentar}
                className="flex items-center gap-1.5 font-medium text-danger hover:underline"
            >
                <AlertCircle className="size-3.5" aria-hidden="true" /> No se
                guardó. Reintentar
            </button>
        ),
    };

    return (
        <div
            className="hidden min-w-0 items-center text-xs text-muted-foreground sm:flex"
            role="status"
            aria-live="polite"
        >
            <AnimatePresence mode="wait" initial={false}>
                <motion.span
                    key={estado}
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -3 }}
                    transition={transicion.rapida}
                    className="flex items-center gap-1.5 whitespace-nowrap"
                >
                    {contenido[estado]}
                </motion.span>
            </AnimatePresence>
        </div>
    );
}

function EstadoPublicacion({
    publicada,
    sinPublicar,
}: {
    publicada: boolean;
    sinPublicar: boolean;
}) {
    const texto = !publicada
        ? 'Sin publicar'
        : sinPublicar
          ? 'Cambios sin publicar'
          : 'Publicada';

    return (
        <div className="hidden shrink-0 xl:block">
            <AnimatePresence mode="wait" initial={false}>
                <motion.span
                    key={texto}
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={transicion.base}
                    className={cn(
                        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1',
                        publicada && !sinPublicar
                            ? 'bg-success-soft text-success ring-success/15'
                            : 'bg-surface text-muted-foreground ring-border',
                    )}
                >
                    <span
                        className={cn(
                            'size-1.5 rounded-full',
                            publicada && !sinPublicar
                                ? 'bg-success'
                                : 'bg-laton-400',
                        )}
                        aria-hidden="true"
                    />
                    {texto}
                </motion.span>
            </AnimatePresence>
        </div>
    );
}
