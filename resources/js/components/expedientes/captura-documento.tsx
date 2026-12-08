import {
    Camera,
    ChevronLeft,
    ChevronRight,
    FileUp,
    Images,
    LoaderCircle,
    RotateCw,
    Trash2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Campo, claseControl } from '@/components/sistema/campo';
import { PanelLateral } from '@/components/sistema/panel-lateral';
import { Selector } from '@/components/sistema/selector';
import { SelectorFecha } from '@/components/sistema/selector-fecha';
import { SubirArchivo } from '@/components/sistema/subir-archivo';
import { Button } from '@/components/ui/button';
import { transicion } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { ErrorHttp, subirConProgreso } from './http';
import { prepararImagen, tamanoLegible } from './imagen';
import type { DocumentoExpediente, Requisito } from './tipos';

type Giro = 0 | 90 | 180 | 270;
type Pagina = { id: string; archivo: File; giro: Giro; vista: string };
export type ModoCaptura = 'camara' | 'archivo';

const OTRO = 'otro';

/**
 * Alta de un documento del expediente: varias fotos con la cámara (se
 * combinan en un PDF en el servidor) o un archivo. Las fotos se optimizan en
 * el navegador antes de subir y se muestra el avance real.
 */
export function CapturaDocumento({
    abierto,
    alCambiar,
    url,
    requisitos,
    requisitoInicial,
    modoInicial = 'camara',
    reemplaza,
    limites,
    alGuardar,
}: {
    abierto: boolean;
    alCambiar: (abierto: boolean) => void;
    /** Ruta de subida (alta o reemplazo). */
    url: string;
    requisitos: Requisito[];
    requisitoInicial?: Requisito | null;
    modoInicial?: ModoCaptura;
    reemplaza?: DocumentoExpediente | null;
    limites: { mb: number; fotos: number };
    alGuardar: (documento: DocumentoExpediente, mensaje: string) => void;
}) {
    const [modo, setModo] = useState<ModoCaptura>(modoInicial);
    const [tipo, setTipo] = useState<string>(
        requisitoInicial ? String(requisitoInicial.id) : '',
    );
    const [nombre, setNombre] = useState('');
    const [vence, setVence] = useState<string | null>(null);
    const [paginas, setPaginas] = useState<Pagina[]>([]);
    const [archivo, setArchivo] = useState<File | null>(null);
    const [fase, setFase] = useState<
        'editando' | 'preparando' | 'subiendo' | 'procesando'
    >('editando');
    const [progreso, setProgreso] = useState(0);
    const [errores, setErrores] = useState<Record<string, string>>({});
    const camara = useRef<HTMLInputElement>(null);
    const galeria = useRef<HTMLInputElement>(null);
    const cancelar = useRef<AbortController | null>(null);

    // Reinicia al abrir con otro requisito o modo.
    useEffect(() => {
        if (abierto) {
            setModo(modoInicial);
            setTipo(
                reemplaza?.tipo_documento_id
                    ? String(reemplaza.tipo_documento_id)
                    : requisitoInicial
                      ? String(requisitoInicial.id)
                      : '',
            );
            setNombre(
                reemplaza && !reemplaza.tipo_documento_id
                    ? reemplaza.nombre
                    : '',
            );
            setVence(null);
            setArchivo(null);
            setErrores({});
            setFase('editando');
            setProgreso(0);
            setPaginas((actuales) => {
                actuales.forEach((p) => URL.revokeObjectURL(p.vista));

                return [];
            });
        }
    }, [abierto, modoInicial, requisitoInicial, reemplaza]);

    useEffect(
        () => () => paginas.forEach((p) => URL.revokeObjectURL(p.vista)),
        [],
    ); // eslint-disable-line react-hooks/exhaustive-deps

    const requisito = requisitos.find((r) => String(r.id) === tipo) ?? null;
    const ocupado = fase !== 'editando';
    const fijo = Boolean(reemplaza) || Boolean(requisitoInicial);

    const agregarFotos = (lista: FileList | null) => {
        if (!lista?.length) {
            return;
        }

        const nuevas: Pagina[] = [];

        for (const f of Array.from(lista)) {
            if (f.size > limites.mb * 1024 * 1024) {
                toast.error(`«${f.name}» pesa más de ${limites.mb} MB.`);
                continue;
            }

            nuevas.push({
                id: crypto.randomUUID(),
                archivo: f,
                giro: 0,
                vista: URL.createObjectURL(f),
            });
        }

        setPaginas((p) => {
            const total = [...p, ...nuevas];

            if (total.length > limites.fotos) {
                toast.error(
                    `Puedes combinar hasta ${limites.fotos} fotos en un documento.`,
                );
            }

            return total.slice(0, limites.fotos);
        });
        setErrores((e) => ({ ...e, archivo: '' }));
    };

    const girar = (id: string) =>
        setPaginas((p) =>
            p.map((x) =>
                x.id === id ? { ...x, giro: ((x.giro + 90) % 360) as Giro } : x,
            ),
        );
    const quitar = (id: string) =>
        setPaginas((p) => {
            const fuera = p.find((x) => x.id === id);

            if (fuera) {
                URL.revokeObjectURL(fuera.vista);
            }

            return p.filter((x) => x.id !== id);
        });
    const mover = (i: number, delta: -1 | 1) =>
        setPaginas((p) => {
            const j = i + delta;

            if (j < 0 || j >= p.length) {
                return p;
            }

            const copia = [...p];
            [copia[i], copia[j]] = [copia[j], copia[i]];

            return copia;
        });

    const guardar = async () => {
        const locales: Record<string, string> = {};

        if (!tipo) {
            locales.tipo = 'Elige qué documento es.';
        }

        if (tipo === OTRO && nombre.trim() === '') {
            locales.nombre = 'Escribe el nombre del documento.';
        }

        if (requisito?.requiere_vigencia && !vence) {
            locales.vence_en =
                'Este documento tiene vigencia: indica cuándo vence.';
        }

        if (modo === 'camara' ? paginas.length === 0 : !archivo) {
            locales.archivo =
                modo === 'camara'
                    ? 'Toma al menos una foto del documento.'
                    : 'Elige un archivo.';
        }

        setErrores(locales);

        if (Object.keys(locales).length > 0) {
            return;
        }

        const datos = new FormData();

        if (tipo !== OTRO) {
            datos.append('tipo_documento_id', tipo);
        } else {
            datos.append('nombre', nombre.trim());
        }

        if (vence) {
            datos.append('vence_en', vence);
        }

        datos.append('origen', modo === 'camara' ? 'camara' : 'archivo');

        try {
            setFase('preparando');

            if (modo === 'camara') {
                for (const p of paginas) {
                    datos.append(
                        'fotos[]',
                        await prepararImagen(p.archivo, p.giro),
                    );
                }
            } else if (archivo) {
                datos.append(
                    'archivo',
                    archivo.type.startsWith('image/')
                        ? await prepararImagen(archivo)
                        : archivo,
                );
            }

            setFase('subiendo');
            cancelar.current = new AbortController();
            const respuesta = await subirConProgreso<{
                message: string;
                documento: DocumentoExpediente;
            }>(
                url,
                datos,
                (f) => {
                    setProgreso(f);

                    if (f >= 1) {
                        setFase('procesando');
                    }
                },
                cancelar.current.signal,
            );

            alGuardar(respuesta.documento, respuesta.message);
            alCambiar(false);
        } catch (e) {
            const error =
                e instanceof ErrorHttp
                    ? e
                    : new ErrorHttp('No se pudo subir el documento.', 0);
            setErrores({
                tipo: error.campo('tipo_documento_id') ?? '',
                nombre: error.campo('nombre') ?? '',
                vence_en: error.campo('vence_en') ?? '',
                archivo:
                    error.campo('archivo') ??
                    error.campo('fotos') ??
                    error.campo('fotos.0') ??
                    '',
            });

            if (error.message !== 'Subida cancelada.') {
                toast.error(error.message);
            }

            setFase('editando');
            setProgreso(0);
        }
    };

    const opciones = [
        ...requisitos.map((r) => ({
            valor: String(r.id),
            etiqueta: r.nombre,
            detalle:
                r.estado === 'falta'
                    ? r.obligatorio
                        ? 'Obligatorio · falta'
                        : 'Opcional'
                    : undefined,
        })),
        {
            valor: OTRO,
            etiqueta: 'Otro documento',
            detalle: 'Escribe el nombre',
        },
    ];

    const textoFase =
        fase === 'preparando'
            ? 'Optimizando fotos…'
            : fase === 'procesando'
              ? paginas.length > 1 && modo === 'camara'
                  ? 'Combinando páginas en PDF…'
                  : 'Guardando…'
              : `Subiendo ${Math.round(progreso * 100)} %`;

    return (
        <PanelLateral
            abierto={abierto}
            alCambiar={(v) => {
                if (!v && ocupado) {
                    cancelar.current?.abort();
                }

                alCambiar(v);
            }}
            titulo={
                reemplaza
                    ? `Reemplazar «${reemplaza.nombre}»`
                    : requisitoInicial
                      ? requisitoInicial.nombre
                      : 'Agregar documento'
            }
            subtitulo={
                reemplaza
                    ? 'El archivo actual queda en el historial.'
                    : (requisitoInicial?.descripcion ??
                      'Toma fotos del documento o sube un archivo.')
            }
            pie={
                <>
                    <Button
                        variant="ghost"
                        onClick={() => alCambiar(false)}
                        disabled={ocupado && fase !== 'subiendo'}
                    >
                        {ocupado ? 'Cancelar subida' : 'Cancelar'}
                    </Button>
                    <Button
                        onClick={guardar}
                        disabled={ocupado}
                        className="min-w-40"
                    >
                        {ocupado && (
                            <LoaderCircle
                                className="animate-spin"
                                aria-hidden="true"
                            />
                        )}
                        {ocupado
                            ? textoFase
                            : reemplaza
                              ? 'Reemplazar documento'
                              : 'Guardar documento'}
                    </Button>
                </>
            }
        >
            <div className="grid gap-5">
                {!fijo && (
                    <Campo
                        etiqueta="Documento"
                        requerido
                        error={errores.tipo || undefined}
                    >
                        {(p) => (
                            <Selector
                                id={p.id}
                                aria-describedby={p['aria-describedby']}
                                invalido={p['aria-invalid']}
                                opciones={opciones}
                                valor={tipo || null}
                                alCambiar={(v) => setTipo(v ? String(v) : '')}
                                marcador="¿Qué documento es?"
                            />
                        )}
                    </Campo>
                )}

                {tipo === OTRO && (
                    <Campo
                        etiqueta="Nombre del documento"
                        requerido
                        error={errores.nombre || undefined}
                    >
                        {(p) => (
                            <input
                                {...p}
                                value={nombre}
                                onChange={(e) => setNombre(e.target.value)}
                                maxLength={150}
                                placeholder="Ej. Constancia de inscripción"
                                className={claseControl}
                            />
                        )}
                    </Campo>
                )}

                <div
                    role="radiogroup"
                    aria-label="Forma de captura"
                    className="grid grid-cols-2 gap-1 rounded-lg bg-muted/70 p-1"
                >
                    {(
                        [
                            ['camara', 'Tomar fotos', Camera],
                            ['archivo', 'Subir archivo', FileUp],
                        ] as const
                    ).map(([valor, etiqueta, Icono]) => (
                        <button
                            key={valor}
                            type="button"
                            role="radio"
                            aria-checked={modo === valor}
                            disabled={ocupado}
                            onClick={() => setModo(valor)}
                            className={cn(
                                'flex h-10 items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors',
                                modo === valor
                                    ? 'bg-surface text-foreground shadow-sm'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            <Icono className="size-4" aria-hidden="true" />
                            {etiqueta}
                        </button>
                    ))}
                </div>

                {modo === 'camara' ? (
                    <div className="grid gap-3">
                        <input
                            ref={camara}
                            type="file"
                            accept="image/*"
                            capture="environment"
                            className="sr-only"
                            tabIndex={-1}
                            onChange={(e) => {
                                agregarFotos(e.target.files);
                                e.target.value = '';
                            }}
                        />
                        <input
                            ref={galeria}
                            type="file"
                            accept="image/*,.heic,.heif"
                            multiple
                            className="sr-only"
                            tabIndex={-1}
                            onChange={(e) => {
                                agregarFotos(e.target.files);
                                e.target.value = '';
                            }}
                        />

                        <div
                            className={cn(
                                'grid gap-2',
                                paginas.length === 0
                                    ? 'grid-cols-1'
                                    : 'grid-cols-[1fr_auto]',
                            )}
                        >
                            <button
                                type="button"
                                disabled={
                                    ocupado || paginas.length >= limites.fotos
                                }
                                onClick={() => camara.current?.click()}
                                className={cn(
                                    'group flex items-center justify-center gap-3 rounded-xl border border-dashed border-border-strong bg-surface text-foreground transition-colors hover:border-primary hover:bg-accent disabled:opacity-50',
                                    paginas.length === 0
                                        ? 'h-40 flex-col'
                                        : 'h-12',
                                )}
                            >
                                <span
                                    className={cn(
                                        'grid place-items-center rounded-full bg-primary text-primary-foreground ring-4 ring-brass/40 transition-transform group-active:scale-95',
                                        paginas.length === 0
                                            ? 'size-14'
                                            : 'size-8',
                                    )}
                                >
                                    <Camera
                                        className={
                                            paginas.length === 0
                                                ? 'size-6'
                                                : 'size-4'
                                        }
                                        aria-hidden="true"
                                    />
                                </span>
                                <span className="text-sm font-medium">
                                    {paginas.length === 0
                                        ? 'Tomar la primera foto'
                                        : `Agregar página ${paginas.length + 1}`}
                                </span>
                            </button>
                            {paginas.length > 0 && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="h-12"
                                    disabled={ocupado}
                                    onClick={() => galeria.current?.click()}
                                >
                                    <Images aria-hidden="true" />
                                    <span className="sr-only sm:not-sr-only">
                                        Galería
                                    </span>
                                </Button>
                            )}
                        </div>

                        {paginas.length === 0 ? (
                            <p className="text-center text-xs text-muted-foreground">
                                Coloca el documento sobre una superficie lisa
                                con buena luz. Si tiene varias hojas, toma una
                                foto por página: se guardan juntas en un solo
                                PDF.{' '}
                                <button
                                    type="button"
                                    onClick={() => galeria.current?.click()}
                                    className="font-medium text-primary underline-offset-4 hover:underline"
                                >
                                    Elegir de la galería
                                </button>
                            </p>
                        ) : (
                            <ol
                                className="grid grid-cols-2 gap-3 sm:grid-cols-3"
                                aria-label="Páginas del documento"
                            >
                                <AnimatePresence initial={false}>
                                    {paginas.map((p, i) => (
                                        <motion.li
                                            key={p.id}
                                            layout
                                            initial={{
                                                opacity: 0,
                                                scale: 0.96,
                                            }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            exit={{ opacity: 0, scale: 0.96 }}
                                            transition={transicion.rapida}
                                            className="overflow-hidden rounded-lg border border-border bg-surface"
                                        >
                                            <div className="relative grid aspect-[3/4] place-items-center overflow-hidden bg-muted">
                                                <img
                                                    src={p.vista}
                                                    alt={`Página ${i + 1}`}
                                                    className="max-h-full max-w-full object-contain transition-transform duration-200"
                                                    style={{
                                                        transform: `rotate(${p.giro}deg)${p.giro % 180 ? ' scale(0.75)' : ''}`,
                                                    }}
                                                />
                                                <span className="cifras absolute top-1.5 left-1.5 rounded-full bg-tinta/75 px-2 py-0.5 text-2xs font-semibold text-white">
                                                    {i + 1}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between gap-0.5 px-1 py-1">
                                                <BotonIcono
                                                    etiqueta={`Mover página ${i + 1} antes`}
                                                    onClick={() => mover(i, -1)}
                                                    disabled={
                                                        ocupado || i === 0
                                                    }
                                                >
                                                    <ChevronLeft className="size-4" />
                                                </BotonIcono>
                                                <BotonIcono
                                                    etiqueta={`Girar página ${i + 1}`}
                                                    onClick={() => girar(p.id)}
                                                    disabled={ocupado}
                                                >
                                                    <RotateCw className="size-4" />
                                                </BotonIcono>
                                                <BotonIcono
                                                    etiqueta={`Quitar página ${i + 1}`}
                                                    onClick={() => quitar(p.id)}
                                                    disabled={ocupado}
                                                    peligro
                                                >
                                                    <Trash2 className="size-4" />
                                                </BotonIcono>
                                                <BotonIcono
                                                    etiqueta={`Mover página ${i + 1} después`}
                                                    onClick={() => mover(i, 1)}
                                                    disabled={
                                                        ocupado ||
                                                        i === paginas.length - 1
                                                    }
                                                >
                                                    <ChevronRight className="size-4" />
                                                </BotonIcono>
                                            </div>
                                        </motion.li>
                                    ))}
                                </AnimatePresence>
                            </ol>
                        )}
                        {paginas.length > 0 && (
                            <p className="text-xs text-muted-foreground">
                                {paginas.length === 1
                                    ? 'Se guardará como imagen.'
                                    : `Se guardarán ${paginas.length} páginas en un solo PDF, en este orden.`}{' '}
                                Peso original{' '}
                                {tamanoLegible(
                                    paginas.reduce(
                                        (s, p) => s + p.archivo.size,
                                        0,
                                    ),
                                )}
                                ; se optimiza antes de subir.
                            </p>
                        )}
                    </div>
                ) : (
                    <SubirArchivo
                        archivo={archivo}
                        alCambiar={(f) => {
                            setArchivo(f);
                            setErrores((e) => ({ ...e, archivo: '' }));
                        }}
                        aceptar=".pdf,.jpg,.jpeg,.png,.heic,.heif,.webp,application/pdf,image/*"
                        maximoMb={limites.mb}
                        descripcion="PDF, JPG, PNG o HEIC"
                        invalido={Boolean(errores.archivo)}
                    />
                )}
                {errores.archivo && (
                    <p className="-mt-3 text-xs font-medium text-danger">
                        {errores.archivo}
                    </p>
                )}

                {(requisito?.requiere_vigencia || tipo === OTRO) && (
                    <Campo
                        etiqueta="Vence el"
                        requerido={requisito?.requiere_vigencia}
                        ayuda={
                            requisito?.requiere_vigencia
                                ? 'Te avisaremos cuando esté por vencer.'
                                : 'Opcional.'
                        }
                        error={errores.vence_en || undefined}
                    >
                        {(p) => (
                            <SelectorFecha
                                id={p.id}
                                aria-describedby={p['aria-describedby']}
                                invalido={p['aria-invalid']}
                                valor={vence}
                                alCambiar={setVence}
                            />
                        )}
                    </Campo>
                )}

                {fase !== 'editando' && (
                    <div className="grid gap-1.5" aria-live="polite">
                        <div
                            className="h-1.5 overflow-hidden rounded-full bg-muted"
                            role="progressbar"
                            aria-valuenow={Math.round(progreso * 100)}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label="Avance de la subida"
                        >
                            <motion.div
                                className={cn(
                                    'h-full rounded-full bg-primary',
                                    fase === 'procesando' && 'animate-pulse',
                                )}
                                animate={{
                                    width: `${fase === 'preparando' ? 6 : Math.max(6, progreso * 100)}%`,
                                }}
                                transition={transicion.rapida}
                            />
                        </div>
                        <p className="text-xs text-muted-foreground">
                            {textoFase}
                        </p>
                    </div>
                )}
            </div>
        </PanelLateral>
    );
}

function BotonIcono({
    etiqueta,
    onClick,
    disabled,
    peligro,
    children,
}: {
    etiqueta: string;
    onClick: () => void;
    disabled?: boolean;
    peligro?: boolean;
    children: React.ReactNode;
}) {
    return (
        <button
            type="button"
            aria-label={etiqueta}
            title={etiqueta}
            onClick={onClick}
            disabled={disabled}
            className={cn(
                'grid size-10 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-35 sm:size-8',
                peligro && 'hover:bg-danger-soft hover:text-danger',
            )}
        >
            {children}
        </button>
    );
}
