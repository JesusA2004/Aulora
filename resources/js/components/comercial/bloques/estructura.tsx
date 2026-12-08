import { Link, usePage } from '@inertiajs/react';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { BotonInstalarApp } from '@/components/boton-instalar-app';
import type {
    CampoEsquema,
    EnlaceBloque,
    PropsBloque,
} from '@/components/comercial/bloques/tipos';
import { Accion } from '@/components/comercial/primitivas';
import { LogotipoAulora } from '@/components/sistema/marca';
import { cn } from '@/lib/utils';

export const esquemaEnlace: CampoEsquema[] = [
    { tipo: 'texto', clave: 'texto', etiqueta: 'Texto', maximo: 40 },
    {
        tipo: 'texto',
        clave: 'href',
        etiqueta: 'Destino',
        ayuda: 'Ruta (/login), ancla (#planes) o dirección completa (https://…).',
    },
];

/* ------------------------------------------------------------- Navegación */

export type ContenidoNavegacion = {
    enlaces: EnlaceBloque[];
    accionSecundaria: EnlaceBloque;
    accionPrimaria: EnlaceBloque;
};

export const navegacionPorDefecto: ContenidoNavegacion = {
    enlaces: [
        { texto: 'Producto', href: '#producto' },
        { texto: 'Expedientes', href: '#expedientes' },
        { texto: 'Varios planteles', href: '#instituciones' },
        { texto: 'Planes', href: '#planes' },
        { texto: 'Preguntas', href: '#preguntas' },
    ],
    accionSecundaria: { texto: 'Iniciar sesión', href: '/login' },
    accionPrimaria: { texto: 'Solicitar demostración', href: '#demo' },
};

export const navegacionEsquema: CampoEsquema[] = [
    {
        tipo: 'lista',
        clave: 'enlaces',
        etiqueta: 'Enlaces del menú',
        elemento: esquemaEnlace,
        maximo: 6,
    },
    {
        tipo: 'enlace',
        clave: 'accionSecundaria',
        etiqueta: 'Acción secundaria (p. ej. Iniciar sesión)',
    },
    { tipo: 'enlace', clave: 'accionPrimaria', etiqueta: 'Acción principal' },
];

function EnlaceMenu({
    enlace,
    enEditor,
    onClick,
    className,
}: {
    enlace: EnlaceBloque;
    enEditor?: boolean;
    onClick?: () => void;
    className?: string;
}) {
    if (enEditor) {
        return <span className={className}>{enlace.texto}</span>;
    }

    if (enlace.href.startsWith('/') && !enlace.href.startsWith('//')) {
        return (
            <Link href={enlace.href} className={className} onClick={onClick}>
                {enlace.texto}
            </Link>
        );
    }

    return (
        <a href={enlace.href} className={className} onClick={onClick}>
            {enlace.texto}
        </a>
    );
}

