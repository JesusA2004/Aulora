import type { ReactNode } from 'react';
import type {
    CampoEsquema,
    EnlaceBloque,
    ImagenBloque,
    PropsBloque,
} from '@/components/comercial/bloques/tipos';
import {
    motion,
    useReducedMotion,
    useScroll,
    useSpring,
    useTransform,
} from 'motion/react';
import { Fragment, useRef } from 'react';
import { DemoProducto } from '@/components/comercial/demo/demo-producto';
import {
    Accion,
    Imagen,
    ListaPuntos,
    Parrafos,
    Seccion,
    TituloSeccion,
    campoFondo,
    esOscuro,
    textos,
} from '@/components/comercial/primitivas';
import type { Fondo } from '@/components/comercial/primitivas';
import { cn } from '@/lib/utils';

const campoId: CampoEsquema = {
    tipo: 'texto',
    clave: 'ancla',
    etiqueta: 'Ancla (id para enlazar con #)',
    maximo: 40,
};

/** Arco del símbolo en grande, como trazo de fondo. */
function ArcoFondo({
    className,
    oscuro,
}: {
    className?: string;
    oscuro?: boolean;
}) {
    return (
        <svg
            viewBox="5.8 6.8 20.4 18.3"
            fill="none"
            aria-hidden="true"
            className={className}
        >
            <path
                d="M6 25V17C6 11.477 10.477 7 16 7C21.523 7 26 11.477 26 17V25"
                stroke={oscuro ? '#3a3e43' : '#dadad6'}
                strokeWidth="0.18"
            />
            <path
                d="M11.5 25V18C11.5 15.515 13.515 13.5 16 13.5C18.485 13.5 20.5 15.515 20.5 18V25"
                stroke={oscuro ? '#2e3236' : '#e9e9e6'}
                strokeWidth="0.18"
            />
        </svg>
    );
}

/* ------------------------------------------------------------------- Hero */

export type ContenidoHero = {
    ancla: string;
    titulo: string;
    subtitulo: string;
    accionPrimaria: EnlaceBloque;
    accionSecundaria: EnlaceBloque;
    nota: string;
    visual: 'demo' | 'imagen';
    imagen: ImagenBloque;
    fondo: Fondo;
};

export const heroPorDefecto: ContenidoHero = {
    ancla: 'inicio',
    titulo: 'Tu colegio completo, en orden y a la mano.',
    subtitulo:
        'Aulora reúne alumnos, expedientes con firma de tutores, colegiaturas y reportes en un solo sistema. Para un plantel o para todos los de tu institución.',
    accionPrimaria: { texto: 'Solicitar demostración', href: '#demo' },
    accionSecundaria: { texto: 'Ver cómo funciona', href: '#producto' },
    nota: 'Pruébalo aquí mismo: abre el expediente de un alumno o registra un pago.',
    visual: 'demo',
    imagen: null,
    fondo: 'papel',
};

export const heroEsquema: CampoEsquema[] = [
    { tipo: 'texto', clave: 'titulo', etiqueta: 'Título', maximo: 90 },
    {
        tipo: 'textoLargo',
        clave: 'subtitulo',
        etiqueta: 'Subtítulo',
        maximo: 260,
    },
    { tipo: 'enlace', clave: 'accionPrimaria', etiqueta: 'Botón principal' },
    { tipo: 'enlace', clave: 'accionSecundaria', etiqueta: 'Botón secundario' },
    {
        tipo: 'texto',
        clave: 'nota',
        etiqueta: 'Nota bajo los botones',
        maximo: 120,
    },
    {
        tipo: 'seleccion',
        clave: 'visual',
        etiqueta: 'Elemento visual',
        opciones: [
            { valor: 'demo', etiqueta: 'Demostración interactiva' },
            { valor: 'imagen', etiqueta: 'Imagen' },
        ],
    },
    {
        tipo: 'imagen',
        clave: 'imagen',
        etiqueta: 'Imagen (si el visual es imagen)',
    },
    campoFondo,
    campoId,
];

