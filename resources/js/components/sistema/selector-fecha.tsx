import type { CalendarDate, DateValue } from '@internationalized/date';
import {
    getLocalTimeZone,
    parseDate,
    startOfMonth,
    endOfMonth,
    today,
} from '@internationalized/date';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import {
    Button,
    Calendar,
    CalendarCell,
    CalendarGrid,
    CalendarGridBody,
    CalendarGridHeader,
    CalendarHeaderCell,
    DateInput,
    DatePicker,
    DateRangePicker,
    DateSegment,
    Dialog,
    Group,
    Heading,
    Popover,
    RangeCalendar,
} from 'react-aria-components';
import { cn } from '@/lib/utils';

/*
 * Fechas con localización mexicana (dd/mm/aaaa, semana inicia en lunes). Los
 * valores entran y salen como 'AAAA-MM-DD' para que viajen igual al backend.
 */

function aFecha(valor: string | null | undefined): CalendarDate | null {
    if (!valor) {
        return null;
    }

    try {
        return parseDate(valor.slice(0, 10));
    } catch {
        return null;
    }
}

const claseGrupo =
    'flex h-9 w-full items-center rounded-md border border-input bg-surface pl-3 text-sm shadow-xs transition-[border-color,box-shadow] hover:border-border-strong data-[focus-within]:border-ring data-[focus-within]:ring-[3px] data-[focus-within]:ring-ring/20 data-[invalid]:border-danger data-[disabled]:opacity-60';

const claseSegmento =
    'rounded-[3px] px-[1px] tabular-nums outline-none caret-transparent data-[placeholder]:text-muted-foreground/70 data-[type=literal]:px-0 data-[type=literal]:text-muted-foreground data-[focused]:bg-primary data-[focused]:text-primary-foreground';

const clasePopover =
    'rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-lg outline-none data-[entering]:animate-in data-[entering]:fade-in-0 data-[entering]:zoom-in-[0.98] data-[exiting]:animate-out data-[exiting]:fade-out-0';

const MESES = [
    'ene',
    'feb',
    'mar',
    'abr',
    'may',
    'jun',
    'jul',
    'ago',
    'sep',
    'oct',
    'nov',
    'dic',
];

/** Clase de cada día: hoy con anillo de latón, fines de semana atenuados. */
const claseCelda = cn(
    'relative grid size-9 cursor-default place-items-center rounded-md text-sm tabular-nums transition-colors outline-none',
    'data-[focus-visible]:ring-2 data-[focus-visible]:ring-ring data-[hovered]:bg-accent data-[outside-month]:invisible',
    'data-[disabled]:text-muted-foreground/40 data-[unavailable]:text-muted-foreground/40 data-[unavailable]:line-through',
    'data-[selected]:bg-primary data-[selected]:font-semibold data-[selected]:text-primary-foreground',
);

function EncabezadoCalendario({ alTitulo }: { alTitulo?: () => void }) {
    return (
        <header className="mb-2 flex items-center justify-between gap-2">
            <Button
                slot="previous"
                className="grid size-8 place-items-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground data-[focus-visible]:ring-2 data-[focus-visible]:ring-ring"
            >
                <ChevronLeft className="size-4" aria-hidden="true" />
            </Button>
            {alTitulo ? (
                <button
                    type="button"
                    onClick={alTitulo}
                    className="rounded-md px-2 py-1 font-display text-sm font-semibold capitalize hover:bg-accent"
                    title="Elegir mes y año"
                >
                    <Heading />
                </button>
            ) : (
                <Heading className="font-display text-sm font-semibold capitalize" />
            )}
            <Button
                slot="next"
                className="grid size-8 place-items-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground data-[focus-visible]:ring-2 data-[focus-visible]:ring-ring"
            >
                <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
        </header>
    );
}

function Rejilla({ marcas }: { marcas?: Set<string> }) {
    const hoy = today(getLocalTimeZone()).toString();

    return (
        <CalendarGrid
            weekdayStyle="short"
            className="border-separate border-spacing-0.5"
        >
            <CalendarGridHeader>
                {(dia) => (
                    <CalendarHeaderCell className="pb-1 text-2xs font-medium text-muted-foreground uppercase">
                        {dia.replace('.', '')}
                    </CalendarHeaderCell>
                )}
            </CalendarGridHeader>
            <CalendarGridBody>
                {(fecha) => {
                    const clave = fecha.toString();
                    const finDeSemana = [6, 0].includes(
                        new Date(
                            fecha.year,
                            fecha.month - 1,
                            fecha.day,
                        ).getDay(),
                    );

                    return (
                        <CalendarCell
                            date={fecha}
                            className={cn(
                                claseCelda,
                                finDeSemana && 'text-muted-foreground',
                                clave === hoy && 'ring-1 ring-brass ring-inset',
                            )}
                        >
                            {({ formattedDate }) => (
                                <>
                                    {formattedDate}
                                    {marcas?.has(clave) && (
                                        <span
                                            aria-hidden="true"
                                            className="absolute bottom-1 size-1 rounded-full bg-brass"
                                        />
                                    )}
                                </>
                            )}
                        </CalendarCell>
                    );
                }}
            </CalendarGridBody>
        </CalendarGrid>
    );
}

