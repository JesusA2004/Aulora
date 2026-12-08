import { Link, router, usePage } from '@inertiajs/react';
import {
    ChevronDown,
    ChevronsLeft,
    LogOut,
    Monitor,
    Moon,
    Search,
    ShieldCheck,
    Sun,
    UserRound,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { SimboloAulora } from '@/components/sistema/marca';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAppearance } from '@/hooks/use-appearance';
import { iniciales } from '@/lib/formato';
import { transicion } from '@/lib/movimiento';
import type { EntradaNav, SeccionNav } from '@/lib/navegacion';
import {
    navegacionInstitucional,
    navegacionPlataforma,
} from '@/lib/navegacion';
import { usePermisos } from '@/lib/permisos';
import { cn } from '@/lib/utils';
import { logout } from '@/routes';

export function useNavegacionVisible(): {
    secciones: SeccionNav[];
    pendientes: EntradaNav[];
} {
    const { auth } = usePage().props;
    const { puedeAlguno, tieneModulo } = usePermisos();

    if (auth.user?.es_plataforma) {
        return { secciones: navegacionPlataforma, pendientes: [] };
    }

    const permitida = (e: EntradaNav) => {
        if (e.modulo && !tieneModulo(e.modulo)) {
            return false;
        }

        if (e.permiso) {
            return puedeAlguno(
                ...(Array.isArray(e.permiso) ? e.permiso : [e.permiso]),
            );
        }

        return true;
    };

    const secciones = navegacionInstitucional
        .map((s) => ({
            ...s,
            entradas: s.entradas.filter((e) => !e.pendiente && permitida(e)),
        }))
        .filter((s) => s.entradas.length > 0);
    const pendientes = navegacionInstitucional.flatMap((s) =>
        s.entradas.filter((e) => e.pendiente),
    );

    return { secciones, pendientes };
}

function estaActiva(entrada: EntradaNav, url: string): boolean {
    if (!entrada.href) {
        return false;
    }

    const ruta = url.split('?')[0];
    const prefijos = [entrada.href, ...(entrada.activoEn ?? [])];

    return prefijos.some(
        (p) =>
            ruta === p ||
            (p !== '/plataforma' &&
                p !== '/finanzas' &&
                p !== '/caja' &&
                ruta.startsWith(`${p}/`)),
    );
}

/**
 * Barra lateral en verde bosque. El indicador de latón se desliza entre
 * secciones (layoutId) para que el cambio de vista se sienta continuo.
 */