/** Título que entra palabra por palabra, cada una saliendo de su propia línea. */
function TituloPorPalabras({
    texto,
    className,
    animar,
}: {
    texto: string;
    className?: string;
    animar: boolean;
}) {
    const palabras = texto.split(/\s+/).filter(Boolean);

    return (
        <h1 className={className}>
            <span className="sr-only">{texto}</span>
            <span aria-hidden="true">
                {palabras.map((p, i) => (
                    <Fragment key={`${p}${i}`}>
                        <span className="-mb-[0.12em] inline-block overflow-hidden pb-[0.12em] align-top">
                            <motion.span
                                className="inline-block"
                                initial={animar ? { y: '105%' } : false}
                                animate={{ y: 0 }}
                                transition={{
                                    duration: 0.8,
                                    delay: 0.06 + i * 0.055,
                                    ease: [0.22, 1, 0.36, 1],
                                }}
                            >
                                {p}
                            </motion.span>
                        </span>{' '}
                    </Fragment>
                ))}
            </span>
        </h1>
    );
}

/** Bandeja de la demostración: se inclina y se asienta al entrar en pantalla. */
function BandejaDemo({
    children,
    className,
    animar,
}: {
    children: ReactNode;
    className?: string;
    animar: boolean;
}) {
    const ref = useRef<HTMLDivElement>(null);
    const { scrollYProgress } = useScroll({
        target: ref,
        offset: ['start end', 'start 0.3'],
    });
    const progreso = useSpring(scrollYProgress, {
        stiffness: 120,
        damping: 26,
        mass: 0.4,
    });
    const rotateX = useTransform(progreso, [0, 1], [14, 0]);
    const scale = useTransform(progreso, [0, 1], [0.94, 1]);

    return (
        <div className="[perspective:1600px]">
            <motion.div
                ref={ref}
                initial={animar ? { opacity: 0, y: 40 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                    duration: 0.9,
                    delay: 0.35,
                    ease: [0.22, 1, 0.36, 1],
                }}
                style={
                    animar
                        ? { rotateX, scale, transformOrigin: '50% 0%' }
                        : undefined
                }
                className={className}
            >
                {children}
            </motion.div>
        </div>
    );
}

export function BloqueHero({
    contenido,
    animacion,
    enEditor,
}: PropsBloque<ContenidoHero>) {
    const oscuro = esOscuro(contenido.fondo);
    const reducido = useReducedMotion();
    const animar = animacion !== 'ninguna' && !reducido && !enEditor;

    return (
        <Seccion
            id={contenido.ancla}
            fondo={contenido.fondo}
            animacion={animacion}
            enEditor={enEditor}
            contenedor={false}
        >
            <div className="mx-auto max-w-[1200px] px-5 pt-12 sm:px-8 sm:pt-20 lg:pt-24">
                <div className="grid gap-8 lg:grid-cols-12 lg:items-end lg:gap-12">
                    <TituloPorPalabras
                        texto={contenido.titulo}
                        animar={animar}
                        className="font-display text-[2.7rem] leading-[0.98] font-bold tracking-[-0.045em] text-balance sm:text-[4rem] lg:col-span-7 lg:text-[4.9rem]"
                    />
                    <div className="lg:col-span-5 lg:pb-2">
                        <p
                            data-animar
                            className={cn(
                                'max-w-[46ch] text-[17px] leading-relaxed',
                                oscuro ? 'text-[#c9ccd1]' : 'text-tinta/70',
                            )}
                        >
                            {contenido.subtitulo}
                        </p>
                        <div
                            data-animar
                            className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap"
                        >
                            <Accion
                                enlace={contenido.accionPrimaria}
                                variante={oscuro ? 'laton' : 'primaria'}
                                tamano="grande"
                                enEditor={enEditor}
                            />
                            <Accion
                                enlace={contenido.accionSecundaria}
                                variante={oscuro ? 'clara' : 'secundaria'}
                                tamano="grande"
                                enEditor={enEditor}
                            />
                        </div>
                    </div>
                </div>

                <BandejaDemo
                    animar={animar}
                    className={cn(
                        'relative mt-12 rounded-[28px] p-2.5 sm:mt-16 sm:p-5 lg:p-8',
                        oscuro ? 'bg-white/6' : 'bg-salvia-200',
                    )}
                >
                    {contenido.nota && (
                        <p
                            className={cn(
                                'mb-3 flex items-center gap-2 px-2 text-[13px] font-medium sm:mb-5 sm:px-1',
                                oscuro ? 'text-[#c9ccd1]' : 'text-tinta/60',
                            )}
                        >
                            <span
                                aria-hidden="true"
                                className="relative flex size-2"
                            >
                                <span className="absolute inset-0 animate-ping rounded-full bg-laton-400 opacity-60 motion-reduce:hidden" />
                                <span className="relative size-2 rounded-full bg-laton-400" />
                            </span>
                            {contenido.nota}
                        </p>
                    )}
                    <div className="relative z-10 mx-auto max-w-[980px]">
                        {contenido.visual === 'imagen' &&
                        contenido.imagen?.url ? (
                            <Imagen
                                imagen={contenido.imagen}
                                className="aspect-[16/9]"
                            />
                        ) : (
                            <DemoProducto />
                        )}
                    </div>
                </BandejaDemo>
            </div>
            <div aria-hidden="true" className="h-16 sm:h-24" />
        </Seccion>
    );
}

