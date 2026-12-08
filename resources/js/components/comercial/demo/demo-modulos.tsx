import { AnimatePresence, motion } from 'motion/react';
import {
    Check,
    ChevronRight,
    FileDown,
    FileSpreadsheet,
    LoaderCircle,
} from 'lucide-react';
import { useState } from 'react';
import {
    alumnosEjemplo,
    moneda,
    nombreCompleto,
} from '@/components/comercial/demo/datos-ejemplo';
import { cn } from '@/lib/utils';

/* --------------------------------------------------------------- Reportes */

type CampoReporte = {
    clave: string;
    etiqueta: string;
    valor: (i: number) => string;
    numerico?: boolean;
};

const camposReporte: CampoReporte[] = [
    {
        clave: 'alumno',
        etiqueta: 'Alumno',
        valor: (i) => nombreCompleto(alumnosEjemplo[i]),
    },
    {
        clave: 'grupo',
        etiqueta: 'Grupo',
        valor: (i) => alumnosEjemplo[i].grupo.split(' · ')[0],
    },
    {
        clave: 'tutor',
        etiqueta: 'Tutor',
        valor: (i) => alumnosEjemplo[i].tutor,
    },
    {
        clave: 'saldo',
        etiqueta: 'Saldo',
        numerico: true,
        valor: (i) =>
            moneda.format(
                alumnosEjemplo[i].cargos.reduce((t, c) => t + c.monto, 0),
            ),
    },
    {
        clave: 'docs',
        etiqueta: 'Documentos',
        valor: (i) => {
            const d = alumnosEjemplo[i].documentos;

            return `${d.filter((x) => x.estado !== 'pendiente').length} de ${d.length}`;
        },
    },
];