export function BarraLateral({
    colapsada = false,
    alColapsar,
    alAbrirPaleta,
    alNavegar,
}: {
    colapsada?: boolean;
    alColapsar?: () => void;
    alAbrirPaleta: () => void;
    alNavegar?: () => void;
}) {
    const { url, props } = usePage();
    const { auth, institucion } = props;
    const { secciones, pendientes } = useNavegacionVisible();
    const [verPendientes, setVerPendientes] = useState(false);

    return (
        <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
            <div
                className={cn(
                    'flex items-center gap-3 px-4 pt-4 pb-3',
                    colapsada && 'justify-center px-2',
                )}
            >
                {institucion ? (
                    <EscudoInstitucion />
                ) : (
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#F7F8F5]">
                        <SimboloAulora className="size-6" />
                    </span>
                )}
                {!colapsada && (
                    <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-[14px] font-bold text-white">
                            {institucion?.nombre_corto ?? 'Aulora'}
                        </p>
                        <p className="truncate text-xs text-sidebar-foreground/70">
                            {institucion
                                ? institucion.ciclo_actual
                                    ? `Ciclo ${institucion.ciclo_actual.nombre}`
                                    : 'Sin ciclo escolar activo'
                                : 'Administración global'}
                        </p>
                    </div>
                )}
            </div>

            <div className={cn('px-3 pb-2', colapsada && 'px-2')}>
                <button
                    type="button"
                    onClick={alAbrirPaleta}
                    className={cn(
                        'flex h-9 w-full items-center gap-2 rounded-lg border border-sidebar-border bg-sidebar-accent/45 px-2.5 text-[13px] text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-white',
                        colapsada && 'justify-center px-0',
                    )}
                    aria-label="Buscar o ir a… (Ctrl+K)"
                >
                    <Search className="size-4 shrink-0" aria-hidden="true" />
                    {!colapsada && (
                        <>
                            <span className="flex-1 text-left">
                                Buscar o ir a…
                            </span>
                            <kbd className="rounded border border-sidebar-border px-1.5 text-2xs text-sidebar-foreground/60">
                                Ctrl K
                            </kbd>
                        </>
                    )}
                </button>
            </div>

            <nav
                aria-label="Principal"
                className="scroll-fino flex-1 [scrollbar-color:var(--sidebar-border)_transparent] overflow-y-auto px-3 pb-4"
            >
                {secciones.map((seccion, i) => (
                    <div key={seccion.titulo ?? i} className="mt-3 first:mt-1">
                        {seccion.titulo && !colapsada && (
                            <p className="mb-1 px-2.5 text-xs font-medium text-sidebar-foreground/55">
                                {seccion.titulo}
                            </p>
                        )}
                        {seccion.titulo && colapsada && (
                            <div
                                className="mx-auto my-2 h-px w-6 bg-sidebar-border"
                                aria-hidden="true"
                            />
                        )}
                        <ul className="grid gap-0.5">
                            {seccion.entradas.map((entrada) => (
                                <ElementoNav
                                    key={entrada.titulo}
                                    entrada={entrada}
                                    activa={estaActiva(entrada, url)}
                                    colapsada={colapsada}
                                    alNavegar={alNavegar}
                                />
                            ))}
                        </ul>
                    </div>
                ))}

                {pendientes.length > 0 && !colapsada && (
                    <div className="mt-5 border-t border-sidebar-border pt-3">
                        <button
                            type="button"
                            onClick={() => setVerPendientes((v) => !v)}
                            aria-expanded={verPendientes}
                            className="flex w-full items-center justify-between rounded-md px-2.5 py-1 text-xs font-medium text-sidebar-foreground/55 transition-colors duration-150 hover:text-sidebar-foreground"
                        >
                            Módulos en preparación ({pendientes.length})
                            <ChevronDown
                                className={cn(
                                    'size-3.5 transition-transform',
                                    verPendientes && 'rotate-180',
                                )}
                                aria-hidden="true"
                            />
                        </button>
                        <AnimatePresence initial={false}>
                            {verPendientes && (
                                <motion.ul
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: 'auto', opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    transition={transicion.base}
                                    className="overflow-hidden"
                                >
                                    {pendientes.map((p) => (
                                        <li
                                            key={p.titulo}
                                            aria-disabled="true"
                                            title="Este módulo todavía no está disponible"
                                            className="flex h-8 items-center gap-2.5 px-2.5 text-[13px] text-sidebar-foreground/40"
                                        >
                                            <p.icono
                                                className="size-4 shrink-0"
                                                aria-hidden="true"
                                            />
                                            {p.titulo}
                                        </li>
                                    ))}
                                </motion.ul>
                            )}
                        </AnimatePresence>
                    </div>
                )}
            </nav>

            <div
                className={cn(
                    'flex items-center gap-1 border-t border-sidebar-border p-2',
                    colapsada && 'flex-col',
                )}
            >
                {auth.user && <MenuUsuario colapsada={colapsada} />}
                {alColapsar && (
                    <button
                        type="button"
                        onClick={alColapsar}
                        aria-label={
                            colapsada ? 'Expandir menú' : 'Contraer menú'
                        }
                        className="grid size-8 shrink-0 place-items-center rounded-md text-sidebar-foreground/60 transition-colors duration-150 hover:bg-sidebar-accent hover:text-white"
                    >
                        <ChevronsLeft
                            className={cn(
                                'size-4 transition-transform duration-200 ease-[var(--ease-salida)]',
                                colapsada && 'rotate-180',
                            )}
                            aria-hidden="true"
                        />
                    </button>
                )}
            </div>
        </div>
    );
}