/* ---------------------------------------------------------- Texto + imagen */

export type ContenidoTextoImagen = {
    ancla: string;
    titulo: string;
    texto: string;
    puntos: { texto: string }[];
    imagen: ImagenBloque;
    posicionImagen: 'derecha' | 'izquierda';
    accion: EnlaceBloque;
    fondo: Fondo;
};

export const textoImagenPorDefecto: ContenidoTextoImagen = {
    ancla: '',
    titulo: 'Un título claro sobre lo que resuelve esta sección',
    texto: 'Describe en dos o tres frases qué gana la escuela con esto. Habla de tareas concretas: inscribir, cobrar, consultar, firmar.',
    puntos: [
        { texto: 'Un beneficio concreto' },
        { texto: 'Otro beneficio concreto' },
    ],
    imagen: null,
    posicionImagen: 'derecha',
    accion: { texto: '', href: '#demo' },
    fondo: 'papel',
};

export const textoImagenEsquema: CampoEsquema[] = [
    { tipo: 'texto', clave: 'titulo', etiqueta: 'Título', maximo: 100 },
    {
        tipo: 'textoLargo',
        clave: 'texto',
        etiqueta: 'Texto',
        ayuda: 'Separa párrafos con una línea en blanco.',
        maximo: 900,
    },
    {
        tipo: 'lista',
        clave: 'puntos',
        etiqueta: 'Puntos',
        elemento: [
            { tipo: 'texto', clave: 'texto', etiqueta: 'Punto', maximo: 140 },
        ],
        maximo: 8,
    },
    { tipo: 'imagen', clave: 'imagen', etiqueta: 'Imagen' },
    {
        tipo: 'seleccion',
        clave: 'posicionImagen',
        etiqueta: 'Posición de la imagen',
        opciones: [
            { valor: 'derecha', etiqueta: 'Derecha' },
            { valor: 'izquierda', etiqueta: 'Izquierda' },
        ],
    },
    { tipo: 'enlace', clave: 'accion', etiqueta: 'Botón (opcional)' },
    campoFondo,
    campoId,
];

