import { Link, router } from '@inertiajs/react';
import {
    Copy,
    Download,
    FileSpreadsheet,
    FileText,
    LoaderCircle,
    MoreHorizontal,
    RefreshCw,
    Save,
    Share2,
    Trash2,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { EditorDiseno, Segmentado } from '@/components/reportes/editor-diseno';
import { EditorFiltros } from '@/components/reportes/editor-filtros';
import { EditorOrden } from '@/components/reportes/editor-orden';
import { descargar, enviar, ErrorReporte } from '@/components/reportes/http';
import { IconoReporte } from '@/components/reportes/icono';
import { PanelColumnas } from '@/components/reportes/panel-columnas';
import type {
    ColorReporte,
    Definicion,
    Diseno,
    FiltroDefinicion,
    FuenteCatalogo,
    ResultadoVistaPrevia,
} from '@/components/reportes/tipos';
import { desdeServidor, paraServidor } from '@/components/reportes/tipos';
import { VistaPrevia } from '@/components/reportes/vista-previa';
import { claseControl } from '@/components/sistema/campo';
import { Confirmar } from '@/components/sistema/confirmar';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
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
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import {
    destroy,
    duplicar,
    exportar,
    index as rutaIndex,
    store,
    update,
    vistaPrevia,
    vistaPreviaPdf,
} from '@/routes/reportes';

type Props = {
    fuentes: FuenteCatalogo[];
    colores: ColorReporte[];
    paleta: string[];
    disenoInicial: Diseno;
    operadores: Record<string, string[]>;
    limites: Record<string, number>;
    reporte: {
        id: number;
        nombre: string;
        compartido: boolean;
        propio: boolean;
        autor: string | null;
        definicion: Record<string, unknown>;
    } | null;
    predefinido: {
        clave: string;
        nombre: string;
        definicion: Record<string, unknown>;
    } | null;
    puedeExportar: boolean;
};

/** Un filtro a medio capturar no se manda a la vista previa (sí al guardar, para avisar). */
function filtroCompleto(f: FiltroDefinicion): boolean {
    if (f.operador === 'vacio' || f.operador === 'no_vacio') {
        return true;
    }

    if (Array.isArray(f.valor)) {
        return f.operador === 'entre'
            ? f.valor.length === 2 &&
                  f.valor.every((v) => v !== '' && v !== null)
            : f.valor.some((v) => String(v).trim() !== '');
    }

    return f.valor !== null && String(f.valor).trim() !== '';
}

function definicionNueva(
    fuente: FuenteCatalogo | undefined,
    diseno: Diseno,
): Definicion {
    return {
        fuente: fuente?.clave ?? '',
        columnas: (fuente?.campos ?? [])
            .slice(0, 4)
            .map((c) => ({ campo: c.clave, etiqueta: '' })),
        filtros: [],
        orden: [],
        agrupar: null,
        totales: false,
        diseno: { ...diseno },
    };
}

export default function Constructor({
    fuentes,
    colores,
    paleta,
    disenoInicial,
    operadores,
    limites,
    reporte,
    predefinido,
    puedeExportar,
}: Props) {
    const inicial = useMemo(() => {
        if (reporte) {
            return desdeServidor(reporte.definicion, disenoInicial);
        }

        if (predefinido) {
            return desdeServidor(predefinido.definicion, disenoInicial);
        }

        return definicionNueva(fuentes[0], disenoInicial);
    }, [reporte, predefinido, fuentes, disenoInicial]);

    const [definicion, setDefinicion] = useState<Definicion>(inicial);
    const [guardada, setGuardada] = useState(() =>
        JSON.stringify(paraServidor(inicial)),
    );
    const [resultado, setResultado] = useState<ResultadoVistaPrevia | null>(
        null,
    );
    const [errorPrevia, setErrorPrevia] = useState<string | null>(null);
    const [cargando, setCargando] = useState(false);
    const [vista, setVista] = useState<'tabla' | 'pdf'>('tabla');
    const [pdf, setPdf] = useState<{ url: string; firma: string } | null>(null);
    const [generandoPdf, setGenerandoPdf] = useState(false);
    const [errorPdf, setErrorPdf] = useState<string | null>(null);
    const [dialogo, setDialogo] = useState<'guardar' | 'eliminar' | null>(null);

    useEffect(() => {
        setDefinicion(inicial);
        setGuardada(JSON.stringify(paraServidor(inicial)));
    }, [inicial]);

    const fuente = fuentes.find((f) => f.clave === definicion.fuente);
    const campos = fuente?.campos ?? [];
    const acento =
        colores.find((c) => c.clave === definicion.diseno.color)?.hex ??
        '#193F35';
    const firma = JSON.stringify(paraServidor(definicion));
    const sinGuardar = firma !== guardada;
    const propio = reporte?.propio ?? false;

    const poner = <K extends keyof Definicion>(
        clave: K,
        valor: Definicion[K],
    ) => setDefinicion((d) => ({ ...d, [clave]: valor }));

    // Vista previa en vivo con espera corta y cancelación de la petición anterior.
    const firmaPrevia = JSON.stringify(
        paraServidor({
            ...definicion,
            filtros: definicion.filtros.filter(filtroCompleto),
        }),
    );

    useEffect(() => {
        if (!definicion.fuente || definicion.columnas.length === 0) {
            setResultado(null);

            return;
        }

        const control = new AbortController();
        const espera = window.setTimeout(async () => {
            setCargando(true);

            try {
                const respuesta = await enviar(
                    vistaPrevia.url(),
                    { definicion: JSON.parse(firmaPrevia) },
                    control.signal,
                );
                setResultado((await respuesta.json()) as ResultadoVistaPrevia);
                setErrorPrevia(null);
            } catch (e) {
                if (!control.signal.aborted) {
                    setErrorPrevia(
                        e instanceof Error
                            ? e.message
                            : 'No se pudo calcular la vista previa.',
                    );
                }
            } finally {
                if (!control.signal.aborted) {
                    setCargando(false);
                }
            }
        }, 380);

        return () => {
            control.abort();
            window.clearTimeout(espera);
        };
    }, [firmaPrevia, definicion.fuente, definicion.columnas.length]);

    const generarPdf = useCallback(async () => {
        setGenerandoPdf(true);
        setErrorPdf(null);

        try {
            const respuesta = await enviar(vistaPreviaPdf.url(), {
                definicion: paraServidor(definicion),
            });
            const url = URL.createObjectURL(await respuesta.blob());
            setPdf((anterior) => {
                if (anterior) {
                    URL.revokeObjectURL(anterior.url);
                }

                return { url, firma };
            });
        } catch (e) {
            setErrorPdf(
                e instanceof Error ? e.message : 'No se pudo generar el PDF.',
            );
        } finally {
            setGenerandoPdf(false);
        }
    }, [definicion, firma]);

    useEffect(
        () => () => {
            if (pdf) {
                URL.revokeObjectURL(pdf.url);
            }
        },
        [pdf],
    );

    useEffect(() => {
        if (
            vista === 'pdf' &&
            !pdf &&
            !generandoPdf &&
            !errorPdf &&
            puedeExportar
        ) {
            void generarPdf();
        }
    }, [vista, pdf, generandoPdf, errorPdf, puedeExportar, generarPdf]);

    const cambiarFuente = (clave: string) => {
        if (clave === definicion.fuente) {
            return;
        }

        const nueva = fuentes.find((f) => f.clave === clave);
        setDefinicion((d) => ({
            ...definicionNueva(nueva, d.diseno),
            diseno: { ...d.diseno, titulo: '', grafica: disenoInicial.grafica },
        }));
    };

    const exportarComo = (formato: 'pdf' | 'excel') =>
        descargar(
            exportar.url(),
            { definicion: paraServidor(definicion), formato },
            `reporte.${formato === 'pdf' ? 'pdf' : 'xlsx'}`,
        );

    const titulo = reporte?.nombre ?? predefinido?.nombre ?? 'Nuevo reporte';

    if (fuentes.length === 0) {
        return (
            <>
                <EncabezadoPagina
                    titulo="Nuevo reporte"
                    migas={[
                        { titulo: 'Reportes', href: rutaIndex.url() },
                        { titulo: 'Constructor' },
                    ]}
                />
                <Vacio
                    titulo="No hay fuentes de datos disponibles"
                    descripcion="Tu rol no tiene acceso a alumnos, finanzas ni personal. Pide a Dirección que te asigne los permisos que necesitas."
                />
            </>
        );
    }

    return (
        <>
            <EncabezadoPagina
                titulo={titulo}
                migas={[
                    { titulo: 'Reportes', href: rutaIndex.url() },
                    { titulo: reporte ? 'Editar' : 'Constructor' },
                ]}
                descripcion={
                    reporte && !propio
                        ? `Compartido por ${reporte.autor ?? 'otra persona'}. Puedes ajustarlo y guardarlo como tuyo.`
                        : predefinido
                          ? 'Reporte predefinido. Ajústalo y guárdalo para tenerlo en Mis reportes.'
                          : 'Elige la fuente, las columnas y los filtros; la vista previa se actualiza sola.'
                }
                acciones={
                    <div className="flex flex-wrap items-center gap-2">
                        {sinGuardar && reporte && propio && (
                            <span className="text-xs text-muted-foreground">
                                Cambios sin guardar
                            </span>
                        )}
                        {puedeExportar && (
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="outline">
                                        <Download aria-hidden="true" />
                                        Descargar
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuItem
                                        onSelect={() =>
                                            void exportarComo('pdf')
                                        }
                                    >
                                        <FileText aria-hidden="true" /> PDF
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        onSelect={() =>
                                            void exportarComo('excel')
                                        }
                                    >
                                        <FileSpreadsheet aria-hidden="true" />{' '}
                                        Excel
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        )}
                        <Button onClick={() => setDialogo('guardar')}>
                            <Save aria-hidden="true" />
                            {reporte && propio
                                ? 'Guardar cambios'
                                : 'Guardar reporte'}
                        </Button>
                        {reporte && (
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        aria-label="Más acciones"
                                    >
                                        <MoreHorizontal aria-hidden="true" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuItem
                                        onSelect={() =>
                                            router.post(
                                                duplicar.url(reporte.id),
                                                { abrir: true },
                                            )
                                        }
                                    >
                                        <Copy aria-hidden="true" /> Duplicar
                                    </DropdownMenuItem>
                                    {propio && (
                                        <>
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem
                                                variant="destructive"
                                                onSelect={() =>
                                                    setDialogo('eliminar')
                                                }
                                            >
                                                <Trash2 aria-hidden="true" />{' '}
                                                Eliminar
                                            </DropdownMenuItem>
                                        </>
                                    )}
                                </DropdownMenuContent>
                            </DropdownMenu>
                        )}
                    </div>
                }
            />

            <div className="grid items-start gap-6 lg:grid-cols-[minmax(340px,440px)_minmax(0,1fr)] xl:gap-8">
                <div className="min-w-0 space-y-0 divide-y divide-border rounded-xl border border-border bg-surface shadow-xs">
                    <Paso numero={1} titulo="Fuente de datos">
                        <div
                            role="radiogroup"
                            aria-label="Fuente de datos"
                            className="grid grid-cols-2 gap-1.5 lg:grid-cols-1 xl:grid-cols-2"
                        >
                            {fuentes.map((f) => {
                                const activa = f.clave === definicion.fuente;

                                return (
                                    <button
                                        key={f.clave}
                                        type="button"
                                        role="radio"
                                        aria-checked={activa}
                                        onClick={() => cambiarFuente(f.clave)}
                                        title={f.descripcion}
                                        className={cn(
                                            'flex min-h-11 items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-sm transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25',
                                            activa
                                                ? 'border-primary bg-secondary/70 font-medium text-foreground'
                                                : 'border-border hover:border-border-strong',
                                        )}
                                    >
                                        <IconoReporte
                                            nombre={f.icono}
                                            className={cn(
                                                'size-4 shrink-0',
                                                activa
                                                    ? 'text-primary'
                                                    : 'text-muted-foreground',
                                            )}
                                        />
                                        {f.etiqueta}
                                    </button>
                                );
                            })}
                        </div>
                        {fuente && (
                            <p className="mt-2 text-xs text-muted-foreground">
                                {fuente.descripcion}
                            </p>
                        )}
                    </Paso>

                    <Paso
                        numero={2}
                        titulo="Columnas"
                        detalle={`${definicion.columnas.length} de ${limites.columnas ?? 40}`}
                    >
                        <PanelColumnas
                            campos={campos}
                            columnas={definicion.columnas}
                            alCambiar={(c) => poner('columnas', c)}
                            maximo={limites.columnas ?? 40}
                        />
                    </Paso>

                    <Paso
                        numero={3}
                        titulo="Filtros"
                        detalle={
                            definicion.filtros.length > 0
                                ? String(definicion.filtros.length)
                                : undefined
                        }
                    >
                        <EditorFiltros
                            key={definicion.fuente}
                            fuente={definicion.fuente}
                            campos={campos}
                            operadores={operadores}
                            filtros={definicion.filtros}
                            alCambiar={(f) => poner('filtros', f)}
                            maximo={limites.filtros ?? 12}
                        />
                    </Paso>

                    <Paso numero={4} titulo="Orden y agrupación">
                        <EditorOrden
                            campos={campos}
                            orden={definicion.orden}
                            agrupar={definicion.agrupar}
                            totales={definicion.totales}
                            maximo={limites.orden ?? 3}
                            alCambiarOrden={(o) => poner('orden', o)}
                            alCambiarAgrupar={(a) => poner('agrupar', a)}
                            alCambiarTotales={(t) => poner('totales', t)}
                        />
                    </Paso>

                    <Paso numero={5} titulo="Diseño del PDF">
                        <EditorDiseno
                            diseno={definicion.diseno}
                            campos={campos}
                            colores={colores}
                            alCambiar={(d) => poner('diseno', d)}
                        />
                    </Paso>
                </div>

                <section
                    aria-label="Vista previa"
                    className="min-w-0 lg:sticky lg:top-4"
                >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="w-full max-w-64 sm:w-64">
                            <Segmentado
                                etiqueta="Tipo de vista previa"
                                valor={vista}
                                alCambiar={setVista}
                                opciones={[
                                    { valor: 'tabla', etiqueta: 'Datos' },
                                    { valor: 'pdf', etiqueta: 'PDF' },
                                ]}
                            />
                        </div>
                        <span
                            className="flex items-center gap-2 text-xs text-muted-foreground"
                            aria-live="polite"
                        >
                            {vista === 'tabla' && cargando && (
                                <>
                                    <LoaderCircle
                                        className="size-3.5 animate-spin"
                                        aria-hidden="true"
                                    />{' '}
                                    Actualizando…
                                </>
                            )}
                            {vista === 'pdf' &&
                                pdf &&
                                pdf.firma !== firma &&
                                !generandoPdf && (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => void generarPdf()}
                                    >
                                        <RefreshCw aria-hidden="true" />{' '}
                                        Actualizar PDF
                                    </Button>
                                )}
                        </span>
                    </div>

                    {vista === 'tabla' ? (
                        errorPrevia ? (
                            <p
                                role="alert"
                                className="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger"
                            >
                                {errorPrevia}
                            </p>
                        ) : resultado ? (
                            <div
                                className={cn(
                                    'transition-opacity',
                                    cargando && 'opacity-70',
                                )}
                            >
                                <VistaPrevia
                                    resultado={resultado}
                                    cargando={cargando}
                                    acento={acento}
                                    paleta={paleta}
                                />
                            </div>
                        ) : definicion.columnas.length === 0 ? (
                            <Vacio
                                compacto
                                titulo="Agrega columnas"
                                descripcion="Elige al menos una columna para ver los datos."
                                className="rounded-xl border border-dashed border-border-strong"
                            />
                        ) : (
                            <div className="space-y-3">
                                <Skeleton className="h-12 w-60" />
                                <Skeleton className="h-80 w-full rounded-xl" />
                            </div>
                        )
                    ) : !puedeExportar ? (
                        <Vacio
                            compacto
                            icono={FileText}
                            titulo="Sin permiso para PDF"
                            descripcion="Tu rol puede consultar reportes pero no exportarlos. Pide el permiso «Exportar reportes» a Dirección."
                            className="rounded-xl border border-border bg-surface"
                        />
                    ) : errorPdf ? (
                        <div
                            role="alert"
                            className="rounded-xl border border-danger/30 bg-danger-soft px-4 py-4 text-sm text-danger"
                        >
                            <p>{errorPdf}</p>
                            <Button
                                size="sm"
                                variant="outline"
                                className="mt-3"
                                onClick={() => void generarPdf()}
                            >
                                Reintentar
                            </Button>
                        </div>
                    ) : (
                        <div className="relative overflow-hidden rounded-xl border border-border bg-muted/40">
                            {pdf && (
                                <iframe
                                    title="Vista previa del PDF"
                                    src={`${pdf.url}#toolbar=1&view=FitH`}
                                    className="h-[78vh] min-h-[480px] w-full bg-surface"
                                />
                            )}
                            {generandoPdf && (
                                <div
                                    className={cn(
                                        'grid place-items-center gap-2 text-sm text-muted-foreground',
                                        pdf
                                            ? 'absolute inset-0 bg-background/70'
                                            : 'h-[60vh]',
                                    )}
                                >
                                    <span className="flex items-center gap-2">
                                        <LoaderCircle
                                            className="size-4 animate-spin"
                                            aria-hidden="true"
                                        />{' '}
                                        Imprimiendo el PDF…
                                    </span>
                                </div>
                            )}
                        </div>
                    )}
                </section>
            </div>

            <DialogoGuardar
                abierto={dialogo === 'guardar'}
                alCambiar={(v) => setDialogo(v ? 'guardar' : null)}
                reporte={reporte}
                sugerido={
                    reporte?.nombre ??
                    predefinido?.nombre ??
                    definicion.diseno.titulo
                }
                alGuardar={(nombre, compartido, comoNuevo, terminar) => {
                    const datos = {
                        nombre,
                        compartido,
                        definicion: paraServidor(definicion),
                    };
                    const opciones = {
                        preserveScroll: true,
                        onSuccess: () => {
                            setGuardada(firma);
                            setDialogo(null);
                        },
                        onError: (errores: Record<string, string>) => {
                            const otro = Object.entries(errores).find(
                                ([k]) => k !== 'nombre',
                            );

                            if (otro) {
                                toast.error(otro[1]);
                            }
                        },
                        onFinish: terminar,
                    };

                    if (reporte && propio && !comoNuevo) {
                        router.put(update.url(reporte.id), datos, opciones);
                    } else {
                        router.post(store.url(), datos, opciones);
                    }
                }}
            />

            {reporte && propio && (
                <Confirmar
                    abierto={dialogo === 'eliminar'}
                    alCambiar={(v) => setDialogo(v ? 'eliminar' : null)}
                    titulo={`¿Eliminar «${reporte.nombre}»?`}
                    descripcion={
                        reporte.compartido
                            ? 'Está compartido: también desaparecerá para el resto de la institución. Los datos no se tocan.'
                            : 'Solo se borra la definición del reporte; los datos no se tocan.'
                    }
                    accion="Eliminar reporte"
                    peligro
                    alConfirmar={() => router.delete(destroy.url(reporte.id))}
                />
            )}
        </>
    );
}

