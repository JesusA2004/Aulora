import NumberFlow from '@number-flow/react';
import {
    ArrowLeftRight,
    Banknote,
    CreditCard,
    LoaderCircle,
    Plus,
    Split,
    Trash2,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Campo, claseControl } from '@/components/sistema/campo';
import { CampoMoneda } from '@/components/sistema/campo-numero';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { formatoMoneda } from '@/lib/formato';
import { cn } from '@/lib/utils';
import { dePesos } from './api';

export type PagoCaptura = {
    metodo: string;
    monto: string;
    referencia: string | null;
};

type Modo =
    | 'efectivo'
    | 'tarjeta_debito'
    | 'tarjeta_credito'
    | 'transferencia'
    | 'mixto';

const MODOS: { valor: Modo; etiqueta: string; icono: LucideIcon }[] = [
    { valor: 'efectivo', etiqueta: 'Efectivo', icono: Banknote },
    { valor: 'tarjeta_debito', etiqueta: 'Débito', icono: CreditCard },
    { valor: 'tarjeta_credito', etiqueta: 'Crédito', icono: CreditCard },
    {
        valor: 'transferencia',
        etiqueta: 'Transferencia',
        icono: ArrowLeftRight,
    },
    { valor: 'mixto', etiqueta: 'Mixto', icono: Split },
];

const ETIQUETAS: Record<string, string> = {
    efectivo: 'Efectivo',
    tarjeta_debito: 'Tarjeta de débito',
    tarjeta_credito: 'Tarjeta de crédito',
    transferencia: 'Transferencia',
};

/** Billetes sugeridos: exacto y los siguientes billetes que cubren el total. */
function billetesRapidos(total: number): number[] {
    const billetes = [2000, 5000, 10000, 20000, 50000, 100000];
    const opciones = new Set<number>([total]);

    for (const b of billetes) {
        const redondeo = Math.ceil(total / b) * b;

        if (redondeo > total) {
            opciones.add(redondeo);
        }
    }

    return [...opciones].sort((a, b) => a - b).slice(0, 5);
}

type Renglon = { metodo: string; monto: number | null; referencia: string };

/**
 * Cobro del ticket. Un solo método o mixto (p. ej. parte con tarjeta y el
 * resto en efectivo). Solo el efectivo da cambio.
 */