export function BloqueTextoImagen({
    contenido,
    animacion,
    enEditor,
}: PropsBloque<ContenidoTextoImagen>) {
    const oscuro = esOscuro(contenido.fondo);

    return (
        <Seccion
            id={contenido.ancla}
            fondo={contenido.fondo}
            animacion={animacion}
            enEditor={enEditor}
            className="py-20 sm:py-28"
        >
            <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
                <div
                    className={cn(
                        contenido.posicionImagen === 'izquierda' &&
                            'lg:order-2',
                    )}
                >
                    <TituloSeccion>{contenido.titulo}</TituloSeccion>
                    <Parrafos
                        texto={contenido.texto}
                        className={cn(
                            'mt-5 max-w-[60ch] text-[17px] leading-relaxed',
                            oscuro ? 'text-[#c9ccd1]' : 'text-tinta/75',
                        )}
                    />
                    <ListaPuntos
                        puntos={textos(contenido.puntos)}
                        oscuro={oscuro}
                        className="mt-6"
                    />
                    {contenido.accion?.texto && (
                        <div className="mt-8">
                            <Accion
                                enlace={contenido.accion}
                                variante={oscuro ? 'laton' : 'primaria'}
                                enEditor={enEditor}
                            />
                        </div>
                    )}
                </div>
                {contenido.imagen?.url ? (
                    <div data-parallax="0.06">
                        <Imagen
                            imagen={contenido.imagen}
                            zoom
                            className="aspect-[4/3]"
                        />
                    </div>
                ) : (
                    <div
                        aria-hidden="true"
                        className={cn(
                            'grid aspect-[4/3] place-items-center rounded-xl',
                            oscuro ? 'bg-bosque-700' : 'bg-salvia-200',
                        )}
                    >
                        <ArcoFondo oscuro={oscuro} className="w-1/2" />
                    </div>
                )}
            </div>
        </Seccion>
    );
}

/* ---------------------------------------------------------------- Galería */

export type ContenidoGaleria = {
    ancla: string;
    titulo: string;
    texto: string;
    imagenes: { imagen: ImagenBloque; pie: string }[];
    fondo: Fondo;
};

export const galeriaPorDefecto: ContenidoGaleria = {
    ancla: '',
    titulo: 'Galería',
    texto: '',
    imagenes: [],
    fondo: 'papel',
};

export const galeriaEsquema: CampoEsquema[] = [
    { tipo: 'texto', clave: 'titulo', etiqueta: 'Título', maximo: 100 },
    { tipo: 'textoLargo', clave: 'texto', etiqueta: 'Texto', maximo: 400 },
    {
        tipo: 'lista',
        clave: 'imagenes',
        etiqueta: 'Imágenes',
        maximo: 12,
        elemento: [
            { tipo: 'imagen', clave: 'imagen', etiqueta: 'Imagen' },
            {
                tipo: 'texto',
                clave: 'pie',
                etiqueta: 'Pie de foto',
                maximo: 120,
            },
        ],
    },
    campoFondo,
    campoId,
];

export function BloqueGaleria({
    contenido,
    animacion,
    enEditor,
}: PropsBloque<ContenidoGaleria>) {
    const oscuro = esOscuro(contenido.fondo);
    const imagenes = (contenido.imagenes ?? []).filter((i) => i.imagen?.url);

    return (
        <Seccion
            id={contenido.ancla}
            fondo={contenido.fondo}
            animacion={animacion}
            enEditor={enEditor}
            className="py-20 sm:py-28"
        >
            <div className="max-w-2xl">
                <TituloSeccion>{contenido.titulo}</TituloSeccion>
                <Parrafos
                    texto={contenido.texto}
                    className={cn(
                        'mt-4 text-[17px]',
                        oscuro ? 'text-[#c9ccd1]' : 'text-tinta/70',
                    )}
                />
            </div>
            {imagenes.length === 0 ? (
                enEditor && (
                    <p className="mt-10 rounded-xl border border-dashed border-current/25 p-10 text-center text-sm opacity-70">
                        Agrega imágenes a la galería.
                    </p>
                )
            ) : (
                <ul className="mt-12 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
                    {imagenes.map((item, i) => (
                        <li
                            key={`${item.imagen?.url}${i}`}
                            data-animar
                            className={cn(
                                i % 5 === 0 &&
                                    'col-span-2 lg:col-span-1 lg:row-span-2',
                            )}
                        >
                            <figure className="h-full">
                                <Imagen
                                    imagen={item.imagen}
                                    className={cn(
                                        'h-full',
                                        i % 5 === 0
                                            ? 'aspect-[4/3] lg:aspect-auto'
                                            : 'aspect-square',
                                    )}
                                />
                                {item.pie && (
                                    <figcaption
                                        className={cn(
                                            'mt-2 text-sm',
                                            oscuro
                                                ? 'text-[#c9ccd1]/80'
                                                : 'text-tinta/60',
                                        )}
                                    >
                                        {item.pie}
                                    </figcaption>
                                )}
                            </figure>
                        </li>
                    ))}
                </ul>
            )}
        </Seccion>
    );
}

