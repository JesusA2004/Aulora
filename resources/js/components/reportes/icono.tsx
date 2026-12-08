import type { LucideIcon } from 'lucide-react';
import {
    Award,
    ClipboardList,
    ContactRound,
    FileBarChart2,
    FolderCheck,
    FolderX,
    GraduationCap,
    HandCoins,
    IdCard,
    ReceiptText,
    TrendingUp,
    Users,
    UsersRound,
    Wallet,
} from 'lucide-react';

const ICONOS: Record<string, LucideIcon> = {
    'graduation-cap': GraduationCap,
    'clipboard-list': ClipboardList,
    users: Users,
    'users-round': UsersRound,
    'receipt-text': ReceiptText,
    wallet: Wallet,
    award: Award,
    'id-card': IdCard,
    'folder-check': FolderCheck,
    'folder-x': FolderX,
    'hand-coins': HandCoins,
    'trending-up': TrendingUp,
    'contact-round': ContactRound,
};

/** Ícono de una fuente o reporte predefinido (el servidor manda el nombre). */
export function IconoReporte({
    nombre,
    className,
}: {
    nombre: string;
    className?: string;
}) {
    const Icono = ICONOS[nombre] ?? FileBarChart2;

    return <Icono className={className} aria-hidden="true" />;
}
