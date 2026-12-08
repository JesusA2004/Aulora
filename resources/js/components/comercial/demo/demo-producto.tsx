import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
    CalendarDays,
    Check,
    ChevronLeft,
    CircleAlert,
    FileSignature,
    Search,
    Users,
    Wallet,
} from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { CifraAnimada } from '@/components/sistema/cifra';
import { SimboloAulora } from '@/components/sistema/marca';
import {
    alumnosEjemplo,
    eventosDelMes,
    inicialesDe,
    moneda,
    nombreCompleto,
} from '@/components/comercial/demo/datos-ejemplo';
import type {
    AlumnoEjemplo,
    EventoEjemplo,
} from '@/components/comercial/demo/datos-ejemplo';
import { cn } from '@/lib/utils';

const suave = { type: 'spring', stiffness: 420, damping: 36 } as const;

/** Marco de ventana de la demostración: barra con colegio de ejemplo y leyenda. */
export function Ventana({
    titulo = 'Colegio de ejemplo',
    color = '#193F35',
    logo,
    children,
    className,
}: {
    titulo?: string;
    color?: string;
    logo?: ReactNode;
    children: ReactNode;
    className?: string;
}) {
    return (
        <div
            className={cn(
                'relative flex flex-col overflow-hidden rounded-xl bg-white text-tinta shadow-[0_30px_60px_-24px_rgb(14_36_30/0.45),0_0_0_1px_rgb(23_37_31/0.08)]',
                className,
            )}
        >
            <div className="flex h-10 shrink-0 items-center gap-2 border-b border-tinta/8 px-3">
                <span
                    className="grid size-6 place-items-center rounded-md"
                    style={{ backgroundColor: color }}
                >
                    {logo ?? <SimboloAulora tono="claro" className="size-4" />}
                </span>
                <span className="truncate text-[13px] font-semibold">
                    {titulo}
                </span>
                <span className="ml-auto shrink-0 rounded-full bg-laton-200 px-2 py-0.5 text-[11px] font-medium text-laton-700">
                    Datos de ejemplo
                </span>
            </div>
            {children}
        </div>
    );
}

function Avatar({
    alumno,
    grande,
}: {
    alumno: AlumnoEjemplo;
    grande?: boolean;
}) {
    return (
        <span
            aria-hidden="true"
            className={cn(
                'grid shrink-0 place-items-center rounded-full bg-salvia-200 font-display font-bold text-bosque-800',
                grande ? 'size-12 text-base' : 'size-8 text-xs',
            )}
        >
            {inicialesDe(alumno)}
        </span>
    );
}

function saldoDe(alumno: AlumnoEjemplo): number {
    return alumno.cargos
        .filter((c) => !c.pagado)
        .reduce((t, c) => t + c.monto, 0);
}

function Pildora({
    tono,
    children,
}: {
    tono: 'bien' | 'alerta' | 'neutro';
    children: ReactNode;
}) {
    return (
        <span
            className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium',
                tono === 'bien' && 'bg-[#e2efe7] text-bosque-600',
                tono === 'alerta' && 'bg-miel-100 text-[#9a6416]',
                tono === 'neutro' && 'bg-salvia-100 text-bosque-700',
            )}
        >
            <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-current"
            />
            {children}
        </span>
    );
}

/* ---------------------------------------------------------------- Alumnos */