/* ----------------------------------------------------------------- Cifras */

export type ContenidoCifras = {
    ancla: string;
    titulo: string;
    texto: string;
    hechos: { cifra: string; etiqueta: string; contexto: string }[];
    fondo: Fondo;
};

/** Por defecto solo hechos verificables del producto: nada de métricas comerciales inventadas. */
export const cifrasPorDefecto: ContenidoCifras = {
    ancla: '',
    titulo: 'Lo que cambia en el día a día',
    texto: '',
    hechos: [
        {
            cifra: '1',
            etiqueta: 'sistema para todos tus planteles',
            contexto: 'Cada plantel con sus grupos, ciclos y caja.',
        },
        {
            cifra: '0',
            etiqueta: 'programas que instalar',
            contexto: 'Funciona en el navegador y se instala como app.',
        },
        {
            cifra: '2',
            etiqueta: 'formatos de exportación',
            contexto: 'Cada reporte sale en PDF y en Excel.',
        },
    ],
    fondo: 'salvia',
};

export const cifrasEsquema: CampoEsquema[] = [
    { tipo: 'texto', clave: 'titulo', etiqueta: 'Título', maximo: 100 },
    { tipo: 'textoLargo', clave: 'texto', etiqueta: 'Texto', maximo: 400 },
    {
        tipo: 'lista',
        clave: 'hechos',
        etiqueta: 'Cifras o hechos',
        maximo: 4,
        elemento: [
            {
                tipo: 'texto',
                clave: 'cifra',
                etiqueta: 'Cifra',
                ayuda: 'Solo datos que puedas comprobar. Si es número, se anima con «Cifras que cuentan».',
                maximo: 12,
            },
            {
                tipo: 'texto',
                clave: 'etiqueta',
                etiqueta: 'Qué mide',
                maximo: 60,
            },
            {
                tipo: 'texto',
                clave: 'contexto',
                etiqueta: 'Contexto',
                maximo: 120,
            },
        ],
    },
    campoFondo,
    campoId,
];

