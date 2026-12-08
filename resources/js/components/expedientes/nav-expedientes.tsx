import { Link, usePage } from '@inertiajs/react';
import { motion } from 'motion/react';
import { transicion } from '@/lib/movimiento';
import { usePermisos } from '@/lib/permisos';
import { cn } from '@/lib/utils';

const SECCIONES = [
    { href: '/expedientes', titulo: 'Revisión', permiso: 'expedientes.ver' },
    {
        href: '/consentimientos',
        titulo: 'Consentimientos',
        permiso: 'consentimientos.gestionar',
    },
    {
        href: '/consentimientos/aviso',
        titulo: 'Aviso de privacidad',
        permiso: 'consentimientos.gestionar',
    },
    {
        href: '/expedientes/tipos',
        titulo: 'Documentos que se piden',
        permiso: 'expedientes.ver',
    },
];

/** Pestañas del módulo de expedientes, con el indicador de latón que se desliza. */
export function NavExpedientes() {
    const { url } = usePage();
    const { puede } = usePermisos();
    const ruta = url.split('?')[0];
    const visibles = SECCIONES.filter((s) => puede(s.permiso));
    const activa = [...visibles]
        .sort((a, b) => b.href.length - a.href.length)
        .find((s) => ruta === s.href || ruta.startsWith(`${s.href}/`));

    return (
        <nav
            aria-label="Secciones de expedientes"
            className="scroll-fino -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0"
        >
            <ul className="flex min-w-max gap-1 border-b border-border">
                {visibles.map((s) => {
                    const es = activa?.href === s.href;

                    return (
                        <li key={s.href} className="relative">
                            <Link
                                href={s.href}
                                aria-current={es ? 'page' : undefined}
                                className={cn(
                                    'inline-flex h-10 items-center px-3 text-sm font-medium transition-colors',
                                    es
                                        ? 'text-foreground'
                                        : 'text-muted-foreground hover:text-foreground',
                                )}
                            >
                                {s.titulo}
                            </Link>
                            {es && (
                                <motion.span
                                    layoutId="nav-expedientes"
                                    transition={transicion.resorte}
                                    className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brass"
                                />
                            )}
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
