import { router } from '@inertiajs/react';
import { ArrowDown, Check, LoaderCircle, PenLine } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { claseControl } from '@/components/sistema/campo';
import { cn } from '@/lib/utils';
import type { PadFirmaRef } from './pad-firma';
import { PadFirma } from './pad-firma';
import { TextoAviso } from './texto-aviso';

const PARENTESCOS = [
    'madre',
    'padre',
    'tutor legal',
    'abuela',
    'abuelo',
    'otro',
];

type Errores = Partial<
    Record<
        | 'firmante_nombre'
        | 'firmante_parentesco'
        | 'acepta_tratamiento'
        | 'firma'
        | 'tutor_id',
        string
    >
>;

/**
 * Lectura del aviso, manifestación de la voluntad y firma. Se usa en la
 * escuela (tableta o computadora) y en la página pública del tutor.
 */
export function FormularioFirma({
    accion,
    aviso,
    alumno,
    nombreInicial = '',
    parentescoInicial = '',
    tutores,
    acento = 'var(--color-primary)',
    alTerminar,
}: {
    accion: string;
    aviso: { titulo: string; version: string; contenido: string };
    alumno: string;
    nombreInicial?: string;
    parentescoInicial?: string;
    /** En presencial: tutores registrados para elegir quién firma. */
    tutores?: { id: number; nombre: string; parentesco: string | null }[];
    acento?: string;
    alTerminar?: () => void;
}) {
    const [nombre, setNombre] = useState(nombreInicial);
    const [parentesco, setParentesco] = useState(
        parentescoInicial.toLowerCase(),
    );
    const [tutorId, setTutorId] = useState<number | null>(null);
    const [acepta, setAcepta] = useState(false);
    const [imagen, setImagen] = useState(false);
    const [leido, setLeido] = useState(false);
    const [firmaVacia, setFirmaVacia] = useState(true);
    const [errores, setErrores] = useState<Errores>({});
    const [enviando, setEnviando] = useState(false);
    const pad = useRef<PadFirmaRef>(null);
    const final = useRef<HTMLDivElement>(null);
    const id = useId();

    // El aviso cuenta como leído cuando su final entra en pantalla.
    useEffect(() => {
        const nodo = final.current;

        if (!nodo) {
            return;
        }

        const observador = new IntersectionObserver(
            ([e]) => e.isIntersecting && setLeido(true),
            { threshold: 0.1 },
        );
        observador.observe(nodo);

        return () => observador.disconnect();
    }, []);

    const elegirTutor = (t: {
        id: number;
        nombre: string;
        parentesco: string | null;
    }) => {
        setTutorId(t.id);
        setNombre(t.nombre);
        setParentesco((t.parentesco ?? '').toLowerCase());
    };

    const enviar = (e: React.FormEvent) => {
        e.preventDefault();
        const locales: Errores = {};

        if (nombre.trim().length < 5) {
            locales.firmante_nombre = 'Escribe tu nombre completo.';
        }

        if (!acepta) {
            locales.acepta_tratamiento =
                'Para continuar, marca que aceptas el aviso de privacidad.';
        }

        const png = pad.current?.aPng();

        if (!png) {
            locales.firma = 'Firma en el recuadro.';
        }

        setErrores(locales);

        if (Object.keys(locales).length > 0) {
            document
                .getElementById(`${id}-${Object.keys(locales)[0]}`)
                ?.scrollIntoView({ behavior: 'smooth', block: 'center' });

            return;
        }

        router.post(
            accion,
            {
                tutor_id: tutorId,
                firmante_nombre: nombre.trim(),
                firmante_parentesco: parentesco || null,
                acepta_tratamiento: true,
                acepta_uso_imagen: imagen,
                firma: png,
            },
            {
                preserveScroll: true,
                onStart: () => setEnviando(true),
                onFinish: () => setEnviando(false),
                onError: (e) => setErrores(e as Errores),
                onSuccess: () => alTerminar?.(),
            },
        );
    };

    return (
        <form
            onSubmit={enviar}
            noValidate
            className="grid gap-8"
            style={{ '--acento-firma': acento } as React.CSSProperties}
        >
            <section aria-labelledby={`${id}-paso1`} className="grid gap-4">
                <Paso
                    numero={1}
                    id={`${id}-paso1`}
                    titulo="Lee el aviso de privacidad"
                    detalle={`Versión ${aviso.version}`}
                />
                <article className="rounded-xl border border-border bg-surface px-5 py-5 shadow-xs sm:px-7 sm:py-6">
                    <h2 className="mb-4 font-display text-lg leading-snug font-bold text-foreground">
                        {aviso.titulo}
                    </h2>
                    <TextoAviso contenido={aviso.contenido} />
                    <div ref={final} className="h-px" />
                </article>
                {!leido && (
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <ArrowDown className="size-3.5" aria-hidden="true" />
                        Desplázate hasta el final del aviso para continuar.
                    </p>
                )}
            </section>

            <section aria-labelledby={`${id}-paso2`} className="grid gap-4">
                <Paso
                    numero={2}
                    id={`${id}-paso2`}
                    titulo="Confirma tus datos"
                />

                {tutores && tutores.length > 0 && (
                    <div className="grid gap-1.5">
                        <p className="text-[13px] font-medium">¿Quién firma?</p>
                        <div className="flex flex-wrap gap-2">
                            {tutores.map((t) => (
                                <Chip
                                    key={t.id}
                                    activo={tutorId === t.id}
                                    onClick={() => elegirTutor(t)}
                                >
                                    {t.nombre}
                                    {t.parentesco && (
                                        <span className="text-muted-foreground">
                                            {' '}
                                            · {t.parentesco}
                                        </span>
                                    )}
                                </Chip>
                            ))}
                            <Chip
                                activo={tutorId === null && nombre !== ''}
                                onClick={() => {
                                    setTutorId(null);
                                    setNombre('');
                                    setParentesco('');
                                }}
                            >
                                Otra persona
                            </Chip>
                        </div>
                    </div>
                )}

                <div className="grid gap-1.5" id={`${id}-firmante_nombre`}>
                    <label
                        htmlFor={`${id}-nombre`}
                        className="text-[13px] font-medium"
                    >
                        Nombre completo de quien firma
                    </label>
                    <input
                        id={`${id}-nombre`}
                        value={nombre}
                        onChange={(e) => setNombre(e.target.value)}
                        autoComplete="name"
                        maxLength={150}
                        aria-invalid={
                            errores.firmante_nombre ? true : undefined
                        }
                        className={cn(
                            claseControl,
                            'h-11 text-base sm:h-10 sm:text-sm',
                        )}
                    />
                    {errores.firmante_nombre && (
                        <p className="text-xs font-medium text-danger">
                            {errores.firmante_nombre}
                        </p>
                    )}
                </div>

                <div className="grid gap-1.5">
                    <p className="text-[13px] font-medium">
                        Parentesco con {alumno}
                    </p>
                    <div
                        className="flex flex-wrap gap-2"
                        role="radiogroup"
                        aria-label="Parentesco"
                    >
                        {PARENTESCOS.map((p) => (
                            <Chip
                                key={p}
                                activo={parentesco === p}
                                onClick={() => setParentesco(p)}
                                rol="radio"
                            >
                                {p.charAt(0).toUpperCase() + p.slice(1)}
                            </Chip>
                        ))}
                    </div>
                </div>
            </section>

            <section aria-labelledby={`${id}-paso3`} className="grid gap-4">
                <Paso
                    numero={3}
                    id={`${id}-paso3`}
                    titulo="Otorga tu consentimiento"
                />
                <div id={`${id}-acepta_tratamiento`} className="grid gap-2">
                    <Casilla
                        marcada={acepta}
                        alCambiar={setAcepta}
                        deshabilitada={!leido}
                        texto={`He leído el aviso de privacidad y doy mi consentimiento para el tratamiento de los datos personales de ${alumno}, incluidos los datos sensibles de salud, para las finalidades descritas.`}
                        requerida
                    />
                    {errores.acepta_tratamiento && (
                        <p className="text-xs font-medium text-danger">
                            {errores.acepta_tratamiento}
                        </p>
                    )}
                    <Casilla
                        marcada={imagen}
                        alCambiar={setImagen}
                        deshabilitada={!leido}
                        texto={`Autorizo el uso de la imagen de ${alumno} en fotografías y videos de actividades escolares para medios institucionales. (Opcional)`}
                    />
                </div>
            </section>

            <section aria-labelledby={`${id}-paso4`} className="grid gap-4">
                <Paso numero={4} id={`${id}-paso4`} titulo="Firma" />
                <div id={`${id}-firma`}>
                    <PadFirma
                        ref={pad}
                        nombre={nombre}
                        alCambiar={setFirmaVacia}
                        invalido={Boolean(errores.firma)}
                        idDescripcion={`${id}-ayuda-firma`}
                    />
                    <p id={`${id}-ayuda-firma`} className="sr-only">
                        Dibuja tu firma con el dedo, un lápiz o el ratón. Si no
                        puedes dibujar, usa tu nombre escrito como firma.
                    </p>
                    {errores.firma && (
                        <p className="mt-1 text-xs font-medium text-danger">
                            {errores.firma}
                        </p>
                    )}
                </div>
            </section>

            <div className="sticky bottom-0 -mx-4 border-t border-border bg-background/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
                <button
                    type="submit"
                    disabled={enviando}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-lg text-base font-semibold text-white shadow-xs transition-[filter] hover:brightness-110 disabled:opacity-60 sm:w-auto sm:px-8"
                    style={{ backgroundColor: acento }}
                >
                    {enviando ? (
                        <LoaderCircle
                            className="size-5 animate-spin"
                            aria-hidden="true"
                        />
                    ) : (
                        <PenLine className="size-5" aria-hidden="true" />
                    )}
                    {enviando ? 'Guardando firma…' : 'Firmar consentimiento'}
                </button>
                {!enviando && (firmaVacia || !acepta) && (
                    <p className="mt-2 text-center text-xs text-muted-foreground sm:text-left">
                        {!acepta
                            ? 'Falta marcar la aceptación del aviso.'
                            : 'Falta tu firma.'}
                    </p>
                )}
            </div>
        </form>
    );
}

