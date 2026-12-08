import { router, useForm } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import {
    ArrowLeftRight,
    Ban,
    Banknote,
    CalendarCheck2,
    CreditCard,
    FileText,
    HandCoins,
    Landmark,
    LoaderCircle,
    ReceiptText,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import SuscripcionController from '@/actions/App/Http/Controllers/Plataforma/SuscripcionController';
import { avisarError } from '@/components/administracion/errores';
import {
    EstadoSuscripcion,
    textoDias,
} from '@/components/plataforma/estado-suscripcion';
import type { ResumenSuscripcion } from '@/components/plataforma/estado-suscripcion';
import { Campo, claseControl } from '@/components/sistema/campo';
import { CampoMoneda } from '@/components/sistema/campo-numero';
import { Confirmar } from '@/components/sistema/confirmar';
import { SelectorFecha } from '@/components/sistema/selector-fecha';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { formatoFecha, formatoMoneda } from '@/lib/formato';
import { cn } from '@/lib/utils';

export type PagoSuscripcion = {
    id: number;
    monto: number;
    metodo: string;
    metodo_etiqueta: string;
    fecha_pago: string;
    meses: number;
    periodo_inicio: string;
    periodo_fin: string;
    referencia: string | null;
    notas: string | null;
    registrado_por: string | null;
    cancelado_en: string | null;
    cancelado_por: string | null;
    motivo_cancelacion: string | null;
};

type MetodoOpcion = { valor: string; etiqueta: string };

const ICONOS_METODO: Record<string, LucideIcon> = {
    efectivo: Banknote,
    transferencia: ArrowLeftRight,
    tarjeta: CreditCard,
    tarjeta_credito: CreditCard,
    tarjeta_debito: CreditCard,
    deposito: Landmark,
    cheque: FileText,
};

const MESES = [1, 3, 6, 12] as const;

const TONO_TARJETA: Record<ResumenSuscripcion['estado'], string> = {
    al_corriente: 'text-success',
    por_vencer: 'text-warning',
    vencida: 'text-danger',
    sin_pagos: 'text-muted-foreground',
};

function hoyISO(): string {
    const d = new Date();

    return aISO(d);
}

function aISO(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function deISO(valor: string): Date {
    const [a, m, d] = valor.split('-').map(Number);

    return new Date(a, m - 1, d);
}

/** Igual que el servidor: suma meses sin desbordar al mes siguiente. */
function sumarMeses(fecha: Date, meses: number): Date {
    const destino = new Date(fecha.getFullYear(), fecha.getMonth() + meses, 1);
    const ultimo = new Date(
        destino.getFullYear(),
        destino.getMonth() + 1,
        0,
    ).getDate();
    destino.setDate(Math.min(fecha.getDate(), ultimo));

    return destino;
}

/** Periodo que cubriría el pago (misma regla que App\Services\Plataforma\Suscripciones). */
function calcularPeriodo(
    vigenteHasta: string | null,
    fechaPago: string,
    meses: number,
): [string, string] {
    const pago = deISO(fechaPago);
    let inicio = pago;

    if (vigenteHasta) {
        const vigencia = deISO(vigenteHasta);

        if (vigencia >= pago) {
            inicio = new Date(vigencia);
            inicio.setDate(inicio.getDate() + 1);
        }
    }

    const fin = sumarMeses(inicio, meses);
    fin.setDate(fin.getDate() - 1);

    return [aISO(inicio), aISO(fin)];
}

/**
 * Suscripción de la institución: estado, vigencia, registro de pagos
 * manuales e historial con cancelación (nunca se borran).
 */
export function SuscripcionInstitucion({
    institucionId,
    suscripcion,
    pagos,
    metodos,
}: {
    institucionId: number;
    suscripcion: ResumenSuscripcion;
    pagos: PagoSuscripcion[];
    metodos: MetodoOpcion[];
}) {
    const [registrar, setRegistrar] = useState(false);
    const [cancelar, setCancelar] = useState<PagoSuscripcion | null>(null);
    const [motivo, setMotivo] = useState('');
    const [errorMotivo, setErrorMotivo] = useState<string | undefined>();
    const [procesando, setProcesando] = useState(false);

    const confirmarCancelacion = () => {
        if (!cancelar) {
            return;
        }

        router.patch(
            SuscripcionController.cancelar.url({
                institucion: institucionId,
                pago: cancelar.id,
            }),
            { motivo },
            {
                preserveScroll: true,
                onStart: () => setProcesando(true),
                onFinish: () => setProcesando(false),
                onSuccess: () => {
                    setCancelar(null);
                    setMotivo('');
                },
                onError: (e) =>
                    e.motivo ? setErrorMotivo(e.motivo) : avisarError(e),
            },
        );
    };

    const vigentes = pagos.filter((p) => !p.cancelado_en);

    return (
        <section
            className="rounded-xl border border-border bg-surface shadow-xs"
            aria-labelledby="suscripcion-titulo"
        >
            <div className="flex flex-wrap items-center gap-4 px-5 py-4">
                <span
                    className={cn(
                        'grid size-12 shrink-0 place-items-center rounded-xl bg-muted',
                        TONO_TARJETA[suscripcion.estado],
                        suscripcion.estado === 'al_corriente' &&
                            'bg-success-soft',
                        suscripcion.estado === 'por_vencer' &&
                            'bg-warning-soft',
                        suscripcion.estado === 'vencida' && 'bg-danger-soft',
                    )}
                >
                    <CalendarCheck2 className="size-6" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                    <h2
                        id="suscripcion-titulo"
                        className="flex flex-wrap items-center gap-2 font-display text-[15px] font-bold"
                    >
                        Suscripción
                        <EstadoSuscripcion
                            suscripcion={suscripcion}
                            conFecha={false}
                        />
                    </h2>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                        {suscripcion.vigente_hasta ? (
                            <>
                                Pagada hasta el{' '}
                                <strong className="font-semibold text-foreground">
                                    {formatoFecha(
                                        suscripcion.vigente_hasta,
                                        'larga',
                                    )}
                                </strong>
                                {suscripcion.estado !== 'al_corriente' &&
                                    ` · ${textoDias(suscripcion.dias)}`}
                            </>
                        ) : (
                            'Aún no hay pagos registrados.'
                        )}
                    </p>
                </div>
                <Button size="lg" onClick={() => setRegistrar(true)}>
                    <HandCoins aria-hidden="true" /> Registrar pago
                </Button>
            </div>

            <div className="border-t border-border">
                <h3 className="flex items-center gap-2 px-5 pt-3.5 pb-2 text-[13px] font-semibold text-muted-foreground">
                    <ReceiptText className="size-4" aria-hidden="true" />
                    Pagos{' '}
                    <span className="cifras font-normal">
                        {vigentes.length}
                    </span>
                </h3>
                {pagos.length === 0 ? (
                    <p className="px-5 pb-4 text-sm text-muted-foreground">
                        Cuando te paguen en efectivo o por transferencia,
                        regístralo aquí: la vigencia se extiende sola.
                    </p>
                ) : (
                    <ul className="scroll-fino max-h-80 divide-y divide-border overflow-y-auto">
                        {pagos.map((p) => {
                            const Icono = ICONOS_METODO[p.metodo] ?? Banknote;
                            const cancelado = p.cancelado_en !== null;

                            return (
                                <li
                                    key={p.id}
                                    className="flex items-center gap-3 px-5 py-2.5"
                                >
                                    <span
                                        className={cn(
                                            'grid size-9 shrink-0 place-items-center rounded-md bg-secondary text-primary',
                                            cancelado &&
                                                'bg-muted text-muted-foreground',
                                        )}
                                        title={p.metodo_etiqueta}
                                    >
                                        <Icono
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="flex flex-wrap items-baseline gap-x-2">
                                            <span
                                                className={cn(
                                                    'cifras text-sm font-semibold',
                                                    cancelado &&
                                                        'text-muted-foreground line-through',
                                                )}
                                            >
                                                {formatoMoneda(p.monto)}
                                            </span>
                                            <span className="text-xs text-muted-foreground">
                                                {p.metodo_etiqueta} · {p.meses}{' '}
                                                {p.meses === 1
                                                    ? 'mes'
                                                    : 'meses'}
                                                {p.referencia &&
                                                    ` · ${p.referencia}`}
                                            </span>
                                        </span>
                                        <span className="block truncate text-xs text-muted-foreground">
                                            {cancelado ? (
                                                <span className="text-danger">
                                                    Cancelado:{' '}
                                                    {p.motivo_cancelacion}
                                                </span>
                                            ) : (
                                                <>
                                                    {formatoFecha(
                                                        p.periodo_inicio,
                                                    )}{' '}
                                                    →{' '}
                                                    {formatoFecha(
                                                        p.periodo_fin,
                                                    )}
                                                    {' · pagó '}
                                                    {formatoFecha(p.fecha_pago)}
                                                    {p.registrado_por &&
                                                        ` · ${p.registrado_por}`}
                                                </>
                                            )}
                                        </span>
                                    </span>
                                    {!cancelado && (
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="text-muted-foreground hover:bg-danger-soft hover:text-danger"
                                            aria-label={`Cancelar pago de ${formatoMoneda(p.monto)}`}
                                            title="Cancelar pago"
                                            onClick={() => {
                                                setErrorMotivo(undefined);
                                                setCancelar(p);
                                            }}
                                        >
                                            <Ban aria-hidden="true" />
                                        </Button>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>

            <RegistrarPago
                abierto={registrar}
                alCambiar={setRegistrar}
                institucionId={institucionId}
                vigenteHasta={suscripcion.vigente_hasta}
                metodos={metodos}
            />

            <Confirmar
                abierto={cancelar !== null}
                alCambiar={(v) => !v && setCancelar(null)}
                titulo="Cancelar pago"
                descripcion={
                    cancelar
                        ? `${formatoMoneda(cancelar.monto)} en ${cancelar.metodo_etiqueta.toLowerCase()}. El pago queda en el historial como cancelado y la vigencia se recalcula.`
                        : undefined
                }
                accion="Cancelar pago"
                peligro
                procesando={procesando}
                alConfirmar={confirmarCancelacion}
            >
                <Campo etiqueta="Motivo" requerido error={errorMotivo}>
                    {(p) => (
                        <textarea
                            {...p}
                            rows={3}
                            className={cn(claseControl, 'h-auto py-2')}
                            value={motivo}
                            onChange={(e) => setMotivo(e.target.value)}
                            maxLength={300}
                        />
                    )}
                </Campo>
            </Confirmar>
        </section>
    );
}

type DatosPago = {
    monto: number | null;
    metodo: string;
    meses: number;
    fecha_pago: string | null;
    referencia: string;
    notas: string;
};

function RegistrarPago({
    abierto,
    alCambiar,
    institucionId,
    vigenteHasta,
    metodos,
}: {
    abierto: boolean;
    alCambiar: (v: boolean) => void;
    institucionId: number;
    vigenteHasta: string | null;
    metodos: MetodoOpcion[];
}) {
    const form = useForm<DatosPago>({
        monto: null,
        metodo: 'efectivo',
        meses: 1,
        fecha_pago: hoyISO(),
        referencia: '',
        notas: '',
    });

    useEffect(() => {
        if (abierto) {
            form.clearErrors();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [abierto]);

    const [inicio, fin] = calcularPeriodo(
        vigenteHasta,
        form.data.fecha_pago ?? hoyISO(),
        form.data.meses,
    );

    const guardar = () =>
        form.submit(SuscripcionController.store(institucionId), {
            preserveScroll: true,
            onSuccess: () => {
                form.reset();
                alCambiar(false);
            },
        });

    return (
        <Dialog open={abierto} onOpenChange={alCambiar}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>Registrar pago</DialogTitle>
                    <DialogDescription>
                        La vigencia se extiende automáticamente.
                    </DialogDescription>
                </DialogHeader>

                <form
                    className="grid gap-5"
                    onSubmit={(e) => {
                        e.preventDefault();
                        guardar();
                    }}
                >
                    <Campo etiqueta="Monto" requerido error={form.errors.monto}>
                        {(p) => (
                            <CampoMoneda
                                id={p.id}
                                aria-describedby={p['aria-describedby']}
                                valor={form.data.monto}
                                alCambiar={(v) => form.setData('monto', v)}
                                invalido={!!form.errors.monto}
                                className="[&_input]:h-11 [&_input]:text-lg [&_input]:font-semibold"
                            />
                        )}
                    </Campo>

                    <fieldset>
                        <legend className="mb-1.5 text-[13px] font-medium">
                            Método
                        </legend>
                        <div
                            role="radiogroup"
                            aria-label="Método de pago"
                            className="grid grid-cols-3 gap-2 sm:grid-cols-5"
                        >
                            {metodos.map((m) => {
                                const Icono =
                                    ICONOS_METODO[m.valor] ?? Banknote;
                                const activo = form.data.metodo === m.valor;

                                return (
                                    <button
                                        key={m.valor}
                                        type="button"
                                        role="radio"
                                        aria-checked={activo}
                                        onClick={() =>
                                            form.setData('metodo', m.valor)
                                        }
                                        className={cn(
                                            'flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-lg border px-1 py-2 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                                            activo
                                                ? 'border-primary bg-secondary text-primary'
                                                : 'border-border text-muted-foreground hover:border-border-strong hover:bg-accent hover:text-foreground',
                                        )}
                                    >
                                        <Icono
                                            className="size-5"
                                            aria-hidden="true"
                                        />
                                        {m.etiqueta.replace(' bancario', '')}
                                    </button>
                                );
                            })}
                        </div>
                        {form.errors.metodo && (
                            <p className="mt-1 text-xs font-medium text-danger">
                                {form.errors.metodo}
                            </p>
                        )}
                    </fieldset>

                    <fieldset>
                        <legend className="mb-1.5 text-[13px] font-medium">
                            Meses que cubre
                        </legend>
                        <div
                            role="radiogroup"
                            aria-label="Meses que cubre"
                            className="grid grid-cols-4 gap-2"
                        >
                            {MESES.map((n) => {
                                const activo = form.data.meses === n;

                                return (
                                    <button
                                        key={n}
                                        type="button"
                                        role="radio"
                                        aria-checked={activo}
                                        onClick={() => form.setData('meses', n)}
                                        className={cn(
                                            'flex h-14 flex-col items-center justify-center rounded-lg border transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                                            activo
                                                ? 'border-primary bg-primary text-primary-foreground'
                                                : 'border-border hover:border-border-strong hover:bg-accent',
                                        )}
                                    >
                                        <span className="cifras font-display text-lg leading-none font-bold">
                                            {n}
                                        </span>
                                        <span
                                            className={cn(
                                                'text-2xs',
                                                activo
                                                    ? 'text-primary-foreground/80'
                                                    : 'text-muted-foreground',
                                            )}
                                        >
                                            {n === 1 ? 'mes' : 'meses'}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                        {form.errors.meses && (
                            <p className="mt-1 text-xs font-medium text-danger">
                                {form.errors.meses}
                            </p>
                        )}
                    </fieldset>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <Campo
                            etiqueta="Fecha de pago"
                            error={form.errors.fecha_pago}
                        >
                            {(p) => (
                                <SelectorFecha
                                    id={p.id}
                                    valor={form.data.fecha_pago}
                                    maximo={hoyISO()}
                                    alCambiar={(v) =>
                                        form.setData('fecha_pago', v)
                                    }
                                />
                            )}
                        </Campo>
                        <Campo
                            etiqueta="Referencia"
                            error={form.errors.referencia}
                        >
                            {(p) => (
                                <input
                                    {...p}
                                    className={claseControl}
                                    value={form.data.referencia}
                                    onChange={(e) =>
                                        form.setData(
                                            'referencia',
                                            e.target.value,
                                        )
                                    }
                                    placeholder={
                                        form.data.metodo === 'efectivo'
                                            ? 'Recibo, opcional'
                                            : 'Folio o rastreo'
                                    }
                                    maxLength={120}
                                />
                            )}
                        </Campo>
                    </div>

                    <p className="flex items-center gap-2.5 rounded-lg bg-success-soft px-3.5 py-2.5 text-sm text-success">
                        <CalendarCheck2
                            className="size-4 shrink-0"
                            aria-hidden="true"
                        />
                        <span>
                            Cubre del{' '}
                            <strong className="font-semibold">
                                {formatoFecha(inicio)}
                            </strong>{' '}
                            al{' '}
                            <strong className="font-semibold">
                                {formatoFecha(fin)}
                            </strong>
                        </span>
                    </p>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => alCambiar(false)}
                            disabled={form.processing}
                        >
                            Volver
                        </Button>
                        <Button
                            type="submit"
                            size="lg"
                            disabled={form.processing}
                        >
                            {form.processing ? (
                                <LoaderCircle
                                    className="animate-spin"
                                    aria-hidden="true"
                                />
                            ) : (
                                <HandCoins aria-hidden="true" />
                            )}
                            Registrar pago
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