export function BloqueCifras({
    contenido,
    animacion,
    enEditor,
}: PropsBloque<ContenidoCifras>) {
    const oscuro = esOscuro(contenido.fondo);

    return (
        <Seccion
            id={contenido.ancla}
            fondo={contenido.fondo}
            animacion={animacion}
            enEditor={enEditor}
            className="py-20 sm:py-24"
        >
            {contenido.titulo && (
                <TituloSeccion className="max-w-2xl">
                    {contenido.titulo}
                </TituloSeccion>
            )}
            <Parrafos
                texto={contenido.texto}
                className={cn(
                    'mt-4 max-w-2xl text-[17px]',
                    oscuro ? 'text-[#c9ccd1]' : 'text-tinta/70',
                )}
            />
            <dl
                className={cn(
                    'mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(200px,1fr))]',
                )}
            >
                {(contenido.hechos ?? []).map((h, i) => {
                    const numero = /^\d+$/.test(h.cifra.trim())
                        ? h.cifra.trim()
                        : null;

                    return (
                        <div
                            key={i}
                            data-animar
                            className={cn(
                                'border-t-2 pt-5',
                                oscuro
                                    ? 'border-laton-400'
                                    : 'border-bosque-800',
                            )}
                        >
                            <dt className="sr-only">{h.etiqueta}</dt>
                            <dd>
                                <span
                                    className="block font-display text-[3.2rem] leading-none font-extrabold tracking-[-0.04em] tabular-nums"
                                    data-contador={numero ?? undefined}
                                >
                                    {h.cifra}
                                </span>
                                <span
                                    className="mt-3 block font-display text-lg font-bold"
                                    aria-hidden="true"
                                >
                                    {h.etiqueta}
                                </span>
                                {h.contexto && (
                                    <span
                                        className={cn(
                                            'mt-1 block text-sm',
                                            oscuro
                                                ? 'text-[#c9ccd1]/80'
                                                : 'text-tinta/65',
                                        )}
                                    >
                                        {h.contexto}
                                    </span>
                                )}
                            </dd>
                        </div>
                    );
                })}
            </dl>
        </Seccion>
    );
}

/* ------------------------------------------------------ Llamada a la acción */

export type ContenidoLlamada = {
    ancla: string;
    titulo: string;
    texto: string;
    accionPrimaria: EnlaceBloque;
    accionSecundaria: EnlaceBloque;
    fondo: Fondo;
};

export const llamadaPorDefecto: ContenidoLlamada = {
    ancla: '',
    titulo: 'Ve Aulora con los datos de tu colegio.',
    texto: 'En una llamada de 40 minutos te mostramos el sistema con tus niveles, tus conceptos de cobro y tus formatos.',
    accionPrimaria: { texto: 'Solicitar demostración', href: '#demo' },
    accionSecundaria: { texto: 'Iniciar sesión', href: '/login' },
    fondo: 'bosque',
};

export const llamadaEsquema: CampoEsquema[] = [
    { tipo: 'texto', clave: 'titulo', etiqueta: 'Título', maximo: 100 },
    { tipo: 'textoLargo', clave: 'texto', etiqueta: 'Texto', maximo: 300 },
    { tipo: 'enlace', clave: 'accionPrimaria', etiqueta: 'Botón principal' },
    { tipo: 'enlace', clave: 'accionSecundaria', etiqueta: 'Botón secundario' },
    campoFondo,
    campoId,
];

export function BloqueLlamada({
    contenido,
    animacion,
    enEditor,
}: PropsBloque<ContenidoLlamada>) {
    const oscuro = esOscuro(contenido.fondo);

    return (
        <Seccion
            id={contenido.ancla}
            fondo={contenido.fondo}
            animacion={animacion}
            enEditor={enEditor}
            className="py-20 sm:py-24"
        >
            <ArcoFondo
                oscuro={oscuro}
                className="pointer-events-none absolute -right-24 -bottom-24 w-[520px] opacity-80"
            />
            <div className="relative grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-end">
                <div>
                    <TituloSeccion className="max-w-2xl">
                        {contenido.titulo}
                    </TituloSeccion>
                    <Parrafos
                        texto={contenido.texto}
                        className={cn(
                            'mt-4 max-w-xl text-[17px]',
                            oscuro ? 'text-[#c9ccd1]' : 'text-tinta/70',
                        )}
                    />
                </div>
                <div
                    data-animar
                    className="flex flex-col gap-3 sm:flex-row lg:justify-end"
                >
                    <Accion
                        enlace={contenido.accionPrimaria}
                        variante={oscuro ? 'laton' : 'primaria'}
                        tamano="grande"
                        enEditor={enEditor}
                    />
                    <Accion
                        enlace={contenido.accionSecundaria}
                        variante={oscuro ? 'clara' : 'secundaria'}
                        tamano="grande"
                        enEditor={enEditor}
                    />
                </div>
            </div>
        </Seccion>
    );
}

/* ------------------------------------------------------------------ Video */