function ElementoNav({
    entrada,
    activa,
    colapsada,
    alNavegar,
}: {
    entrada: EntradaNav;
    activa: boolean;
    colapsada: boolean;
    alNavegar?: () => void;
}) {
    const Icono = entrada.icono;

    return (
        <li className="relative">
            {activa && (
                <motion.span
                    layoutId="nav-activa"
                    transition={transicion.resorte}
                    className="absolute inset-0 rounded-lg bg-sidebar-accent"
                    aria-hidden="true"
                >
                    <span className="absolute top-2 bottom-2 left-0 w-[3px] rounded-full bg-sidebar-primary" />
                </motion.span>
            )}
            <Link
                href={entrada.href!}
                prefetch
                onClick={alNavegar}
                aria-current={activa ? 'page' : undefined}
                title={colapsada ? entrada.titulo : undefined}
                className={cn(
                    'group/nav relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] transition-[background-color,color] duration-150 ease-[var(--ease-salida)] outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                    activa
                        ? 'font-semibold text-white'
                        : 'text-sidebar-foreground/85 hover:bg-sidebar-accent/50 hover:text-white',
                    colapsada && 'justify-center px-0',
                )}
            >
                <Icono
                    className={cn(
                        'size-[17px] shrink-0 transition-transform duration-200 ease-[var(--ease-salida)]',
                        activa
                            ? 'text-sidebar-primary'
                            : 'motion-safe:group-hover/nav:translate-x-0.5',
                    )}
                    aria-hidden="true"
                />
                {!colapsada && (
                    <span className="truncate">{entrada.titulo}</span>
                )}
            </Link>
        </li>
    );
}

function EscudoInstitucion() {
    const { institucion } = usePage().props;

    if (!institucion) {
        return null;
    }

    return institucion.logo_url ? (
        <img
            src={institucion.logo_url}
            alt=""
            className="size-9 shrink-0 rounded-lg bg-white object-contain p-1"
        />
    ) : (
        <span
            className="grid size-9 shrink-0 place-items-center rounded-lg font-display text-sm font-extrabold"
            style={{
                backgroundColor: institucion.color_acento,
                color: '#17251F',
            }}
            aria-hidden="true"
        >
            {iniciales(institucion.nombre_corto)}
        </span>
    );
}

function MenuUsuario({ colapsada }: { colapsada: boolean }) {
    const { auth } = usePage().props;
    const { appearance, updateAppearance } = useAppearance();
    const nombre = `${auth.user.name} ${auth.user.apellidos ?? ''}`.trim();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                className={cn(
                    'flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors duration-150 outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                    colapsada && 'flex-none',
                )}
            >
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sidebar-primary text-xs font-bold text-sidebar-primary-foreground">
                    {iniciales(nombre)}
                </span>
                {!colapsada && (
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold text-white">
                            {nombre}
                        </span>
                        <span className="block truncate text-xs text-sidebar-foreground/65">
                            {auth.user.es_plataforma
                                ? 'Equipo Aulora'
                                : (auth.user.roles[0] ?? auth.user.email)}
                        </span>
                    </span>
                )}
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" className="w-60">
                <DropdownMenuLabel className="font-normal">
                    <p className="truncate text-sm font-semibold">{nombre}</p>
                    <p className="truncate text-xs text-muted-foreground">
                        {auth.user.email}
                    </p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                    <Link href="/settings/profile">
                        <UserRound aria-hidden="true" /> Mi perfil
                    </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                    <Link href="/settings/security">
                        <ShieldCheck aria-hidden="true" /> Contraseña y
                        verificación
                    </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <div
                    className="flex items-center gap-1 px-1.5 py-1"
                    role="radiogroup"
                    aria-label="Apariencia"
                >
                    {(
                        [
                            ['light', Sun, 'Claro'],
                            ['dark', Moon, 'Oscuro'],
                            ['system', Monitor, 'Sistema'],
                        ] as const
                    ).map(([modo, Icono, etiqueta]) => (
                        <button
                            key={modo}
                            type="button"
                            role="radio"
                            aria-checked={appearance === modo}
                            onClick={() => updateAppearance(modo)}
                            className={cn(
                                'flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs',
                                appearance === modo
                                    ? 'bg-secondary font-medium text-secondary-foreground'
                                    : 'text-muted-foreground hover:bg-accent',
                            )}
                        >
                            <Icono className="size-3.5" aria-hidden="true" />
                            {etiqueta}
                        </button>
                    ))}
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                    onSelect={() => {
                        router.flushAll();
                        router.post(logout().url);
                    }}
                >
                    <LogOut aria-hidden="true" /> Cerrar sesión
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