function Paso({
    numero,
    id,
    titulo,
    detalle,
}: {
    numero: number;
    id: string;
    titulo: string;
    detalle?: string;
}) {
    return (
        <div className="flex items-center gap-3">
            <span
                className="cifras grid size-7 shrink-0 place-items-center rounded-full border-2 font-display text-sm font-bold"
                style={{
                    borderColor: 'var(--acento-firma)',
                    color: 'var(--acento-firma)',
                }}
            >
                {numero}
            </span>
            <h2
                id={id}
                className="font-display text-[17px] font-bold text-foreground"
            >
                {titulo}
            </h2>
            {detalle && (
                <span className="text-xs text-muted-foreground">{detalle}</span>
            )}
        </div>
    );
}

function Chip({
    activo,
    onClick,
    rol,
    children,
}: {
    activo: boolean;
    onClick: () => void;
    rol?: 'radio';
    children: React.ReactNode;
}) {
    return (
        <button
            type="button"
            role={rol}
            aria-checked={rol ? activo : undefined}
            aria-pressed={rol ? undefined : activo}
            onClick={onClick}
            className={cn(
                'inline-flex min-h-10 items-center rounded-full border px-4 text-sm transition-colors',
                activo
                    ? 'border-primary bg-secondary font-medium text-secondary-foreground'
                    : 'border-border bg-surface text-foreground hover:border-border-strong',
            )}
        >
            {children}
        </button>
    );
}

function Casilla({
    marcada,
    alCambiar,
    texto,
    deshabilitada,
    requerida,
}: {
    marcada: boolean;
    alCambiar: (v: boolean) => void;
    texto: string;
    deshabilitada?: boolean;
    requerida?: boolean;
}) {
    return (
        <label
            className={cn(
                'flex cursor-pointer items-start gap-3 rounded-lg border bg-surface p-4 transition-colors',
                marcada
                    ? 'border-primary/60 bg-accent'
                    : 'border-border hover:border-border-strong',
                deshabilitada && 'cursor-not-allowed opacity-55',
            )}
        >
            <input
                type="checkbox"
                className="peer sr-only"
                checked={marcada}
                disabled={deshabilitada}
                aria-required={requerida}
                onChange={(e) => alCambiar(e.target.checked)}
            />
            <span
                aria-hidden="true"
                className={cn(
                    'mt-0.5 grid size-5 shrink-0 place-items-center rounded-[5px] border-2 transition-colors peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/30',
                    marcada
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border-strong bg-surface',
                )}
            >
                {marcada && <Check className="size-3.5" strokeWidth={3} />}
            </span>
            <span className="text-[15px] leading-snug text-foreground sm:text-sm">
                {texto}
            </span>
        </label>
    );
}
