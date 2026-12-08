import { Link, usePage } from '@inertiajs/react';
import { Palette, ShieldCheck, UserRound } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { PropsWithChildren } from 'react';
import { cn } from '@/lib/utils';

const secciones: {
    titulo: string;
    href: string;
    icono: LucideIcon;
    detalle: string;
}[] = [
    {
        titulo: 'Perfil',
        href: '/settings/profile',
        icono: UserRound,
        detalle: 'Nombre, correo y teléfono',
    },
    {
        titulo: 'Seguridad',
        href: '/settings/security',
        icono: ShieldCheck,
        detalle: 'Contraseña, dos pasos y sesiones',
    },
    {
        titulo: 'Apariencia',
        href: '/settings/appearance',
        icono: Palette,
        detalle: 'Tema claro u oscuro',
    },
];

/**
 * Mi cuenta: vive dentro del marco del sistema (AppLayout) con navegación
 * propia a la izquierda en escritorio y pestañas en móvil.
 */
export default function SettingsLayout({ children }: PropsWithChildren) {
    const { url } = usePage();
    const ruta = url.split('?')[0];

    return (
        <div>
            <header className="mb-6">
                <p className="text-[13px] text-muted-foreground">Mi cuenta</p>
                <h1 className="text-[1.65rem] leading-tight font-bold text-foreground">
                    Configuración personal
                </h1>
            </header>

            <div className="flex flex-col gap-6 lg:flex-row lg:gap-10">
                <nav aria-label="Mi cuenta" className="lg:w-60 lg:shrink-0">
                    <ul className="scroll-fino -mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:flex-col lg:overflow-visible">
                        {secciones.map((s) => {
                            const activa = ruta === s.href;

                            return (
                                <li key={s.href} className="shrink-0">
                                    <Link
                                        href={s.href}
                                        aria-current={
                                            activa ? 'page' : undefined
                                        }
                                        className={cn(
                                            'flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm transition-[background-color,color,box-shadow] duration-150 ease-[var(--ease-salida)]',
                                            activa
                                                ? 'bg-surface font-semibold text-foreground shadow-sm'
                                                : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                                        )}
                                    >
                                        <s.icono
                                            className={cn(
                                                'size-4 shrink-0',
                                                activa && 'text-primary',
                                            )}
                                            aria-hidden="true"
                                        />
                                        <span className="min-w-0">
                                            <span className="block whitespace-nowrap">
                                                {s.titulo}
                                            </span>
                                            <span className="hidden text-xs font-normal text-muted-foreground lg:block">
                                                {s.detalle}
                                            </span>
                                        </span>
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </nav>

                <div className="min-w-0 flex-1 lg:max-w-3xl">{children}</div>
            </div>
        </div>
    );
}