/**
 * Vista para saltar rápido de mes y año (fechas de nacimiento, ciclos pasados).
 */
function SelectorMesAnio({
    visible,
    alElegir,
    anioMin,
    anioMax,
}: {
    visible: CalendarDate;
    alElegir: (fecha: CalendarDate) => void;
    anioMin: number;
    anioMax: number;
}) {
    const [anio, setAnio] = useState(visible.year);
    const anios = Array.from(
        { length: anioMax - anioMin + 1 },
        (_, i) => anioMax - i,
    );

    return (
        <div className="grid w-[17.5rem] grid-cols-[5.5rem_1fr] gap-3">
            <ul
                aria-label="Año"
                className="scroll-fino max-h-64 overflow-auto pr-1"
            >
                {anios.map((a) => (
                    <li key={a}>
                        <button
                            type="button"
                            onClick={() => setAnio(a)}
                            ref={(el) => {
                                if (a === anio && el) {
                                    el.scrollIntoView({ block: 'center' });
                                }
                            }}
                            className={cn(
                                'w-full rounded-md px-2 py-1.5 text-left text-sm tabular-nums hover:bg-accent',
                                a === anio &&
                                    'bg-secondary font-semibold text-secondary-foreground',
                            )}
                        >
                            {a}
                        </button>
                    </li>
                ))}
            </ul>
            <div className="grid grid-cols-3 content-start gap-1.5">
                {MESES.map((mes, i) => (
                    <button
                        key={mes}
                        type="button"
                        onClick={() =>
                            alElegir(
                                visible.set({
                                    year: anio,
                                    month: i + 1,
                                    day: 1,
                                }),
                            )
                        }
                        className={cn(
                            'rounded-md py-2 text-sm capitalize hover:bg-accent',
                            visible.month === i + 1 &&
                                visible.year === anio &&
                                'bg-primary text-primary-foreground hover:bg-primary',
                        )}
                    >
                        {mes}
                    </button>
                ))}
            </div>
        </div>
    );
}

/**
 * Selector de fecha: se escribe directo (dd/mm/aaaa) o se elige en el
 * calendario. `marcas` resalta días con eventos (p. ej. vencimientos).
 */
export function SelectorFecha({
    valor,
    alCambiar,
    id,
    minimo,
    maximo,
    marcas,
    deshabilitado,
    invalido,
    className,
    'aria-label': ariaLabel,
    'aria-describedby': ariaDescribedBy,
}: {
    valor: string | null;
    alCambiar: (valor: string | null) => void;
    id?: string;
    minimo?: string;
    maximo?: string;
    marcas?: string[];
    deshabilitado?: boolean;
    invalido?: boolean;
    className?: string;
    'aria-label'?: string;
    'aria-describedby'?: string;
}) {
    const fecha = aFecha(valor);
    const [vista, setVista] = useState<'dias' | 'meses'>('dias');
    const [enfocada, setEnfocada] = useState<CalendarDate>(
        fecha ?? today(getLocalTimeZone()),
    );
    const min = aFecha(minimo);
    const max = aFecha(maximo);

    return (
        <DatePicker
            id={id}
            aria-label={ariaLabel}
            aria-describedby={ariaDescribedBy}
            value={fecha}
            onChange={(v: DateValue | null) =>
                alCambiar(v ? v.toString() : null)
            }
            minValue={min ?? undefined}
            maxValue={max ?? undefined}
            isDisabled={deshabilitado}
            isInvalid={invalido}
            onOpenChange={(abierto) => abierto && setVista('dias')}
            className={cn('w-full', className)}
        >
            <Group className={claseGrupo}>
                <DateInput className="flex flex-1">
                    {(segmento) => (
                        <DateSegment
                            segment={segmento}
                            className={claseSegmento}
                        />
                    )}
                </DateInput>
                <Button className="grid h-full w-9 place-items-center rounded-r-md text-muted-foreground outline-none hover:text-foreground data-[focus-visible]:ring-2 data-[focus-visible]:ring-ring">
                    <CalendarDays className="size-4" aria-hidden="true" />
                </Button>
            </Group>
            <Popover
                offset={6}
                placement="bottom start"
                className={clasePopover}
            >
                <Dialog className="outline-none">
                    {vista === 'meses' ? (
                        <SelectorMesAnio
                            visible={enfocada}
                            anioMin={
                                min?.year ?? today(getLocalTimeZone()).year - 90
                            }
                            anioMax={
                                max?.year ?? today(getLocalTimeZone()).year + 5
                            }
                            alElegir={(f) => {
                                setEnfocada(f);
                                setVista('dias');
                            }}
                        />
                    ) : (
                        <Calendar
                            focusedValue={enfocada}
                            onFocusChange={setEnfocada}
                            className="w-fit"
                        >
                            <EncabezadoCalendario
                                alTitulo={() => setVista('meses')}
                            />
                            <Rejilla
                                marcas={marcas ? new Set(marcas) : undefined}
                            />
                        </Calendar>
                    )}
                </Dialog>
            </Popover>
        </DatePicker>
    );
}

