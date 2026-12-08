import type { LucideIcon } from 'lucide-react';
import {
    Archive,
    Banknote,
    BookOpenCheck,
    Building2,
    FolderOpen,
    CalendarDays,
    CalendarRange,
    ClipboardCheck,
    Clock,
    FileBarChart2,
    GraduationCap,
    HandCoins,
    History,
    House,
    Inbox,
    Layers,
    Megaphone,
    Receipt,
    Vault,
    ChartColumn,
    ScanLine,
    School,
    Settings2,
    ShieldCheck,
    UserPlus,
    Users,
    UsersRound,
    Wallet,
    BadgePercent,
    Briefcase,
    LayoutDashboard,
    Package,
    PenTool,
    Tags,
} from 'lucide-react';

/**
 * Mapa de navegación del sistema. Cada entrada declara el módulo del plan y
 * el permiso que necesita. `pendiente` marca módulos aún no construidos: se
 * muestran como «En preparación», sin enlace, para no aparentar que funcionan.
 */
export type EntradaNav = {
    titulo: string;
    href?: string;
    icono: LucideIcon;
    modulo?: string;
    permiso?: string | string[];
    pendiente?: boolean;
    /** Prefijos de URL que marcan la entrada como activa. */
    activoEn?: string[];
};

export type SeccionNav = { titulo: string | null; entradas: EntradaNav[] };

