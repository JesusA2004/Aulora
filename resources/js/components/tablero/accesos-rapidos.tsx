import { Link } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import {
    Banknote,
    ClipboardCheck,
    FileBarChart2,
    GraduationCap,
    Receipt,
    Wallet,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePermisos } from '@/lib/permisos';

type Acceso = {
    titulo: string;
    href: string;
    icono: LucideIcon;
    permiso: string;
    modulo: string;
    principal?: boolean;
};

const ACCESOS: Acceso[] = [
    {
        titulo: 'Registrar pago',
        href: '/finanzas/pagos?registrar=1',
        icono: Banknote,
        permiso: 'finanzas.cobrar',
        modulo: 'finanzas',
        principal: true,
    },
    {
        titulo: 'Generar colegiaturas',
        href: '/finanzas/cargos',
        icono: Receipt,
        permiso: 'finanzas.cargos',
        modulo: 'finanzas',
    },
    {
        titulo: 'Cobranza',
        href: '/finanzas',
        icono: Wallet,
        permiso: 'finanzas.ver',
        modulo: 'finanzas',
    },
    {
        titulo: 'Inscribir alumno',
        href: '/inscripciones',
        icono: ClipboardCheck,
        permiso: 'inscripciones.gestionar',
        modulo: 'control_escolar',
    },
    {
        titulo: 'Alumnos',
        href: '/alumnos',
        icono: GraduationCap,
        permiso: 'alumnos.ver',
        modulo: 'control_escolar',
    },
    {
        titulo: 'Reportes',
        href: '/reportes',
        icono: FileBarChart2,
        permiso: 'reportes.ver',
        modulo: 'reportes',
    },
];

/** Atajos a las tareas del día según los permisos y módulos del usuario. */
export function AccesosRapidos({ maximo = 4 }: { maximo?: number }) {
    const { puede, tieneModulo } = usePermisos();
    const visibles = ACCESOS.filter(
        (a) => puede(a.permiso) && tieneModulo(a.modulo),
    ).slice(0, maximo);

    if (visibles.length === 0) {
        return null;
    }

    const principal = visibles.find((a) => a.principal);

    return (
        <nav
            aria-label="Accesos rápidos"
            className="flex flex-wrap items-center gap-2"
        >
            {visibles
                .filter((a) => a !== principal)
                .map((a) => (
                    <Button
                        key={a.href}
                        asChild
                        variant="outline"
                        size="sm"
                        className="h-9"
                    >
                        <Link href={a.href}>
                            <a.icono aria-hidden="true" />
                            {a.titulo}
                        </Link>
                    </Button>
                ))}
            {principal && (
                <Button asChild size="sm" className="h-9">
                    <Link href={principal.href}>
                        <principal.icono aria-hidden="true" />
                        {principal.titulo}
                    </Link>
                </Button>
            )}
        </nav>
    );
}