export type RangoFechas = { desde: string; hasta: string };

/**
 * Rango de fechas con atajos (este mes, mes anterior, ciclo escolar…).
 */
export function SelectorRangoFechas({
    valor,
    alCambiar,
    atajos,
    id,
    className,
    'aria-label': ariaLabel,
}: {
    valor: RangoFechas | null;
    alCambiar: (valor: RangoFechas | null) => void;
    atajos?: { etiqueta: string; rango: RangoFechas }[];
    id?: string;
    className?: string;
    'aria-label'?: string;
}) {
    const hoy = today(getLocalTimeZone());
    const mesAnterior = hoy.subtract({ months: 1 });
    const listaAtajos = atajos ?? [
        {
            etiqueta: 'Este mes',
            rango: {
                desde: startOfMonth(hoy).toString(),
                hasta: endOfMonth(hoy).toString(),
            },
        },
        {
            etiqueta: 'Mes anterior',
            rango: {
                desde: startOfMonth(mesAnterior).toString(),
                hasta: endOfMonth(mesAnterior).toString(),
            },
        },
        {
            etiqueta: 'Últimos 30 días',
            rango: {
                desde: hoy.subtract({ days: 29 }).toString(),
                hasta: hoy.toString(),
            },
        },
        {
            etiqueta: 'Este año',
            rango: {
                desde: hoy.set({ month: 1, day: 1 }).toString(),
                hasta: hoy.set({ month: 12, day: 31 }).toString(),
            },
        },
    ];
    const rango = valor
        ? { start: aFecha(valor.desde)!, end: aFecha(valor.hasta)! }
        : null;

    return (
        <DateRangePicker
            id={id}
            aria-label={ariaLabel}
            value={rango}
            onChange={(v) =>
                alCambiar(
                    v
                        ? { desde: v.start.toString(), hasta: v.end.toString() }
                        : null,
                )
            }
            className={cn('w-full', className)}
        >
            <Group className={claseGrupo}>
                <DateInput slot="start" className="flex">
                    {(segmento) => (
                        <DateSegment
                            segment={segmento}
                            className={claseSegmento}
                        />
                    )}
                </DateInput>
                <span
                    aria-hidden="true"
                    className="px-1.5 text-muted-foreground"
                >
                    –
                </span>
                <DateInput slot="end" className="flex flex-1">
                    {(segmento) => (
                        <DateSegment
                            segment={segmento}
                            className={claseSegmento}
                        />
                    )}
                </DateInput>
                <Button className="grid h-full w-9 place-items-center rounded-r-md text-muted-foreground outline-none hover:text-foreground">
                    <CalendarDays className="size-4" aria-hidden="true" />
                </Button>
            </Group>
            <Popover
                offset={6}
                placement="bottom start"
                className={clasePopover}
            >
                <Dialog className="flex gap-3 outline-none">
                    <ul className="hidden w-36 shrink-0 flex-col gap-0.5 border-r border-border pr-3 sm:flex">
                        {listaAtajos.map((atajo) => (
                            <li key={atajo.etiqueta}>
                                <Button
                                    slot={null}
                                    onPress={() => alCambiar(atajo.rango)}
                                    className="w-full rounded-md px-2 py-1.5 text-left text-sm outline-none hover:bg-accent data-[focus-visible]:ring-2 data-[focus-visible]:ring-ring"
                                >
                                    {atajo.etiqueta}
                                </Button>
                            </li>
                        ))}
                    </ul>
                    <RangeCalendar className="w-fit">
                        <EncabezadoCalendario />
                        <CalendarGrid
                            weekdayStyle="short"
                            className="border-separate border-spacing-y-0.5"
                        >
                            <CalendarGridHeader>
                                {(dia) => (
                                    <CalendarHeaderCell className="pb-1 text-2xs font-medium text-muted-foreground uppercase">
                                        {dia.replace('.', '')}
                                    </CalendarHeaderCell>
                                )}
                            </CalendarGridHeader>
                            <CalendarGridBody>
                                {(fecha) => (
                                    <CalendarCell
                                        date={fecha}
                                        className={cn(
                                            'grid size-9 cursor-default place-items-center text-sm tabular-nums outline-none',
                                            'data-[focus-visible]:ring-2 data-[focus-visible]:ring-ring data-[hovered]:bg-accent data-[outside-month]:invisible',
                                            'data-[selected]:bg-secondary data-[selected]:text-secondary-foreground',
                                            'data-[selection-start]:rounded-l-md data-[selection-start]:bg-primary data-[selection-start]:text-primary-foreground',
                                            'data-[selection-end]:rounded-r-md data-[selection-end]:bg-primary data-[selection-end]:text-primary-foreground',
                                            'rounded-none [&:not([data-selected])]:rounded-md',
                                        )}
                                    />
                                )}
                            </CalendarGridBody>
                        </CalendarGrid>
                    </RangeCalendar>
                </Dialog>
            </Popover>
        </DateRangePicker>
    );
}