function Paso({
    numero,
    titulo,
    detalle,
    children,
}: {
    numero: number;
    titulo: string;
    detalle?: string;
    children: ReactNode;
}) {
    return (
        <section
            className="px-4 py-5 sm:px-5"
            aria-labelledby={`paso-${numero}`}
        >
            <h2
                id={`paso-${numero}`}
                className="mb-3 flex items-center gap-2.5 font-display text-[15px] font-semibold"
            >
                <span
                    className="grid size-6 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground tabular-nums"
                    aria-hidden="true"
                >
                    {numero}
                </span>
                {titulo}
                {detalle && (
                    <span className="ml-auto text-xs font-normal text-muted-foreground tabular-nums">
                        {detalle}
                    </span>
                )}
            </h2>
            {children}
        </section>
    );
}

function DialogoGuardar({
    abierto,
    alCambiar,
    reporte,
    sugerido,
    alGuardar,
}: {
    abierto: boolean;
    alCambiar: (abierto: boolean) => void;
    reporte: Props['reporte'];
    sugerido: string;
    alGuardar: (
        nombre: string,
        compartido: boolean,
        comoNuevo: boolean,
        terminar: () => void,
    ) => void;
}) {
    const propio = reporte?.propio ?? false;
    const [nombre, setNombre] = useState('');
    const [compartido, setCompartido] = useState(false);
    const [procesando, setProcesando] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const campo = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (abierto) {
            setNombre(propio ? (reporte?.nombre ?? '') : sugerido);
            setCompartido(propio ? (reporte?.compartido ?? false) : false);
            setError(null);
        }
    }, [abierto, propio, reporte, sugerido]);

    const guardar = (comoNuevo: boolean) => {
        if (nombre.trim() === '') {
            setError('Ponle nombre al reporte.');
            campo.current?.focus();

            return;
        }

        setProcesando(true);
        setError(null);
        alGuardar(nombre.trim(), compartido, comoNuevo, () =>
            setProcesando(false),
        );
    };

    useEffect(() => {
        const quitar = router.on('error', (evento) => {
            const errores = (evento as CustomEvent).detail?.errors as
                | Record<string, string>
                | undefined;

            if (errores?.nombre) {
                setError(errores.nombre);
            }
        });

        return quitar;
    }, []);

    return (
        <Dialog open={abierto} onOpenChange={alCambiar}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>
                        {propio ? 'Guardar cambios' : 'Guardar reporte'}
                    </DialogTitle>
                    <DialogDescription>
                        Se guarda la configuración, no los datos: cada vez que
                        lo abras verás la información actual.
                    </DialogDescription>
                </DialogHeader>
                <form
                    className="space-y-4"
                    onSubmit={(e) => {
                        e.preventDefault();
                        guardar(false);
                    }}
                >
                    <div className="space-y-1.5">
                        <label
                            htmlFor="reporte-nombre"
                            className="text-sm font-medium"
                        >
                            Nombre
                        </label>
                        <input
                            ref={campo}
                            id="reporte-nombre"
                            value={nombre}
                            onChange={(e) => setNombre(e.target.value)}
                            maxLength={120}
                            aria-invalid={error !== null}
                            aria-describedby={
                                error ? 'reporte-nombre-error' : undefined
                            }
                            className={claseControl}
                            autoFocus
                        />
                        {error && (
                            <p
                                id="reporte-nombre-error"
                                className="text-sm text-danger"
                            >
                                {error}
                            </p>
                        )}
                    </div>
                    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3">
                        <input
                            type="checkbox"
                            checked={compartido}
                            onChange={(e) => setCompartido(e.target.checked)}
                            className="mt-0.5 size-4 accent-primary"
                        />
                        <span>
                            <span className="flex items-center gap-1.5 text-sm font-medium">
                                <Share2
                                    className="size-3.5"
                                    aria-hidden="true"
                                />{' '}
                                Compartir con la institución
                            </span>
                            <span className="block text-xs text-muted-foreground">
                                Quien tenga acceso a reportes podrá usarlo. Cada
                                quien verá solo los datos que su rol permite.
                            </span>
                        </span>
                    </label>
                    <DialogFooter className="gap-2 sm:gap-2">
                        {propio && (
                            <Button
                                type="button"
                                variant="ghost"
                                disabled={procesando}
                                onClick={() => guardar(true)}
                            >
                                Guardar como nuevo
                            </Button>
                        )}
                        <Button type="submit" disabled={procesando}>
                            {procesando && (
                                <LoaderCircle
                                    className="animate-spin"
                                    aria-hidden="true"
                                />
                            )}
                            {propio ? 'Guardar cambios' : 'Guardar reporte'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
