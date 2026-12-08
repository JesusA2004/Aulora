import { BookOpenCheck, GraduationCap, House, Wallet } from 'lucide-react';
import { motion } from 'motion/react';
import { iniciales } from '@/lib/formato';
import { transicion } from '@/lib/movimiento';

/*
 * Vista previa fiel de dónde se usa la identidad: el encabezado del menú
 * (escudo en color de acento o logotipo) y el membrete de los PDF (color
 * primario en filete, nombre y encabezados de tabla). Los colores vienen
 * del formulario, por eso aquí sí se usan valores en línea.
 */

export function VistaPreviaMenu({
    nombreCorto,
    logo,
    acento,
}: {
    nombreCorto: string;
    logo: string | null;
    acento: string;
}) {
    const entradas = [
        { icono: House, titulo: 'Inicio', activa: false },
        { icono: GraduationCap, titulo: 'Alumnos', activa: true },
        { icono: Wallet, titulo: 'Cobranza', activa: false },
        { icono: BookOpenCheck, titulo: 'Reportes', activa: false },
    ];

    return (
        <div
            className="overflow-hidden rounded-lg bg-sidebar p-3 text-sidebar-foreground"
            aria-hidden="true"
        >
            <div className="flex items-center gap-2.5 pb-3">
                {logo ? (
                    <img
                        src={logo}
                        alt=""
                        className="size-9 shrink-0 rounded-lg bg-white object-contain p-1"
                    />
                ) : (
                    <motion.span
                        className="grid size-9 shrink-0 place-items-center rounded-lg font-display text-sm font-extrabold text-tinta"
                        animate={{ backgroundColor: acento }}
                        transition={transicion.base}
                    >
                        {iniciales(nombreCorto || 'Colegio')}
                    </motion.span>
                )}
                <div className="min-w-0">
                    <p className="truncate font-display text-[13px] font-bold text-white">
                        {nombreCorto || 'Nombre corto'}
                    </p>
                    <p className="truncate text-[11px] text-sidebar-foreground/70">
                        Ciclo 2026-2027
                    </p>
                </div>
            </div>
            <ul className="grid gap-0.5">
                {entradas.map((e) => (
                    <li
                        key={e.titulo}
                        className={`relative flex h-8 items-center gap-2 rounded-md px-2.5 text-[12.5px] ${e.activa ? 'bg-sidebar-accent font-semibold text-white' : ''}`}
                    >
                        {e.activa && (
                            <span className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-full bg-sidebar-primary" />
                        )}
                        <e.icono
                            className={`size-3.5 ${e.activa ? 'text-sidebar-primary' : ''}`}
                        />
                        {e.titulo}
                    </li>
                ))}
            </ul>
        </div>
    );
}

export function VistaPreviaPdf({
    nombre,
    nombreCorto,
    razonSocial,
    rfc,
    logo,
    primario,
    acento,
}: {
    nombre: string;
    nombreCorto: string;
    razonSocial: string;
    rfc: string;
    logo: string | null;
    primario: string;
    acento: string;
}) {
    const filas = [
        ['Colegiatura septiembre', '$4,600.00'],
        ['Colegiatura octubre', '$4,600.00'],
        ['Inscripción', '$3,200.00'],
    ];

    return (
        <div
            className="relative rounded-md bg-white p-4 text-[9px] leading-snug text-[#17251F] shadow-md ring-1 ring-black/5"
            aria-hidden="true"
        >
            <div
                className="flex items-center justify-between gap-3 pb-2"
                style={{ borderBottom: `2px solid ${primario}` }}
            >
                <div className="flex min-w-0 items-center gap-2">
                    {logo ? (
                        <img
                            src={logo}
                            alt=""
                            className="h-7 w-auto max-w-16 object-contain"
                        />
                    ) : (
                        <span
                            className="grid size-7 shrink-0 place-items-center rounded-md text-[11px] font-extrabold"
                            style={{ backgroundColor: acento }}
                        >
                            {(nombreCorto || 'A').slice(0, 1)}
                        </span>
                    )}
                    <div className="min-w-0">
                        <p
                            className="truncate text-[10.5px] font-bold"
                            style={{ color: primario }}
                        >
                            {nombre || 'Nombre de la institución'}
                        </p>
                        {razonSocial && (
                            <p className="truncate text-[7.5px] text-[#5b6a62]">
                                {razonSocial}
                                {rfc && ` · RFC ${rfc}`}
                            </p>
                        )}
                    </div>
                </div>
                <div className="shrink-0 text-right">
                    <p className="text-[11px] font-bold">Estado de cuenta</p>
                    <p className="text-[7.5px] text-[#5b6a62]">
                        Ciclo 2026-2027
                    </p>
                </div>
            </div>
            <table className="mt-3 w-full border-collapse">
                <thead>
                    <tr>
                        <th
                            className="px-1.5 py-1 text-left font-semibold text-white"
                            style={{ backgroundColor: primario }}
                        >
                            Concepto
                        </th>
                        <th
                            className="px-1.5 py-1 text-right font-semibold text-white"
                            style={{ backgroundColor: primario }}
                        >
                            Importe
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {filas.map(([concepto, importe], i) => (
                        <tr
                            key={concepto}
                            className={i % 2 === 1 ? 'bg-[#f7f8f5]' : ''}
                        >
                            <td className="border-b border-[#e2e6df] px-1.5 py-1">
                                {concepto}
                            </td>
                            <td className="border-b border-[#e2e6df] px-1.5 py-1 text-right tabular-nums">
                                {importe}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <div className="mt-3 space-y-1">
                <div className="h-1 w-3/4 rounded bg-[#eef1ec]" />
                <div className="h-1 w-1/2 rounded bg-[#eef1ec]" />
            </div>
        </div>
    );
}

/** Contraste WCAG entre un color y el blanco (para el texto de los PDF). */
export function contrasteConBlanco(hex: string): number {
    const valido = /^#[0-9a-f]{6}$/i.test(hex) ? hex : '#000000';
    const canal = (i: number) => {
        const c = parseInt(valido.slice(i, i + 2), 16) / 255;

        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    const l = 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5);

    return 1.05 / (l + 0.05);
}