export function BloqueNavegacion({
    contenido,
    enEditor,
}: PropsBloque<ContenidoNavegacion>) {
    const [abierto, setAbierto] = useState(false);
    const [conBorde, setConBorde] = useState(false);

    useEffect(() => {
        const alDesplazar = () => setConBorde(window.scrollY > 8);
        alDesplazar();
        window.addEventListener('scroll', alDesplazar, { passive: true });

        return () => window.removeEventListener('scroll', alDesplazar);
    }, []);

    useEffect(() => {
        if (!abierto) {
            return;
        }

        const alTeclear = (e: KeyboardEvent) =>
            e.key === 'Escape' && setAbierto(false);
        window.addEventListener('keydown', alTeclear);

        return () => window.removeEventListener('keydown', alTeclear);
    }, [abierto]);

    // Páginas publicadas desde el Studio marcadas «en menú» (prop `menu`).
    const menu =
        (usePage().props as { menu?: { titulo: string; href: string }[] })
            .menu ?? [];
    const propios = contenido.enlaces ?? [];
    const enlaces: EnlaceBloque[] = [
        ...propios,
        ...menu
            .filter(
                (p) =>
                    p.href !== '/' && !propios.some((e) => e.href === p.href),
            )
            .map((p) => ({ texto: p.titulo, href: p.href })),
    ];

    return (
        <header
            className={cn(
                'z-40 bg-papel/95 text-tinta transition-[border-color,box-shadow] duration-200',
                enEditor ? 'relative' : 'sticky top-0',
                conBorde
                    ? 'border-b border-tinta/8 shadow-[0_1px_0_rgb(23_37_31/0.03)]'
                    : 'border-b border-transparent',
            )}
        >
            <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-6 px-5 sm:px-8">
                {enEditor ? (
                    <LogotipoAulora />
                ) : (
                    <Link
                        href="/"
                        aria-label="Aulora, inicio"
                        className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-laton-400"
                    >
                        <LogotipoAulora />
                    </Link>
                )}

                <nav aria-label="Principal" className="hidden flex-1 lg:block">
                    <ul className="flex items-center gap-1">
                        {enlaces.map((e) => (
                            <li key={`${e.texto}${e.href}`}>
                                <EnlaceMenu
                                    enlace={e}
                                    enEditor={enEditor}
                                    className="rounded-md px-3 py-2 text-sm font-medium text-tinta/75 transition-colors hover:text-bosque-800 focus-visible:outline-2 focus-visible:outline-laton-400"
                                />
                            </li>
                        ))}
                    </ul>
                </nav>

                <div className="ml-auto flex items-center gap-2">
                    <Accion
                        enlace={contenido.accionSecundaria}
                        variante="texto"
                        enEditor={enEditor}
                        className="hidden no-underline! hover:underline! sm:inline-flex sm:px-3!"
                    />
                    <Accion
                        enlace={contenido.accionPrimaria}
                        variante="primaria"
                        enEditor={enEditor}
                        className="hidden sm:inline-flex"
                    />
                    <button
                        type="button"
                        onClick={() => setAbierto((a) => !a)}
                        aria-expanded={abierto}
                        aria-controls="menu-movil"
                        className="grid size-10 place-items-center rounded-md text-bosque-800 hover:bg-salvia-100 focus-visible:outline-2 focus-visible:outline-laton-400 lg:hidden"
                    >
                        {abierto ? (
                            <X aria-hidden="true" className="size-5" />
                        ) : (
                            <Menu aria-hidden="true" className="size-5" />
                        )}
                        <span className="sr-only">
                            {abierto ? 'Cerrar menú' : 'Abrir menú'}
                        </span>
                    </button>
                </div>
            </div>

            <AnimatePresence>
                {abierto && (
                    <motion.nav
                        id="menu-movil"
                        aria-label="Principal"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{
                            duration: 0.22,
                            ease: [0.22, 1, 0.36, 1],
                        }}
                        className="overflow-hidden border-t border-tinta/8 bg-papel lg:hidden"
                    >
                        <ul className="px-5 py-3 sm:px-8">
                            {enlaces.map((e) => (
                                <li key={`${e.texto}${e.href}`}>
                                    <EnlaceMenu
                                        enlace={e}
                                        enEditor={enEditor}
                                        onClick={() => setAbierto(false)}
                                        className="flex h-12 items-center border-b border-tinta/6 font-display text-lg font-semibold text-bosque-800 focus-visible:outline-2 focus-visible:outline-laton-400"
                                    />
                                </li>
                            ))}
                        </ul>
                        <div className="flex flex-col gap-2 px-5 pb-5 sm:hidden">
                            <Accion
                                enlace={contenido.accionPrimaria}
                                variante="primaria"
                                tamano="grande"
                                enEditor={enEditor}
                                onClick={() => setAbierto(false)}
                            />
                            <Accion
                                enlace={contenido.accionSecundaria}
                                variante="secundaria"
                                tamano="grande"
                                enEditor={enEditor}
                            />
                        </div>
                    </motion.nav>
                )}
            </AnimatePresence>
        </header>
    );
}

/* --------------------------------------------------------- Pie de página */

export type ContenidoPie = {
    descripcion: string;
    columnas: { titulo: string; enlaces: EnlaceBloque[] }[];
    legal: string;
    mostrarInstalar: boolean;
};