export function CobroDialogo({
    abierto,
    alCambiar,
    total,
    tieneProductos,
    alCobrar,
}: {
    abierto: boolean;
    alCambiar: (v: boolean) => void;
    /** Centavos. */
    total: number;
    tieneProductos: boolean;
    alCobrar: (pagos: PagoCaptura[], cliente: string | null) => Promise<void>;
}) {
    const [modo, setModo] = useState<Modo>('efectivo');
    const [recibido, setRecibido] = useState<number | null>(null);
    const [referencia, setReferencia] = useState('');
    const [mixto, setMixto] = useState<Renglon[]>([]);
    const [cliente, setCliente] = useState('');
    const [procesando, setProcesando] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (abierto) {
            setModo('efectivo');
            setRecibido(null);
            setReferencia('');
            setMixto([
                { metodo: 'tarjeta_debito', monto: null, referencia: '' },
                { metodo: 'efectivo', monto: null, referencia: '' },
            ]);
            setError(null);
        }
    }, [abierto]);

    const recibidoCent = Math.round((recibido ?? 0) * 100);

    const { pagos, falta, cambio, valido } = useMemo(() => {
        if (modo === 'efectivo') {
            const r = recibido === null ? total : recibidoCent;

            return {
                pagos: [
                    { metodo: 'efectivo', monto: dePesos(r), referencia: null },
                ],
                falta: Math.max(0, total - r),
                cambio: Math.max(0, r - total),
                valido: r >= total,
            };
        }

        if (modo !== 'mixto') {
            return {
                pagos: [
                    {
                        metodo: modo,
                        monto: dePesos(total),
                        referencia: referencia.trim() || null,
                    },
                ],
                falta: 0,
                cambio: 0,
                valido: modo !== 'transferencia' || referencia.trim() !== '',
            };
        }

        const noEfectivo = mixto
            .filter((r) => r.metodo !== 'efectivo')
            .reduce((s, r) => s + Math.round((r.monto ?? 0) * 100), 0);
        const efectivo = mixto
            .filter((r) => r.metodo === 'efectivo')
            .reduce((s, r) => s + Math.round((r.monto ?? 0) * 100), 0);
        const faltaEfectivo = Math.max(0, total - noEfectivo);

        return {
            pagos: mixto
                .filter((r) => (r.monto ?? 0) > 0)
                .map((r) => ({
                    metodo: r.metodo,
                    monto: (r.monto ?? 0).toFixed(2),
                    referencia: r.referencia.trim() || null,
                })),
            falta: Math.max(0, faltaEfectivo - efectivo),
            cambio: Math.max(0, efectivo - faltaEfectivo),
            valido:
                noEfectivo <= total &&
                efectivo >= faltaEfectivo &&
                mixto.every(
                    (r) =>
                        r.metodo !== 'transferencia' ||
                        (r.monto ?? 0) === 0 ||
                        r.referencia.trim() !== '',
                ),
        };
    }, [modo, recibido, recibidoCent, total, referencia, mixto]);

    const confirmar = async () => {
        if (!valido || procesando) {
            return;
        }

        setProcesando(true);
        setError(null);

        try {
            await alCobrar(total === 0 ? [] : pagos, cliente.trim() || null);
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setProcesando(false);
        }
    };

    return (
        <Dialog
            open={abierto}
            onOpenChange={(v) => !procesando && alCambiar(v)}
        >
            <DialogContent className="max-h-[calc(100svh-1.5rem)] gap-0 overflow-y-auto bg-surface p-0 sm:max-w-xl">
                <div className="border-b border-border px-5 pt-5 pb-4 sm:px-6">
                    <DialogTitle className="text-[15px] font-semibold text-muted-foreground">
                        Cobrar
                    </DialogTitle>
                    <DialogDescription className="sr-only">
                        Elige el método de pago y confirma el cobro.
                    </DialogDescription>
                    <NumberFlow
                        value={total / 100}
                        locales="es-MX"
                        format={{
                            style: 'currency',
                            currency: 'MXN',
                            minimumFractionDigits: 2,
                        }}
                        className="cifras font-display text-[2.6rem] leading-none font-extrabold tracking-tight text-foreground"
                    />
                </div>

                <form
                    className="grid gap-5 px-5 py-5 sm:px-6"
                    onSubmit={(e) => {
                        e.preventDefault();
                        void confirmar();
                    }}
                >
                    <div
                        role="radiogroup"
                        aria-label="Método de pago"
                        className="grid grid-cols-3 gap-1.5 sm:grid-cols-5"
                    >
                        {MODOS.map(({ valor, etiqueta, icono: Icono }) => (
                            <button
                                key={valor}
                                type="button"
                                role="radio"
                                aria-checked={modo === valor}
                                onClick={() => setModo(valor)}
                                className={cn(
                                    'flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg border text-[12.5px] font-medium transition-colors',
                                    modo === valor
                                        ? 'border-primary bg-primary text-primary-foreground'
                                        : 'border-border bg-surface text-foreground hover:border-border-strong hover:bg-accent',
                                )}
                            >
                                <Icono className="size-5" aria-hidden="true" />
                                {etiqueta}
                            </button>
                        ))}
                    </div>

                    {modo === 'efectivo' && (
                        <div className="grid gap-3">
                            <Campo etiqueta="Efectivo recibido">
                                {(p) => (
                                    <CampoMoneda
                                        id={p.id}
                                        valor={recibido}
                                        alCambiar={setRecibido}
                                        marcador={formatoMoneda(total / 100)}
                                        className="[&_input]:h-12 [&_input]:text-lg"
                                    />
                                )}
                            </Campo>
                            <div className="flex flex-wrap gap-2">
                                {billetesRapidos(total).map((b) => (
                                    <button
                                        key={b}
                                        type="button"
                                        onClick={() => setRecibido(b / 100)}
                                        className={cn(
                                            'h-11 min-w-20 rounded-md border px-3 text-sm font-semibold tabular-nums transition-colors',
                                            recibidoCent === b
                                                ? 'border-primary bg-secondary'
                                                : 'border-border hover:bg-accent',
                                        )}
                                    >
                                        {b === total
                                            ? 'Exacto'
                                            : formatoMoneda(b / 100).replace(
                                                  '.00',
                                                  '',
                                              )}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {(modo === 'tarjeta_debito' ||
                        modo === 'tarjeta_credito' ||
                        modo === 'transferencia') && (
                        <Campo
                            etiqueta={
                                modo === 'transferencia'
                                    ? 'Referencia o clave de rastreo'
                                    : 'Autorización o últimos 4 dígitos'
                            }
                            requerido={modo === 'transferencia'}
                            ayuda={
                                modo === 'transferencia'
                                    ? 'Verifica que la transferencia ya se reflejó antes de cobrar.'
                                    : 'Opcional: ayuda a conciliar con el estado de cuenta de la terminal.'
                            }
                        >
                            {(p) => (
                                <input
                                    {...p}
                                    className={cn(claseControl, 'h-11')}
                                    value={referencia}
                                    onChange={(e) =>
                                        setReferencia(e.target.value)
                                    }
                                    maxLength={100}
                                    autoComplete="off"
                                />
                            )}
                        </Campo>
                    )}

                    {modo === 'mixto' && (
                        <div className="grid gap-2">
                            {mixto.map((r, i) => (
                                <div
                                    key={i}
                                    className="grid grid-cols-[1fr_8.5rem_auto] items-start gap-2"
                                >
                                    <div className="grid gap-1.5">
                                        <select
                                            aria-label="Método"
                                            className={cn(claseControl, 'h-11')}
                                            value={r.metodo}
                                            onChange={(e) =>
                                                setMixto((m) =>
                                                    m.map((x, j) =>
                                                        j === i
                                                            ? {
                                                                  ...x,
                                                                  metodo: e
                                                                      .target
                                                                      .value,
                                                              }
                                                            : x,
                                                    ),
                                                )
                                            }
                                        >
                                            {Object.entries(ETIQUETAS).map(
                                                ([v, e]) => (
                                                    <option key={v} value={v}>
                                                        {e}
                                                    </option>
                                                ),
                                            )}
                                        </select>
                                        {r.metodo !== 'efectivo' && (
                                            <input
                                                aria-label="Referencia"
                                                placeholder={
                                                    r.metodo === 'transferencia'
                                                        ? 'Referencia (obligatoria)'
                                                        : 'Referencia (opcional)'
                                                }
                                                className={cn(
                                                    claseControl,
                                                    'h-10',
                                                )}
                                                value={r.referencia}
                                                onChange={(e) =>
                                                    setMixto((m) =>
                                                        m.map((x, j) =>
                                                            j === i
                                                                ? {
                                                                      ...x,
                                                                      referencia:
                                                                          e
                                                                              .target
                                                                              .value,
                                                                  }
                                                                : x,
                                                        ),
                                                    )
                                                }
                                            />
                                        )}
                                    </div>
                                    <CampoMoneda
                                        valor={r.monto}
                                        alCambiar={(v) =>
                                            setMixto((m) =>
                                                m.map((x, j) =>
                                                    j === i
                                                        ? { ...x, monto: v }
                                                        : x,
                                                ),
                                            )
                                        }
                                        aria-label="Monto"
                                        className="[&_input]:h-11"
                                    />
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setMixto((m) =>
                                                m.filter((_, j) => j !== i),
                                            )
                                        }
                                        disabled={mixto.length <= 1}
                                        className="grid size-11 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-danger disabled:opacity-30"
                                        aria-label="Quitar método"
                                    >
                                        <Trash2
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </button>
                                </div>
                            ))}
                            {mixto.length < 5 && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        setMixto((m) => [
                                            ...m,
                                            {
                                                metodo: 'tarjeta_credito',
                                                monto: null,
                                                referencia: '',
                                            },
                                        ])
                                    }
                                    className="inline-flex h-10 items-center gap-1.5 justify-self-start rounded-md px-2 text-sm font-medium text-primary hover:bg-accent"
                                >
                                    <Plus
                                        className="size-4"
                                        aria-hidden="true"
                                    />{' '}
                                    Agregar método
                                </button>
                            )}
                        </div>
                    )}

                    {tieneProductos && (
                        <Campo
                            etiqueta="Nombre del cliente"
                            ayuda="Opcional. Aparece en el comprobante."
                        >
                            {(p) => (
                                <input
                                    {...p}
                                    className={claseControl}
                                    value={cliente}
                                    onChange={(e) => setCliente(e.target.value)}
                                    maxLength={120}
                                    autoComplete="off"
                                />
                            )}
                        </Campo>
                    )}

                    <div
                        className="grid grid-cols-2 gap-3 rounded-lg bg-muted/60 px-4 py-3"
                        aria-live="polite"
                    >
                        <div>
                            <p className="text-[13px] text-muted-foreground">
                                {falta > 0 ? 'Falta' : 'Cambio'}
                            </p>
                            <p
                                className={cn(
                                    'cifras font-display text-2xl font-bold',
                                    falta > 0
                                        ? 'text-danger'
                                        : cambio > 0
                                          ? 'text-foreground'
                                          : 'text-muted-foreground',
                                )}
                            >
                                {formatoMoneda(
                                    (falta > 0 ? falta : cambio) / 100,
                                )}
                            </p>
                        </div>
                        {modo === 'mixto' && (
                            <p className="self-center text-[13px] text-muted-foreground">
                                Tarjeta y transferencia se aplican primero; el
                                efectivo cubre el resto.
                            </p>
                        )}
                    </div>

                    {error && (
                        <p
                            role="alert"
                            className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger"
                        >
                            {error}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={!valido || procesando}
                        className="inline-flex h-14 items-center justify-center gap-2 rounded-lg bg-primary text-base font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 disabled:opacity-50"
                    >
                        {procesando && (
                            <LoaderCircle
                                className="size-5 animate-spin"
                                aria-hidden="true"
                            />
                        )}
                        {procesando
                            ? 'Cobrando…'
                            : `Cobrar ${formatoMoneda(total / 100)}`}
                    </button>
                </form>
            </DialogContent>
        </Dialog>
    );
}
