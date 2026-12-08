import { Link } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import {
    ArrowRight,
    Banknote,
    ClipboardCheck,
    FileBarChart2,
    FolderCheck,
    Receipt,
    ScanLine,
    UserPlus,
    Wallet,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import { usePermisos } from '@/lib/permisos';
import { cn } from '@/lib/utils';

type Tono = 'bosque' | 'laton' | 'lago' | 'salvia' | 'miel';

type Acceso = {
    titulo: string;
    detalle: string;
    href: string;
    icono: LucideIcon;
    permiso: string;
    modulo: string;
    tono: Tono;
};

/**
 * Tareas diarias, en orden de frecuencia. Cada una lleva a una pantalla o
 * formulario que ya existe y se filtra por permiso y módulo contratado.
 */
const ACCESOS: Acceso[] = [
    {
        titulo: 'Registrar pago',
        detalle: 'Colegiaturas y cuotas',
        href: '/finanzas/pagos?registrar=1',
        icono: Banknote,
        permiso: 'finanzas.cobrar',
        modulo: 'finanzas',
        tono: 'bosque',
    },
    {
        titulo: 'Punto de venta',
        detalle: 'Abrir caja y cobrar',
        href: '/caja',
        icono: ScanLine,
        permiso: 'caja.operar',
        modulo: 'punto_venta',
        tono: 'laton',
    },
    {
        titulo: 'Nuevo alumno',
        detalle: 'Alta e inscripción',
        href: '/alumnos/nuevo',
        icono: UserPlus,
        permiso: 'alumnos.crear',
        modulo: 'control_escolar',
        tono: 'lago',
    },
    {
        titulo: 'Inscripciones',
        detalle: 'Inscribir y reinscribir',
        href: '/inscripciones',
        icono: ClipboardCheck,
        permiso: 'inscripciones.gestionar',
        modulo: 'control_escolar',
        tono: 'salvia',
    },
    {
        titulo: 'Documentos',
        detalle: 'Revisar expedientes',
        href: '/expedientes',
        icono: FolderCheck,
        permiso: 'expedientes.ver',
        modulo: 'control_escolar',
        tono: 'miel',
    },
    {
        titulo: 'Cargos y fichas',
        detalle: 'Colegiaturas del mes',
        href: '/finanzas/cargos',
        icono: Receipt,
        permiso: 'finanzas.cargos',
        modulo: 'finanzas',
        tono: 'salvia',
    },
    {
        titulo: 'Cobranza',
        detalle: 'Adeudos y cartera',
        href: '/finanzas',
        icono: Wallet,
        permiso: 'finanzas.ver',
        modulo: 'finanzas',
        tono: 'lago',
    },
    {
        titulo: 'Reportes',
        detalle: 'PDF y Excel',
        href: '/reportes',
        icono: FileBarChart2,
        permiso: 'reportes.ver',
        modulo: 'reportes',
        tono: 'miel',
    },
];

const tonos: Record<Tono, string> = {
    bosque: 'bg-primary text-primary-foreground',
    laton: 'bg-laton-200 text-laton-700 dark:bg-brass/20 dark:text-brass',
    lago: 'bg-info-soft text-info',
    salvia: 'bg-secondary text-secondary-foreground',
    miel: 'bg-warning-soft text-warning',
};

/** Tarjetas grandes a las tareas del día según permisos y módulos. */
export function AccesosRapidos({ maximo = 6 }: { maximo?: number }) {
    const { puede, tieneModulo } = usePermisos();
    const visibles = ACCESOS.filter(
        (a) => puede(a.permiso) && tieneModulo(a.modulo),
    ).slice(0, maximo);

    if (visibles.length === 0) {
        return null;
    }

    return (
        <nav aria-label="Accesos rápidos">
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
                {visibles.map((a, i) => (
                    <li
                        key={a.href}
                        className="entrada-escalonada"
                        style={{ '--i': i } as CSSProperties}
                    >
                        <Link
                            href={a.href}
                            className="group/acceso flex h-full min-h-[104px] flex-col justify-between gap-3 rounded-xl border border-border bg-surface p-4 shadow-xs transition-[border-color,box-shadow,transform] duration-200 ease-[var(--ease-salida)] hover:border-border-strong hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:hover:-translate-y-0.5"
                        >
                            <span className="flex items-start justify-between gap-2">
                                <span
                                    className={cn(
                                        'grid size-10 place-items-center rounded-lg',
                                        tonos[a.tono],
                                    )}
                                >
                                    <a.icono
                                        className="size-5"
                                        aria-hidden="true"
                                    />
                                </span>
                                <ArrowRight
                                    className="size-4 text-muted-foreground opacity-0 transition-[opacity,transform] duration-200 group-hover/acceso:opacity-100 motion-safe:group-hover/acceso:translate-x-0.5"
                                    aria-hidden="true"
                                />
                            </span>
                            <span className="min-w-0">
                                <span className="block truncate font-display text-[15px] font-semibold text-foreground">
                                    {a.titulo}
                                </span>
                                <span className="block truncate text-xs text-muted-foreground">
                                    {a.detalle}
                                </span>
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </nav>
    );
}