export type ContenidoVideo = {
    ancla: string;
    titulo: string;
    texto: string;
    url: string;
    descripcionAccesible: string;
    fondo: Fondo;
};

export const videoPorDefecto: ContenidoVideo = {
    ancla: '',
    titulo: 'Aulora en video',
    texto: '',
    url: '',
    descripcionAccesible: 'Video de presentación de Aulora',
    fondo: 'papel',
};

export const videoEsquema: CampoEsquema[] = [
    { tipo: 'texto', clave: 'titulo', etiqueta: 'Título', maximo: 100 },
    { tipo: 'textoLargo', clave: 'texto', etiqueta: 'Texto', maximo: 400 },
    {
        tipo: 'texto',
        clave: 'url',
        etiqueta: 'Dirección del video',
        ayuda: 'YouTube, Vimeo o un archivo .mp4 de la biblioteca de medios.',
    },
    {
        tipo: 'texto',
        clave: 'descripcionAccesible',
        etiqueta: 'Descripción del video (accesibilidad)',
        maximo: 160,
    },
    campoFondo,
    campoId,
];

/** Convierte enlaces de YouTube/Vimeo en su dirección de inserción. Solo se permiten esos proveedores o archivos propios. */
export function urlInsercion(
    url: string,
): { tipo: 'iframe' | 'archivo'; src: string } | null {
    const limpio = url.trim();

    if (!limpio) {
        return null;
    }

    const yt = limpio.match(
        /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/,
    );

    if (yt) {
        return {
            tipo: 'iframe',
            src: `https://www.youtube-nocookie.com/embed/${yt[1]}?rel=0`,
        };
    }

    const vimeo = limpio.match(/vimeo\.com\/(?:video\/)?(\d+)/);

    if (vimeo) {
        return {
            tipo: 'iframe',
            src: `https://player.vimeo.com/video/${vimeo[1]}?dnt=1`,
        };
    }

    if (/^(\/|https:\/\/)[^\s]+\.(mp4|webm)(\?.*)?$/i.test(limpio)) {
        return { tipo: 'archivo', src: limpio };
    }

    return null;
}

export function BloqueVideo({
    contenido,
    animacion,
    enEditor,
}: PropsBloque<ContenidoVideo>) {
    const oscuro = esOscuro(contenido.fondo);
    const video = urlInsercion(contenido.url ?? '');

    return (
        <Seccion
            id={contenido.ancla}
            fondo={contenido.fondo}
            animacion={animacion}
            enEditor={enEditor}
            className="py-20 sm:py-28"
        >
            <div className="max-w-2xl">
                <TituloSeccion>{contenido.titulo}</TituloSeccion>
                <Parrafos
                    texto={contenido.texto}
                    className={cn(
                        'mt-4 text-[17px]',
                        oscuro ? 'text-[#c9ccd1]' : 'text-tinta/70',
                    )}
                />
            </div>
            <div
                data-animar
                className="mt-10 aspect-video overflow-hidden rounded-xl bg-tinta"
            >
                {video?.tipo === 'iframe' && (
                    <iframe
                        src={video.src}
                        title={
                            contenido.descripcionAccesible || contenido.titulo
                        }
                        loading="lazy"
                        allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                        allowFullScreen
                        className={cn(
                            'size-full',
                            enEditor && 'pointer-events-none',
                        )}
                    />
                )}
                {video?.tipo === 'archivo' && (
                    <video
                        src={video.src}
                        controls
                        preload="metadata"
                        className="size-full"
                        aria-label={
                            contenido.descripcionAccesible || contenido.titulo
                        }
                    />
                )}
                {!video && (
                    <p className="grid size-full place-items-center p-6 text-center text-sm text-papel/70">
                        {enEditor
                            ? 'Pega una dirección de YouTube, Vimeo o un archivo .mp4.'
                            : ''}
                    </p>
                )}
            </div>
        </Seccion>
    );
}

export { ArcoFondo };
