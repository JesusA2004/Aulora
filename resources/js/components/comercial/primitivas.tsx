import { Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import { useRef } from 'react';
import type { ComponentProps, PointerEvent, ReactNode } from 'react';
import { useAnimacionBloque } from '@/components/comercial/animaciones';
import type {
    CampoEsquema,
    EnlaceBloque,
    ImagenBloque,
    PresetAnimacion,
} from '@/components/comercial/bloques/tipos';
import { cn } from '@/lib/utils';

/** Fondos permitidos en los bloques comerciales. La página comercial siempre es clara: usa la paleta de marca, no los tokens que cambian en modo oscuro. */
export type Fondo = 'papel' | 'blanco' | 'salvia' | 'bosque';

export const opcionesFondo: { valor: Fondo; etiqueta: string }[] = [
    { valor: 'papel', etiqueta: 'Papel' },
    { valor: 'blanco', etiqueta: 'Blanco' },
    { valor: 'salvia', etiqueta: 'Gris claro' },
    { valor: 'bosque', etiqueta: 'Grafito' },
];

export const campoFondo: CampoEsquema = {
    tipo: 'seleccion',
    clave: 'fondo',
    etiqueta: 'Fondo',
    opciones: opcionesFondo,
};

const clasesFondo: Record<Fondo, string> = {
    papel: 'bg-papel text-tinta',
    blanco: 'bg-white text-tinta',
    salvia: 'bg-salvia-100 text-tinta',
    bosque: 'bg-bosque-900 text-papel',
};

export function esOscuro(fondo: Fondo | undefined): boolean {
    return fondo === 'bosque';
}

export function Seccion({
    id,
    fondo = 'papel',
    animacion,
    enEditor,
    className,
    contenedor = true,
    etiqueta,
    children,
}: {
    id?: string;
    fondo?: Fondo;
    animacion: PresetAnimacion;
    enEditor?: boolean;
    className?: string;
    contenedor?: boolean;
    etiqueta?: string;
    children: ReactNode;
}) {
    const ref = useRef<HTMLElement>(null);
    useAnimacionBloque(ref, animacion, enEditor);

    return (
        <section
            ref={ref}
            id={id || undefined}
            aria-label={etiqueta}
            className={cn(
                'relative scroll-mt-20 overflow-hidden',
                clasesFondo[fondo] ?? clasesFondo.papel,
                className,
            )}
        >
            {contenedor ? (
                <div className="mx-auto w-full max-w-[1200px] px-5 sm:px-8">
                    {children}
                </div>
            ) : (
                children
            )}
        </section>
    );
}

/** Título de sección: Schibsted Grotesk, sentence case, sin eyebrows. */
export function TituloSeccion({
    children,
    className,
    como: Etiqueta = 'h2',
}: {
    children: ReactNode;
    className?: string;
    como?: 'h1' | 'h2' | 'h3';
}) {
    return (
        <Etiqueta
            data-animar
            className={cn(
                'font-display text-[2rem] leading-[1.08] font-bold tracking-[-0.03em] text-balance sm:text-[2.75rem]',
                className,
            )}
        >
            {children}
        </Etiqueta>
    );
}

export function Parrafos({
    texto,
    className,
}: {
    texto: string | undefined;
    className?: string;
}) {
    if (!texto) {
        return null;
    }

    return (
        <div className={cn('space-y-3', className)}>
            {texto.split(/\n{2,}/).map((p, i) => (
                <p key={i}>{p}</p>
            ))}
        </div>
    );
}

type VarianteAccion = 'primaria' | 'secundaria' | 'laton' | 'clara' | 'texto';

const clasesAccion: Record<VarianteAccion, string> = {
    primaria:
        'bg-tinta text-papel shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_1px_2px_rgb(20_22_24/0.25)] hover:bg-bosque-700 hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_10px_24px_-10px_rgb(20_22_24/0.55)]',
    secundaria:
        'bg-white text-tinta shadow-[0_0_0_1px_rgb(30_32_35/0.12),0_1px_2px_rgb(30_32_35/0.06)] hover:shadow-[0_0_0_1px_rgb(30_32_35/0.25),0_10px_24px_-14px_rgb(30_32_35/0.35)]',
    laton: 'bg-laton-400 text-tinta hover:bg-laton-300 hover:shadow-[0_10px_24px_-10px_rgb(242_194_48/0.6)]',
    clara: 'text-papel shadow-[0_0_0_1px_rgb(245_245_243/0.25)] hover:bg-white/8 hover:shadow-[0_0_0_1px_rgb(245_245_243/0.5)]',
    texto: 'px-0! text-current underline decoration-current/30 underline-offset-4 hover:decoration-current',
};

/**
 * Llamada a la acción. Usa <Link> de Inertia para rutas internas, <a> para
 * anclas y sitios externos; en el editor del Studio no navega.
 */
export function Accion({
    enlace,
    variante = 'primaria',
    className,
    enEditor,
    tamano = 'normal',
    ...resto
}: {
    enlace: EnlaceBloque | undefined;
    variante?: VarianteAccion;
    className?: string;
    enEditor?: boolean;
    tamano?: 'normal' | 'grande';
} & Omit<ComponentProps<'a'>, 'href'>) {
    if (!enlace?.texto) {
        return null;
    }

    const conFlecha = variante !== 'texto';
    const contenidoAccion = (
        <>
            <span>{enlace.texto}</span>
            {conFlecha && (
                <ArrowRight
                    aria-hidden="true"
                    strokeWidth={2.25}
                    className="-ml-2 size-4 w-0 opacity-0 transition-[width,margin,opacity,translate] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/accion:ml-0 group-hover/accion:w-4 group-hover/accion:opacity-100 motion-reduce:hidden"
                />
            )}
        </>
    );
    const clases = cn(
        'group/accion inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-[background-color,box-shadow,translate,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] motion-reduce:hover:translate-y-0',
        'focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-laton-400',
        tamano === 'grande' ? 'h-12 px-7 text-[15px]' : 'h-10 px-5 text-sm',
        clasesAccion[variante],
        className,
    );

    if (enEditor) {
        return <span className={clases}>{contenidoAccion}</span>;
    }

    const href = enlace.href || '#';
    const interno = href.startsWith('/') && !href.startsWith('//');

    if (interno) {
        return (
            <Link
                href={href}
                className={clases}
                {...(resto as Record<string, unknown>)}
            >
                {contenidoAccion}
            </Link>
        );
    }

    const externo = /^https?:\/\//.test(href);

    return (
        <a
            href={href}
            className={clases}
            {...(externo
                ? { target: '_blank', rel: 'noopener noreferrer' }
                : {})}
            {...resto}
        >
            {contenidoAccion}
        </a>
    );
}

export function Imagen({
    imagen,
    className,
    zoom,
}: {
    imagen: ImagenBloque | undefined;
    className?: string;
    zoom?: boolean;
}) {
    if (!imagen?.url) {
        return null;
    }

    return (
        <div
            className={cn(
                'overflow-hidden rounded-[20px] bg-salvia-100',
                className,
            )}
        >
            <img
                src={imagen.url}
                alt={imagen.alt ?? ''}
                loading="lazy"
                decoding="async"
                data-zoom={zoom ? '' : undefined}
                className="size-full object-cover"
            />
        </div>
    );
}

/** Lista con viñeta de latón: el horizonte del símbolo en pequeño. */
export function ListaPuntos({
    puntos,
    oscuro,
    className,
}: {
    puntos: string[] | undefined;
    oscuro?: boolean;
    className?: string;
}) {
    if (!puntos?.length) {
        return null;
    }

    return (
        <ul className={cn('space-y-2.5', className)}>
            {puntos.map((p, i) => (
                <li key={i} data-animar className="group/punto flex gap-3">
                    <span
                        aria-hidden="true"
                        className={cn(
                            'mt-[0.7em] h-[2px] w-3 shrink-0 rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/punto:w-5',
                            oscuro ? 'bg-laton-300' : 'bg-laton-400',
                        )}
                    />
                    <span>{p}</span>
                </li>
            ))}
        </ul>
    );
}

/** Normaliza una lista de textos que el Studio puede guardar como string[] o {texto}[]. */
export function textos(valor: unknown): string[] {
    if (!Array.isArray(valor)) {
        return [];
    }

    return valor
        .map((v) =>
            typeof v === 'string'
                ? v
                : typeof v === 'object' &&
                    v &&
                    'texto' in v &&
                    typeof (v as { texto: unknown }).texto === 'string'
                  ? (v as { texto: string }).texto
                  : '',
        )
        .filter(Boolean);
}

/**
 * Brillo que sigue al cursor dentro de una tarjeta. Se usa con la clase
 * `claseFoco` en el contenedor (que debe ser `relative`).
 */
export function moverFoco(e: PointerEvent<HTMLElement>): void {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--foco-x', `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty('--foco-y', `${e.clientY - r.top}px`);
}

export const claseFoco =
    'relative isolate before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:rounded-[inherit] before:opacity-0 before:transition-opacity before:duration-500 hover:before:opacity-100 before:bg-[radial-gradient(420px_circle_at_var(--foco-x,50%)_var(--foco-y,50%),rgb(242_194_48/0.16),transparent_60%)]';