export function VistaAlumnos({
    alumnos,
    onCobrar,
}: {
    alumnos: AlumnoEjemplo[];
    onCobrar?: (id: number) => void;
}) {
    const [busqueda, setBusqueda] = useState('');
    const [abierto, setAbierto] = useState<number | null>(null);
    const idBusqueda = useId();
    const normal = (t: string) =>
        t
            .normalize('NFD')
            .replace(/\p{Diacritic}/gu, '')
            .toLowerCase();
    const visibles = alumnos.filter((a) =>
        normal(`${nombreCompleto(a)} ${a.matricula} ${a.grupo}`).includes(
            normal(busqueda),
        ),
    );
    const alumno = alumnos.find((a) => a.id === abierto) ?? null;

    return (
        <div className="relative flex min-h-0 flex-1 flex-col">
            <div className="flex items-center gap-2 border-b border-tinta/8 p-3">
                <label htmlFor={idBusqueda} className="sr-only">
                    Buscar alumno
                </label>
                <div className="relative flex-1">
                    <Search
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-tinta/45"
                    />
                    <input
                        id={idBusqueda}
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        placeholder="Buscar por nombre, matrícula o grupo"
                        className="h-9 w-full rounded-md border border-tinta/12 bg-papel pr-2 pl-8 text-[13px] outline-none placeholder:text-tinta/45 focus-visible:border-bosque-500 focus-visible:ring-3 focus-visible:ring-bosque-500/20"
                    />
                </div>
            </div>
            <ul
                className="min-h-0 flex-1 divide-y divide-tinta/6 overflow-y-auto"
                aria-label="Alumnos"
            >
                {visibles.map((a) => {
                    const saldo = saldoDe(a);

                    return (
                        <li key={a.id}>
                            <button
                                type="button"
                                onClick={() => setAbierto(a.id)}
                                className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-salvia-100/70 focus-visible:bg-salvia-100 focus-visible:outline-none"
                            >
                                <Avatar alumno={a} />
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-[13px] font-semibold">
                                        {nombreCompleto(a)}
                                    </span>
                                    <span className="block truncate text-xs text-tinta/60">
                                        {a.matricula} · {a.grupo}
                                    </span>
                                </span>
                                {saldo > 0 ? (
                                    <Pildora tono="alerta">Adeudo</Pildora>
                                ) : (
                                    <Pildora tono="bien">Al corriente</Pildora>
                                )}
                            </button>
                        </li>
                    );
                })}
                {visibles.length === 0 && (
                    <li className="px-4 py-8 text-center text-[13px] text-tinta/60">
                        Ningún alumno coincide con «{busqueda}».
                    </li>
                )}
            </ul>

            <AnimatePresence>
                {alumno && (
                    <motion.div
                        key={alumno.id}
                        role="dialog"
                        aria-label={`Expediente de ${nombreCompleto(alumno)}`}
                        initial={{ x: '100%' }}
                        animate={{ x: 0 }}
                        exit={{ x: '100%' }}
                        transition={suave}
                        className="absolute inset-0 z-10 flex flex-col bg-white"
                    >
                        <div className="flex items-center gap-2 border-b border-tinta/8 px-2 py-2">
                            <button
                                type="button"
                                onClick={() => setAbierto(null)}
                                className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-[13px] font-medium text-bosque-700 hover:bg-salvia-100 focus-visible:outline-2 focus-visible:outline-laton-400"
                                autoFocus
                            >
                                <ChevronLeft
                                    aria-hidden="true"
                                    className="size-4"
                                />
                                Alumnos
                            </button>
                        </div>
                        <div className="min-h-0 flex-1 overflow-y-auto p-4">
                            <div className="flex items-center gap-3">
                                <Avatar alumno={alumno} grande />
                                <div className="min-w-0">
                                    <p className="font-display text-base leading-tight font-bold">
                                        {nombreCompleto(alumno)}
                                    </p>
                                    <p className="text-xs text-tinta/60">
                                        {alumno.matricula} · {alumno.grupo}
                                    </p>
                                </div>
                            </div>
                            <dl className="mt-4 grid grid-cols-2 gap-3 text-[13px]">
                                <div>
                                    <dt className="text-xs text-tinta/55">
                                        Tutor
                                    </dt>
                                    <dd className="font-medium">
                                        {alumno.tutor}{' '}
                                        <span className="text-tinta/55">
                                            ({alumno.parentesco.toLowerCase()})
                                        </span>
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-xs text-tinta/55">
                                        Saldo
                                    </dt>
                                    <dd className="font-display font-bold tabular-nums">
                                        {moneda.format(saldoDe(alumno))}
                                    </dd>
                                </div>
                            </dl>
                            <p className="mt-5 mb-2 text-xs font-semibold text-tinta/70">
                                Expediente digital
                            </p>
                            <ul className="space-y-1.5">
                                {alumno.documentos.map((d, i) => (
                                    <motion.li
                                        key={d.nombre}
                                        initial={{ opacity: 0, x: 8 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{
                                            delay: 0.08 + i * 0.04,
                                            duration: 0.2,
                                        }}
                                        className="flex items-start gap-2.5 rounded-md border border-tinta/8 px-2.5 py-2"
                                    >
                                        {d.estado === 'pendiente' ? (
                                            <CircleAlert
                                                aria-hidden="true"
                                                className="mt-0.5 size-4 shrink-0 text-[#9a6416]"
                                            />
                                        ) : d.estado === 'firmado' ? (
                                            <FileSignature
                                                aria-hidden="true"
                                                className="mt-0.5 size-4 shrink-0 text-bosque-600"
                                            />
                                        ) : (
                                            <Check
                                                aria-hidden="true"
                                                className="mt-0.5 size-4 shrink-0 text-bosque-600"
                                            />
                                        )}
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-[13px] font-medium">
                                                {d.nombre}
                                            </span>
                                            {d.detalle && (
                                                <span className="block text-xs text-tinta/55">
                                                    {d.detalle}
                                                </span>
                                            )}
                                        </span>
                                        <span className="sr-only">
                                            {d.estado === 'pendiente'
                                                ? 'Pendiente'
                                                : d.estado === 'firmado'
                                                  ? 'Firmado'
                                                  : 'Entregado'}
                                        </span>
                                    </motion.li>
                                ))}
                            </ul>
                        </div>
                        {onCobrar && saldoDe(alumno) > 0 && (
                            <div className="border-t border-tinta/8 p-3">
                                <button
                                    type="button"
                                    onClick={() => onCobrar(alumno.id)}
                                    className="h-9 w-full rounded-md bg-bosque-800 text-[13px] font-semibold text-papel hover:bg-bosque-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-laton-400"
                                >
                                    Registrar pago
                                </button>
                            </div>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

/* ------------------------------------------------------------------- Caja */

type Metodo = 'efectivo' | 'transferencia' | 'tarjeta';

export function VistaCaja({
    alumnos,
    alumnoId,
    onCambiarAlumno,
    onPagar,
}: {
    alumnos: AlumnoEjemplo[];
    alumnoId: number;
    onCambiarAlumno: (id: number) => void;
    onPagar: (alumnoId: number, cargos: string[]) => void;
}) {
    const alumno = alumnos.find((a) => a.id === alumnoId) ?? alumnos[0];
    const pendientes = alumno.cargos.filter((c) => !c.pagado);
    const [marcados, setMarcados] = useState<string[]>(() =>
        pendientes.map((c) => c.id),
    );
    const [metodo, setMetodo] = useState<Metodo>('transferencia');
    const [recibo, setRecibo] = useState<{
        folio: number;
        total: number;
    } | null>(null);
    const [folio, setFolio] = useState(1047);
    const idSelector = useId();
    const total = pendientes
        .filter((c) => marcados.includes(c.id))
        .reduce((t, c) => t + c.monto, 0);
    const conAdeudo = alumnos.filter(
        (a) => saldoDe(a) > 0 || a.id === alumno.id,
    );

    const cambiar = (id: number) => {
        const a = alumnos.find((x) => x.id === id);
        onCambiarAlumno(id);
        setRecibo(null);
        setMarcados(
            a ? a.cargos.filter((c) => !c.pagado).map((c) => c.id) : [],
        );
    };

    const alternar = (id: string) =>
        setMarcados((m) =>
            m.includes(id) ? m.filter((x) => x !== id) : [...m, id],
        );

    const registrar = () => {
        if (total <= 0) {
            return;
        }

        onPagar(alumno.id, marcados);
        setRecibo({ folio, total });
        setFolio((f) => f + 1);
        setMarcados([]);
    };

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="border-b border-tinta/8 p-3">
                <label
                    htmlFor={idSelector}
                    className="mb-1 block text-xs font-medium text-tinta/65"
                >
                    Alumno
                </label>
                <select
                    id={idSelector}
                    value={alumno.id}
                    onChange={(e) => cambiar(Number(e.target.value))}
                    className="h-9 w-full rounded-md border border-tinta/12 bg-papel px-2 text-[13px] font-medium outline-none focus-visible:border-bosque-500 focus-visible:ring-3 focus-visible:ring-bosque-500/20"
                >
                    {conAdeudo.map((a) => (
                        <option key={a.id} value={a.id}>
                            {nombreCompleto(a)} · {a.grupo}
                        </option>
                    ))}
                </select>
            </div>

            <div className="relative min-h-0 flex-1 overflow-y-auto p-3">
                <AnimatePresence mode="wait" initial={false}>
                    {recibo ? (
                        <motion.div
                            key="recibo"
                            initial={{ opacity: 0, scale: 0.97 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.22 }}
                            className="flex h-full flex-col items-center justify-center py-4 text-center"
                            role="status"
                        >
                            <motion.span
                                initial={{ scale: 0.4, rotate: -30 }}
                                animate={{ scale: 1, rotate: 0 }}
                                transition={{
                                    type: 'spring',
                                    stiffness: 380,
                                    damping: 18,
                                }}
                                className="grid size-12 place-items-center rounded-full bg-bosque-800 text-papel"
                            >
                                <Check aria-hidden="true" className="size-6" />
                            </motion.span>
                            <p className="mt-3 font-display text-lg font-bold">
                                Pago registrado
                            </p>
                            <p className="text-[13px] text-tinta/60">
                                Recibo con folio{' '}
                                <span className="font-semibold text-tinta tabular-nums">
                                    A-{recibo.folio}
                                </span>
                            </p>
                            <p className="mt-3 font-display text-3xl font-extrabold tracking-tight">
                                <CifraAnimada
                                    valor={recibo.total}
                                    formato="moneda"
                                />
                            </p>
                            <p className="mt-1 text-xs text-tinta/55">
                                El estado de cuenta ya está actualizado.
                            </p>
                            <button
                                type="button"
                                onClick={() => setRecibo(null)}
                                className="mt-4 h-8 rounded-md border border-tinta/12 px-3 text-[13px] font-medium hover:bg-salvia-100 focus-visible:outline-2 focus-visible:outline-laton-400"
                            >
                                Ver estado de cuenta
                            </button>
                        </motion.div>
                    ) : (
                        <motion.div
                            key="cargos"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.15 }}
                        >
                            <fieldset>
                                <legend className="mb-2 text-xs font-medium text-tinta/65">
                                    Cargos a pagar
                                </legend>
                                <ul className="space-y-1.5">
                                    {alumno.cargos.map((c) => (
                                        <li key={c.id}>
                                            <label
                                                className={cn(
                                                    'flex cursor-pointer items-center gap-2.5 rounded-md border px-2.5 py-2 transition-colors',
                                                    c.pagado
                                                        ? 'cursor-default border-transparent bg-salvia-100/60 text-tinta/50'
                                                        : marcados.includes(
                                                                c.id,
                                                            )
                                                          ? 'border-bosque-500/50 bg-salvia-100'
                                                          : 'border-tinta/10 hover:border-tinta/20',
                                                )}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={
                                                        c.pagado ||
                                                        marcados.includes(c.id)
                                                    }
                                                    disabled={c.pagado}
                                                    onChange={() =>
                                                        alternar(c.id)
                                                    }
                                                    className="size-4 accent-[#193F35]"
                                                />
                                                <span className="min-w-0 flex-1">
                                                    <span className="block truncate text-[13px] font-medium">
                                                        {c.concepto}
                                                    </span>
                                                    <span className="block text-xs text-tinta/55">
                                                        {c.pagado
                                                            ? 'Pagado'
                                                            : `Vence ${c.vence}`}
                                                    </span>
                                                </span>
                                                <span className="text-[13px] font-semibold tabular-nums">
                                                    {moneda.format(c.monto)}
                                                </span>
                                            </label>
                                        </li>
                                    ))}
                                    {alumno.cargos.length === 0 && (
                                        <li className="py-6 text-center text-[13px] text-tinta/60">
                                            Sin cargos pendientes.
                                        </li>
                                    )}
                                </ul>
                            </fieldset>
                            <div
                                className="mt-3"
                                role="radiogroup"
                                aria-label="Forma de pago"
                            >
                                <div className="grid grid-cols-3 gap-1 rounded-md bg-papel p-1">
                                    {(
                                        [
                                            'efectivo',
                                            'transferencia',
                                            'tarjeta',
                                        ] as Metodo[]
                                    ).map((m) => (
                                        <button
                                            key={m}
                                            type="button"
                                            role="radio"
                                            aria-checked={metodo === m}
                                            onClick={() => setMetodo(m)}
                                            className={cn(
                                                'relative h-7 rounded text-xs font-medium capitalize focus-visible:outline-2 focus-visible:outline-laton-400',
                                                metodo === m
                                                    ? 'text-bosque-800'
                                                    : 'text-tinta/55 hover:text-tinta',
                                            )}
                                        >
                                            {metodo === m && (
                                                <motion.span
                                                    layoutId="metodo-pago"
                                                    transition={suave}
                                                    className="absolute inset-0 rounded bg-white shadow-sm"
                                                />
                                            )}
                                            <span className="relative">
                                                {m}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {!recibo && (
                <div className="flex items-center gap-3 border-t border-tinta/8 p-3">
                    <div className="min-w-0 flex-1">
                        <p className="text-xs text-tinta/55">Total</p>
                        <p className="font-display text-xl leading-none font-extrabold tracking-tight">
                            <CifraAnimada valor={total} formato="moneda" />
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={registrar}
                        disabled={total <= 0}
                        className="h-9 rounded-md bg-bosque-800 px-4 text-[13px] font-semibold text-papel hover:bg-bosque-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-laton-400 disabled:opacity-40"
                    >
                        Registrar pago
                    </button>
                </div>
            )}
        </div>
    );
}

/* ------------------------------------------------------------- Calendario */

const nombresDia = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const nombresDiaLargos = [
    'lunes',
    'martes',
    'miércoles',
    'jueves',
    'viernes',
    'sábado',
    'domingo',
];
const colorEvento: Record<EventoEjemplo['tipo'], string> = {
    pago: 'bg-laton-400',
    evaluacion: 'bg-lago-500',
    evento: 'bg-bosque-500',
    suspension: 'bg-ladrillo-500',
};

export function VistaCalendario() {
    const hoy = useMemo(() => new Date(), []);
    const anio = hoy.getFullYear();
    const mes = hoy.getMonth();
    const diasDelMes = new Date(anio, mes + 1, 0).getDate();
    const desfase = (new Date(anio, mes, 1).getDay() + 6) % 7;
    const eventos = useMemo(() => eventosDelMes(diasDelMes), [diasDelMes]);
    const [dia, setDia] = useState(hoy.getDate());
    const nombreMes = new Intl.DateTimeFormat('es-MX', {
        month: 'long',
        year: 'numeric',
    }).format(hoy);
    const delDia = eventos.filter((e) => e.dia === dia);

    return (
        <div className="flex min-h-0 flex-1 flex-col p-3">
            <p className="mb-2 font-display text-sm font-bold first-letter:uppercase">
                {nombreMes}
            </p>
            <div
                className="grid grid-cols-7 gap-0.5 text-center"
                role="grid"
                aria-label={`Calendario de ${nombreMes}`}
            >
                {nombresDia.map((n, i) => (
                    <span
                        key={i}
                        className="pb-1 text-[11px] font-medium text-tinta/45"
                        aria-hidden="true"
                    >
                        {n}
                    </span>
                ))}
                {Array.from({ length: desfase }, (_, i) => (
                    <span key={`v${i}`} aria-hidden="true" />
                ))}
                {Array.from({ length: diasDelMes }, (_, i) => {
                    const n = i + 1;
                    const tipos = Array.from(
                        new Set(
                            eventos
                                .filter((e) => e.dia === n)
                                .map((e) => e.tipo),
                        ),
                    );
                    const esHoy = n === hoy.getDate();
                    const activo = n === dia;
                    const semana = nombresDiaLargos[(desfase + i) % 7];

                    return (
                        <button
                            key={n}
                            type="button"
                            onClick={() => setDia(n)}
                            aria-pressed={activo}
                            aria-label={`${semana} ${n}${tipos.length ? `, ${tipos.length} evento${tipos.length > 1 ? 's' : ''}` : ''}${esHoy ? ', hoy' : ''}`}
                            className={cn(
                                'relative flex h-8 flex-col items-center justify-center rounded-md text-xs tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-laton-400',
                                activo
                                    ? 'bg-bosque-800 font-semibold text-papel'
                                    : 'hover:bg-salvia-100',
                                esHoy &&
                                    !activo &&
                                    'font-bold text-bosque-800 ring-2 ring-laton-400 ring-inset',
                            )}
                        >
                            {n}
                            {tipos.length > 0 && (
                                <span
                                    className="absolute bottom-0.5 flex gap-0.5"
                                    aria-hidden="true"
                                >
                                    {tipos.map((t) => (
                                        <span
                                            key={t}
                                            className={cn(
                                                'size-1 rounded-full',
                                                colorEvento[t],
                                            )}
                                        />
                                    ))}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>
            <div
                className="mt-3 min-h-0 flex-1 border-t border-tinta/8 pt-3"
                aria-live="polite"
            >
                <AnimatePresence mode="wait" initial={false}>
                    <motion.ul
                        key={dia}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.16 }}
                        className="space-y-1.5"
                    >
                        {delDia.length === 0 ? (
                            <li className="text-[13px] text-tinta/55">
                                Sin eventos el día {dia}.
                            </li>
                        ) : (
                            delDia.map((e) => (
                                <li
                                    key={e.titulo}
                                    className="flex items-center gap-2 text-[13px]"
                                >
                                    <span
                                        aria-hidden="true"
                                        className={cn(
                                            'h-4 w-1 rounded-full',
                                            colorEvento[e.tipo],
                                        )}
                                    />
                                    {e.titulo}
                                </li>
                            ))
                        )}
                    </motion.ul>
                </AnimatePresence>
            </div>
        </div>
    );
}

/* ---------------------------------------------------- Demostración completa */

type Vista = 'alumnos' | 'caja' | 'calendario';

const vistas: { clave: Vista; etiqueta: string; icono: typeof Users }[] = [
    { clave: 'alumnos', etiqueta: 'Alumnos', icono: Users },
    { clave: 'caja', etiqueta: 'Caja', icono: Wallet },
    { clave: 'calendario', etiqueta: 'Calendario', icono: CalendarDays },
];

/**
 * Mini Aulora funcional para el hero: alumnos con expediente, caja con pago y
 * calendario. Todo es estado local con datos de ejemplo; nada se envía.
 */
export function DemoProducto({ className }: { className?: string }) {
    const [vista, setVista] = useState<Vista>('alumnos');
    const [alumnos, setAlumnos] = useState<AlumnoEjemplo[]>(alumnosEjemplo);
    const [alumnoCaja, setAlumnoCaja] = useState<number>(alumnosEjemplo[0].id);
    const [claveCaja, setClaveCaja] = useState(0);

    const pagar = (alumnoId: number, cargos: string[]) => {
        setAlumnos((lista) =>
            lista.map((a) =>
                a.id === alumnoId
                    ? {
                          ...a,
                          cargos: a.cargos.map((c) =>
                              cargos.includes(c.id)
                                  ? { ...c, pagado: true }
                                  : c,
                          ),
                      }
                    : a,
            ),
        );
    };

    const cobrar = (id: number) => {
        setAlumnoCaja(id);
        setClaveCaja((k) => k + 1);
        setVista('caja');
    };

    return (
        <Ventana className={cn('h-[460px] sm:h-[480px]', className)}>
            <LayoutGroup id="demo-producto">
                <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
                    <nav
                        aria-label="Secciones de la demostración"
                        className="shrink-0 border-b border-tinta/8 bg-bosque-800 sm:w-36 sm:border-r sm:border-b-0"
                    >
                        <ul className="flex sm:flex-col sm:gap-0.5 sm:p-2">
                            {vistas.map(({ clave, etiqueta, icono: Icono }) => {
                                const activa = vista === clave;

                                return (
                                    <li
                                        key={clave}
                                        className="flex-1 sm:flex-none"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => setVista(clave)}
                                            aria-current={
                                                activa ? 'page' : undefined
                                            }
                                            className={cn(
                                                'relative flex h-11 w-full items-center justify-center gap-2 px-3 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-laton-400 sm:h-9 sm:justify-start sm:rounded-md',
                                                activa
                                                    ? 'text-white'
                                                    : 'text-[#d5e3da]/75 hover:text-white',
                                            )}
                                        >
                                            {activa && (
                                                <motion.span
                                                    layoutId="indicador-demo"
                                                    transition={suave}
                                                    className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-laton-400 sm:inset-x-auto sm:inset-y-1.5 sm:left-0 sm:h-auto sm:w-[3px]"
                                                />
                                            )}
                                            <Icono
                                                aria-hidden="true"
                                                className="size-4"
                                            />
                                            {etiqueta}
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    </nav>
                    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                        <AnimatePresence mode="wait" initial={false}>
                            <motion.div
                                key={
                                    vista === 'caja'
                                        ? `caja-${claveCaja}`
                                        : vista
                                }
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -4 }}
                                transition={{ duration: 0.18 }}
                                className="flex min-h-0 flex-1 flex-col"
                            >
                                {vista === 'alumnos' && (
                                    <VistaAlumnos
                                        alumnos={alumnos}
                                        onCobrar={cobrar}
                                    />
                                )}
                                {vista === 'caja' && (
                                    <VistaCaja
                                        alumnos={alumnos}
                                        alumnoId={alumnoCaja}
                                        onCambiarAlumno={setAlumnoCaja}
                                        onPagar={pagar}
                                    />
                                )}
                                {vista === 'calendario' && <VistaCalendario />}
                            </motion.div>
                        </AnimatePresence>
                    </div>
                </div>
            </LayoutGroup>
        </Ventana>
    );
}