/** Constructor de reportes: elegir campos arma la tabla y se exporta a PDF o Excel. */
export function DemoReportes() {
    const [activos, setActivos] = useState<string[]>([
        'alumno',
        'grupo',
        'saldo',
    ]);
    const [exportando, setExportando] = useState<'pdf' | 'excel' | null>(null);
    const [listo, setListo] = useState<'pdf' | 'excel' | null>(null);
    const columnas = camposReporte.filter((c) => activos.includes(c.clave));

    const alternar = (clave: string) =>
        setActivos((a) =>
            a.includes(clave)
                ? a.length > 1
                    ? a.filter((x) => x !== clave)
                    : a
                : [...a, clave],
        );

    const exportar = (tipo: 'pdf' | 'excel') => {
        setListo(null);
        setExportando(tipo);
        window.setTimeout(() => {
            setExportando(null);
            setListo(tipo);
        }, 900);
    };

    return (
        <div className="flex min-h-0 flex-1 flex-col p-3">
            <p
                id="campos-reporte"
                className="mb-2 text-xs font-medium text-tinta/65"
            >
                Campos del reporte
            </p>
            <div
                className="flex flex-wrap gap-1.5"
                role="group"
                aria-labelledby="campos-reporte"
            >
                {camposReporte.map((c) => {
                    const activo = activos.includes(c.clave);

                    return (
                        <button
                            key={c.clave}
                            type="button"
                            aria-pressed={activo}
                            onClick={() => alternar(c.clave)}
                            className={cn(
                                'inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-laton-400',
                                activo
                                    ? 'border-bosque-800 bg-bosque-800 text-papel'
                                    : 'border-tinta/15 text-tinta/70 hover:border-tinta/30',
                            )}
                        >
                            {activo && (
                                <Check aria-hidden="true" className="size-3" />
                            )}
                            {c.etiqueta}
                        </button>
                    );
                })}
            </div>
            <div className="mt-3 min-h-0 flex-1 overflow-auto rounded-md border border-tinta/8">
                <table className="w-full text-left text-xs">
                    <thead className="bg-bosque-800 text-papel">
                        <tr>
                            <AnimatePresence initial={false}>
                                {columnas.map((c) => (
                                    <motion.th
                                        key={c.clave}
                                        layout
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        exit={{ opacity: 0 }}
                                        className={cn(
                                            'px-2.5 py-2 font-semibold whitespace-nowrap',
                                            c.numerico && 'text-right',
                                        )}
                                    >
                                        {c.etiqueta}
                                    </motion.th>
                                ))}
                            </AnimatePresence>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-tinta/6">
                        {alumnosEjemplo.slice(0, 4).map((_, i) => (
                            <tr key={i}>
                                {columnas.map((c) => (
                                    <motion.td
                                        key={c.clave}
                                        layout
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        className={cn(
                                            'px-2.5 py-2 whitespace-nowrap',
                                            c.numerico &&
                                                'text-right tabular-nums',
                                        )}
                                    >
                                        {c.valor(i)}
                                    </motion.td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
                {(['pdf', 'excel'] as const).map((t) => (
                    <button
                        key={t}
                        type="button"
                        onClick={() => exportar(t)}
                        disabled={exportando !== null}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-tinta/12 px-3 text-xs font-semibold hover:bg-salvia-100 focus-visible:outline-2 focus-visible:outline-laton-400 disabled:opacity-60"
                    >
                        {exportando === t ? (
                            <LoaderCircle
                                aria-hidden="true"
                                className="size-3.5 animate-spin"
                            />
                        ) : t === 'pdf' ? (
                            <FileDown aria-hidden="true" className="size-3.5" />
                        ) : (
                            <FileSpreadsheet
                                aria-hidden="true"
                                className="size-3.5"
                            />
                        )}
                        {t === 'pdf' ? 'Exportar PDF' : 'Exportar Excel'}
                    </button>
                ))}
                <span role="status" className="text-xs text-bosque-600">
                    {listo &&
                        `${listo === 'pdf' ? 'PDF' : 'Excel'} listo para descargar.`}
                </span>
            </div>
        </div>
    );
}

/* ------------------------------------------------------------- Estructura */

type Nodo = { nombre: string; detalle?: string; hijos?: Nodo[] };

const estructura: Nodo[] = [
    {
        nombre: 'Plantel Centro',
        detalle: 'Preescolar y primaria',
        hijos: [
            {
                nombre: 'Preescolar',
                hijos: [
                    { nombre: '1.º A' },
                    { nombre: '2.º A' },
                    { nombre: '2.º C' },
                ],
            },
            {
                nombre: 'Primaria',
                hijos: [
                    { nombre: '4.º A' },
                    { nombre: '5.º A' },
                    { nombre: '6.º A' },
                ],
            },
        ],
    },
    {
        nombre: 'Plantel Norte',
        detalle: 'Secundaria',
        hijos: [
            {
                nombre: 'Secundaria',
                hijos: [
                    { nombre: '1.º B' },
                    { nombre: '2.º A' },
                    { nombre: '3.º A' },
                ],
            },
        ],
    },
];

function Rama({ nodo, nivel }: { nodo: Nodo; nivel: number }) {
    const [abierta, setAbierta] = useState(
        nivel === 0 && nodo.nombre === 'Plantel Centro',
    );
    const tieneHijos = Boolean(nodo.hijos?.length);

    return (
        <li>
            {tieneHijos ? (
                <button
                    type="button"
                    aria-expanded={abierta}
                    onClick={() => setAbierta((a) => !a)}
                    className="flex w-full items-center gap-1.5 rounded-md py-1.5 pr-2 text-left text-[13px] hover:bg-salvia-100 focus-visible:outline-2 focus-visible:outline-laton-400"
                    style={{ paddingLeft: 6 + nivel * 16 }}
                >
                    <motion.span
                        animate={{ rotate: abierta ? 90 : 0 }}
                        transition={{ duration: 0.15 }}
                        className="inline-flex"
                    >
                        <ChevronRight
                            aria-hidden="true"
                            className="size-3.5 text-tinta/50"
                        />
                    </motion.span>
                    <span
                        className={cn(
                            nivel === 0 ? 'font-semibold' : 'font-medium',
                        )}
                    >
                        {nodo.nombre}
                    </span>
                    {nodo.detalle && (
                        <span className="truncate text-xs text-tinta/50">
                            {nodo.detalle}
                        </span>
                    )}
                    <span className="ml-auto text-xs text-tinta/45 tabular-nums">
                        {nodo.hijos?.length}
                    </span>
                </button>
            ) : (
                <span
                    className="flex items-center gap-2 py-1 text-[13px] text-tinta/75"
                    style={{ paddingLeft: 26 + nivel * 16 }}
                >
                    <span
                        aria-hidden="true"
                        className="h-[2px] w-2 rounded-full bg-laton-400"
                    />
                    Grupo {nodo.nombre}
                </span>
            )}
            <AnimatePresence initial={false}>
                {abierta && tieneHijos && (
                    <motion.ul
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                    >
                        {nodo.hijos?.map((h) => (
                            <Rama key={h.nombre} nodo={h} nivel={nivel + 1} />
                        ))}
                    </motion.ul>
                )}
            </AnimatePresence>
        </li>
    );
}

/** Planteles → niveles → grupos, con ciclo escolar activo. */
export function DemoEstructura() {
    return (
        <div className="flex min-h-0 flex-1 flex-col p-3">
            <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-medium text-tinta/65">
                    Ciclo escolar 2026–2027
                </p>
                <span className="rounded-full bg-salvia-200 px-2 py-0.5 text-[11px] font-medium text-bosque-800">
                    Activo
                </span>
            </div>
            <ul
                className="min-h-0 flex-1 overflow-y-auto"
                aria-label="Estructura académica"
            >
                {estructura.map((n) => (
                    <Rama key={n.nombre} nodo={n} nivel={0} />
                ))}
            </ul>
        </div>
    );
}