export const navegacionInstitucional: SeccionNav[] = [
    {
        titulo: null,
        entradas: [{ titulo: 'Inicio', href: '/inicio', icono: House }],
    },
    {
        titulo: 'Control escolar',
        entradas: [
            {
                titulo: 'Alumnos',
                href: '/alumnos',
                icono: GraduationCap,
                modulo: 'control_escolar',
                permiso: 'alumnos.ver',
            },
            {
                titulo: 'Inscripciones',
                href: '/inscripciones',
                icono: ClipboardCheck,
                modulo: 'control_escolar',
                permiso: 'inscripciones.gestionar',
            },
            {
                titulo: 'Tutores',
                href: '/tutores',
                icono: UsersRound,
                modulo: 'control_escolar',
                permiso: 'alumnos.ver',
            },
            {
                titulo: 'Expedientes',
                href: '/expedientes',
                icono: FolderOpen,
                modulo: 'control_escolar',
                permiso: 'expedientes.ver',
                activoEn: ['/consentimientos'],
            },
            {
                titulo: 'Admisiones',
                icono: UserPlus,
                modulo: 'admisiones',
                pendiente: true,
            },
        ],
    },
    {
        titulo: 'Académico',
        entradas: [
            {
                titulo: 'Planteles',
                href: '/estructura/planteles',
                icono: School,
                modulo: 'estructura_academica',
                permiso: 'estructura.ver',
            },
            {
                titulo: 'Ciclos escolares',
                href: '/estructura/ciclos',
                icono: CalendarRange,
                modulo: 'estructura_academica',
                permiso: 'estructura.ver',
            },
            {
                titulo: 'Grados y grupos',
                href: '/estructura/grupos',
                icono: Layers,
                modulo: 'estructura_academica',
                permiso: 'estructura.ver',
            },
            {
                titulo: 'Horarios',
                icono: Clock,
                modulo: 'horarios',
                pendiente: true,
            },
            {
                titulo: 'Asistencia',
                icono: BookOpenCheck,
                modulo: 'asistencia',
                pendiente: true,
            },
            {
                titulo: 'Calificaciones',
                icono: FileBarChart2,
                modulo: 'calificaciones',
                pendiente: true,
            },
        ],
    },
    {
        titulo: 'Finanzas',
        entradas: [
            {
                titulo: 'Punto de venta',
                href: '/caja',
                icono: ScanLine,
                modulo: 'punto_venta',
                permiso: 'caja.operar',
                activoEn: ['/caja/ventas'],
            },
            {
                titulo: 'Cortes de caja',
                href: '/caja/turnos',
                icono: Vault,
                modulo: 'punto_venta',
                permiso: 'caja.operar',
            },
            {
                titulo: 'Ingresos',
                href: '/caja/ingresos',
                icono: ChartColumn,
                modulo: 'punto_venta',
                permiso: 'caja.supervisar',
            },
            {
                titulo: 'Cobranza',
                href: '/finanzas',
                icono: Wallet,
                modulo: 'finanzas',
                permiso: 'finanzas.ver',
                activoEn: ['/finanzas/estado-cuenta'],
            },
            {
                titulo: 'Pagos',
                href: '/finanzas/pagos',
                icono: Banknote,
                modulo: 'finanzas',
                permiso: 'finanzas.ver',
            },
            {
                titulo: 'Cargos',
                href: '/finanzas/cargos',
                icono: Receipt,
                modulo: 'finanzas',
                permiso: 'finanzas.ver',
            },
            {
                titulo: 'Becas y descuentos',
                href: '/finanzas/becas',
                icono: BadgePercent,
                modulo: 'finanzas',
                permiso: 'finanzas.ver',
            },
            {
                titulo: 'Conceptos de cobro',
                href: '/finanzas/conceptos',
                icono: Tags,
                modulo: 'finanzas',
                permiso: 'finanzas.conceptos',
            },
        ],
    },
    {
        titulo: 'Comunidad',
        entradas: [
            {
                titulo: 'Calendario escolar',
                icono: CalendarDays,
                modulo: 'calendario',
                pendiente: true,
            },
            {
                titulo: 'Comunicados',
                icono: Megaphone,
                modulo: 'comunicacion',
                pendiente: true,
            },
            {
                titulo: 'Portal familiar',
                icono: HandCoins,
                modulo: 'portal_familiar',
                pendiente: true,
            },
        ],
    },
    {
        titulo: 'Personal y recursos',
        entradas: [
            {
                titulo: 'Personal',
                href: '/personal',
                icono: Briefcase,
                modulo: 'recursos_humanos',
                permiso: 'personal.ver',
            },
            {
                titulo: 'Nómina',
                icono: Wallet,
                modulo: 'nomina',
                pendiente: true,
            },
            {
                titulo: 'Inventario',
                href: '/inventario',
                icono: Package,
                modulo: 'inventario',
                permiso: 'inventario.ver',
            },
        ],
    },
    {
        titulo: 'Análisis',
        entradas: [
            {
                titulo: 'Reportes',
                href: '/reportes',
                icono: FileBarChart2,
                modulo: 'reportes',
                permiso: 'reportes.ver',
            },
        ],
    },
    {
        titulo: 'Administración',
        entradas: [
            {
                titulo: 'Usuarios y roles',
                href: '/administracion/usuarios',
                icono: Users,
                permiso: 'usuarios.gestionar',
                activoEn: ['/administracion/roles'],
            },
            {
                titulo: 'Institución',
                href: '/administracion/institucion',
                icono: Settings2,
                permiso: 'institucion.configurar',
            },
            {
                titulo: 'Auditoría',
                href: '/administracion/auditoria',
                icono: History,
                permiso: 'auditoria.ver',
            },
        ],
    },
];

export const navegacionPlataforma: SeccionNav[] = [
    {
        titulo: null,
        entradas: [
            { titulo: 'Resumen', href: '/plataforma', icono: LayoutDashboard },
        ],
    },
    {
        titulo: 'Clientes',
        entradas: [
            {
                titulo: 'Instituciones',
                href: '/plataforma/instituciones',
                icono: Building2,
            },
            {
                titulo: 'Solicitudes de demo',
                href: '/plataforma/solicitudes',
                icono: Inbox,
            },
        ],
    },
    {
        titulo: 'Comercial',
        entradas: [
            {
                titulo: 'Studio del sitio',
                href: '/plataforma/studio',
                icono: PenTool,
            },
            {
                titulo: 'Planes y módulos',
                href: '/plataforma/planes',
                icono: Archive,
            },
            {
                titulo: 'Seguridad de la cuenta',
                href: '/settings/security',
                icono: ShieldCheck,
            },
        ],
    },
];