export const piePorDefecto: ContenidoPie = {
    descripcion:
        'Sistema de gestión escolar para colegios particulares en México: control escolar, expedientes digitales, cobranza y reportes, para uno o varios planteles.',
    columnas: [
        {
            titulo: 'Producto',
            enlaces: [
                { texto: 'Cómo funciona', href: '#producto' },
                { texto: 'Expedientes digitales', href: '#expedientes' },
                { texto: 'Varios planteles', href: '#instituciones' },
                { texto: 'Planes', href: '#planes' },
            ],
        },
        {
            titulo: 'Ayuda',
            enlaces: [
                { texto: 'Preguntas frecuentes', href: '#preguntas' },
                { texto: 'Solicitar demostración', href: '#demo' },
                { texto: 'Contacto', href: '#contacto' },
            ],
        },
        {
            titulo: 'Clientes',
            enlaces: [
                { texto: 'Iniciar sesión', href: '/login' },
                { texto: 'Recuperar contraseña', href: '/forgot-password' },
            ],
        },
    ],
    legal: 'Aulora. Todos los derechos reservados.',
    mostrarInstalar: true,
};

export const pieEsquema: CampoEsquema[] = [
    {
        tipo: 'textoLargo',
        clave: 'descripcion',
        etiqueta: 'Descripción',
        maximo: 240,
    },
    {
        tipo: 'lista',
        clave: 'columnas',
        etiqueta: 'Columnas de enlaces',
        maximo: 4,
        elemento: [
            {
                tipo: 'texto',
                clave: 'titulo',
                etiqueta: 'Título de la columna',
                maximo: 40,
            },
            {
                tipo: 'lista',
                clave: 'enlaces',
                etiqueta: 'Enlaces',
                elemento: esquemaEnlace,
                maximo: 8,
            },
        ],
    },
    { tipo: 'texto', clave: 'legal', etiqueta: 'Texto legal', maximo: 120 },
    {
        tipo: 'interruptor',
        clave: 'mostrarInstalar',
        etiqueta: 'Mostrar botón «Instalar app»',
    },
];

export function BloquePie({ contenido, enEditor }: PropsBloque<ContenidoPie>) {
    const anio = new Date().getFullYear();

    return (
        <footer className="bg-bosque-900 text-papel">
            <div className="mx-auto max-w-[1200px] px-5 pt-16 pb-10 sm:px-8">
                <div className="grid gap-12 lg:grid-cols-[1.2fr_2fr]">
                    <div className="max-w-sm">
                        <LogotipoAulora tono="claro" />
                        <p className="mt-4 text-sm leading-relaxed text-[#d5e3da]/80">
                            {contenido.descripcion}
                        </p>
                        {contenido.mostrarInstalar && !enEditor && (
                            <BotonInstalarApp tono="oscuro" className="mt-6" />
                        )}
                    </div>
                    <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
                        {(contenido.columnas ?? []).map((col) => (
                            <nav key={col.titulo} aria-label={col.titulo}>
                                <p className="font-display text-sm font-bold text-papel">
                                    {col.titulo}
                                </p>
                                <ul className="mt-3 space-y-1">
                                    {(col.enlaces ?? []).map((e) => (
                                        <li key={`${e.texto}${e.href}`}>
                                            <EnlaceMenu
                                                enlace={e}
                                                enEditor={enEditor}
                                                className="inline-flex min-h-9 items-center text-sm text-[#d5e3da]/80 transition-colors hover:text-papel focus-visible:outline-2 focus-visible:outline-laton-400"
                                            />
                                        </li>
                                    ))}
                                </ul>
                            </nav>
                        ))}
                    </div>
                </div>
                <div className="mt-14 flex flex-col gap-3 border-t border-papel/10 pt-6 text-xs text-[#d5e3da]/65 sm:flex-row sm:items-center sm:justify-between">
                    <p>
                        © {anio} {contenido.legal}
                    </p>
                    <p>Hecho en México para escuelas de México.</p>
                </div>
            </div>
            <div aria-hidden="true" className="h-1.5 bg-laton-400" />
        </footer>
    );
}
