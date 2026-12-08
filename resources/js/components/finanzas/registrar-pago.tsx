import { useForm } from '@inertiajs/react';
import {
    CheckCircle2,
    Download,
    LoaderCircle,
    RotateCcw,
    UserRound,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { Campo, claseControl } from '@/components/sistema/campo';
import { CampoMoneda } from '@/components/sistema/campo-numero';
import { CifraAnimada } from '@/components/sistema/cifra';
import { Estado, tonoPorEstado } from '@/components/sistema/estado';
import { PanelLateral } from '@/components/sistema/panel-lateral';
import { SelectorFecha } from '@/components/sistema/selector-fecha';
import { Button } from '@/components/ui/button';
import { formatoFecha, formatoFechaHora, formatoMoneda } from '@/lib/formato';
import { transicion } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import { pendientes as rutaPendientes } from '@/routes/finanzas/alumnos';
import { recibo, store } from '@/routes/finanzas/pagos';
import { show as estadoCuenta } from '@/routes/finanzas/estado-cuenta';
import type { OpcionCatalogo } from '@/types/ui';
import { BuscadorAlumno } from './buscador-alumno';
import type { AlumnoBreve, CargoFila, PagoFila } from './tipos';

type Cuenta = { alumno: AlumnoBreve; cargos: CargoFila[] };

type Formulario = {
    alumno_id: number | null;
    monto: number | null;
    metodo: string;
    referencia: string;
    pagado_en: string;
    clave_idempotencia: string;
    modo: 'automatico' | 'manual';
    aplicaciones: Record<string, number | null>;
};

const centavos = (v: string | number | null | undefined) =>
    Math.round(Number(v ?? 0) * 100);
const hoyISO = () => {
    const d = new Date();

    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const nuevaClave = () =>
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
              const r = (Math.random() * 16) | 0;

              return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
          });

const REQUIEREN_REFERENCIA = ['transferencia', 'deposito', 'cheque'];

/** Reparte un monto del cargo más antiguo al más reciente (en centavos). */
function repartir(cargos: CargoFila[], monto: number): Map<number, number> {
    const reparto = new Map<number, number>();
    let restante = monto;

    for (const c of cargos) {
        if (restante <= 0) {
            break;
        }

        const aplicado = Math.min(restante, centavos(c.saldo));
        reparto.set(c.id, aplicado);
        restante -= aplicado;
    }

    return reparto;
}

/**
 * Registrar pago en un panel lateral: alumno → cargos pendientes → monto y
 * aplicación (automática por antigüedad o manual) → método y fecha. La clave
 * de idempotencia se genera al abrir: un doble envío no duplica el pago. Al
 * guardar, el recibo reemplaza al formulario.
 */
export function RegistrarPago({
    abierto,
    alCambiar,
    metodos,
    alumnoInicial,
}: {
    abierto: boolean;
    alCambiar: (abierto: boolean) => void;
    metodos: OpcionCatalogo[];
    alumnoInicial?: number | null;
}) {
    const [cuenta, setCuenta] = useState<Cuenta | null>(null);
    const [cargandoCuenta, setCargandoCuenta] = useState(false);
    const [registrado, setRegistrado] = useState<PagoFila | null>(null);

    const form = useForm<Formulario>({
        alumno_id: null,
        monto: null,
        metodo: 'efectivo',
        referencia: '',
        pagado_en: hoyISO(),
        clave_idempotencia: nuevaClave(),
        modo: 'automatico',
        aplicaciones: {},
    });

    const reiniciar = () => {
        form.setData({
            alumno_id: null,
            monto: null,
            metodo: 'efectivo',
            referencia: '',
            pagado_en: hoyISO(),
            clave_idempotencia: nuevaClave(),
            modo: 'automatico',
            aplicaciones: {},
        });
        form.clearErrors();
        setCuenta(null);
        setRegistrado(null);
    };

    // Cada apertura es un formulario nuevo con su propia clave de idempotencia.
    useEffect(() => {
        if (abierto) {
            reiniciar();

            if (alumnoInicial) {
                cargarCuenta(alumnoInicial);
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [abierto]);

    const cargarCuenta = (alumnoId: number) => {
        setCargandoCuenta(true);
        fetch(rutaPendientes.url(alumnoId), {
            headers: { Accept: 'application/json' },
            credentials: 'same-origin',
        })
            .then((r) => (r.ok ? r.json() : null))
            .then((d: Cuenta | null) => {
                setCuenta(d);
                form.setData((previo) => ({
                    ...previo,
                    alumno_id: d?.alumno.id ?? null,
                    aplicaciones: {},
                    monto: null,
                }));
            })
            .finally(() => setCargandoCuenta(false));
    };

    const cargos = cuenta?.cargos ?? [];
    const saldoTotal = cargos.reduce((s, c) => s + centavos(c.saldo), 0);
    const montoManual = Object.values(form.data.aplicaciones).reduce<number>(
        (s, v) => s + centavos(v),
        0,
    );
    const montoCentavos =
        form.data.modo === 'manual' ? montoManual : centavos(form.data.monto);
    const reparto = useMemo(
        () =>
            form.data.modo === 'manual'
                ? new Map(
                      Object.entries(form.data.aplicaciones).map(([id, v]) => [
                          Number(id),
                          centavos(v),
                      ]),
                  )
                : repartir(cargos, centavos(form.data.monto)),
        [form.data.modo, form.data.aplicaciones, form.data.monto, cargos],
    );
    const excede =
        form.data.modo === 'automatico' && montoCentavos > saldoTotal;
    const listo = cuenta !== null && montoCentavos > 0 && !excede;

    const enviar = (e: React.FormEvent) => {
        e.preventDefault();

        if (!listo || form.processing) {
            return;
        }

        form.transform((d) => ({
            ...d,
            monto: (montoCentavos / 100).toFixed(2),
            aplicaciones:
                d.modo === 'manual'
                    ? Object.fromEntries(
                          Object.entries(d.aplicaciones)
                              .filter(([, v]) => centavos(v) > 0)
                              .map(([id, v]) => [
                                  id,
                                  (centavos(v) / 100).toFixed(2),
                              ]),
                      )
                    : undefined,
        }));

        form.submit(store(), {
            preserveScroll: true,
            preserveState: true,
            onFlash: (flash) => {
                const pago = (flash as { pago?: PagoFila }).pago;

                if (pago) {
                    setRegistrado(pago);
                }
            },
        });
    };

    const pie = registrado ? (
        <>
            <Button variant="ghost" onClick={() => alCambiar(false)}>
                Cerrar
            </Button>
            <Button variant="outline" onClick={reiniciar}>
                <RotateCcw aria-hidden="true" />
                Registrar otro pago
            </Button>
        </>
    ) : (
        <>
            <Button
                variant="ghost"
                onClick={() => alCambiar(false)}
                disabled={form.processing}
            >
                Cancelar
            </Button>
            <Button
                type="submit"
                form="form-registrar-pago"
                disabled={!listo || form.processing}
            >
                {form.processing && (
                    <LoaderCircle className="animate-spin" aria-hidden="true" />
                )}
                Registrar pago
                {montoCentavos > 0
                    ? ` de ${formatoMoneda(montoCentavos / 100)}`
                    : ''}
            </Button>
        </>
    );

    return (
        <PanelLateral
            abierto={abierto}
            alCambiar={alCambiar}
            titulo={registrado ? 'Pago registrado' : 'Registrar pago'}
            subtitulo={
                registrado
                    ? `Folio ${registrado.folio}`
                    : 'Aplica el pago a los cargos pendientes del alumno.'
            }
            ancho="md"
            pie={pie}
        >
            <AnimatePresence mode="wait" initial={false}>
                {registrado ? (
                    <motion.div
                        key="recibo"
                        initial={{ opacity: 0, scale: 0.98, y: 8 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={transicion.resorte}
                    >
                        <Recibo pago={registrado} />
                    </motion.div>
                ) : (
                    <motion.form
                        key="formulario"
                        id="form-registrar-pago"
                        onSubmit={enviar}
                        noValidate
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={transicion.rapida}
                        className="grid gap-5"
                    >
                        {/* Alumno */}
                        {cuenta ? (
                            <div className="flex items-start gap-3 rounded-xl border border-border bg-background/60 p-3">
                                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-secondary-foreground">
                                    <UserRound
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-semibold">
                                        {cuenta.alumno.nombre}
                                    </p>
                                    <p className="truncate text-xs text-muted-foreground">
                                        {cuenta.alumno.matricula}
                                        {cuenta.alumno.grupo
                                            ? ` — ${cuenta.alumno.grupo}`
                                            : ''}
                                    </p>
                                </div>
                                <div className="text-right">
                                    <p className="text-xs text-muted-foreground">
                                        Saldo
                                    </p>
                                    <p className="cifras text-sm font-semibold">
                                        {formatoMoneda(saldoTotal / 100)}
                                    </p>
                                </div>
                                {!alumnoInicial && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setCuenta(null);
                                            form.setData('alumno_id', null);
                                        }}
                                        className="self-center rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
                                    >
                                        Cambiar
                                    </button>
                                )}
                            </div>
                        ) : (
                            <Campo
                                etiqueta="Alumno"
                                requerido
                                error={form.errors.alumno_id}
                            >
                                {(p) => (
                                    <BuscadorAlumno
                                        id={p.id}
                                        aria-describedby={p['aria-describedby']}
                                        invalido={Boolean(
                                            form.errors.alumno_id,
                                        )}
                                        autoFocus
                                        alElegir={(a) => cargarCuenta(a.id)}
                                    />
                                )}
                            </Campo>
                        )}

                        {cargandoCuenta && (
                            <p className="flex items-center gap-2 text-sm text-muted-foreground">
                                <LoaderCircle
                                    className="size-4 animate-spin"
                                    aria-hidden="true"
                                />{' '}
                                Cargando cargos pendientes…
                            </p>
                        )}

                        {cuenta && cargos.length === 0 && (
                            <p className="rounded-xl border border-dashed border-border-strong px-4 py-6 text-center text-sm text-muted-foreground">
                                Este alumno no tiene cargos pendientes. Si
                                necesitas cobrar algo nuevo, crea primero el
                                cargo.
                            </p>
                        )}

                        {cuenta && cargos.length > 0 && (
                            <>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-[13px] font-medium">
                                        Aplicar a
                                    </p>
                                    <div
                                        role="radiogroup"
                                        aria-label="Forma de aplicar"
                                        className="inline-flex rounded-lg bg-muted/70 p-0.5"
                                    >
                                        {(
                                            [
                                                [
                                                    'automatico',
                                                    'Del más antiguo',
                                                ],
                                                ['manual', 'Elegir cargos'],
                                            ] as const
                                        ).map(([valor, etiqueta]) => (
                                            <button
                                                key={valor}
                                                type="button"
                                                role="radio"
                                                aria-checked={
                                                    form.data.modo === valor
                                                }
                                                onClick={() =>
                                                    form.setData((d) => ({
                                                        ...d,
                                                        modo: valor,
                                                        aplicaciones: {},
                                                    }))
                                                }
                                                className={cn(
                                                    'h-8 rounded-md px-3 text-[13px] font-medium transition-colors',
                                                    form.data.modo === valor
                                                        ? 'bg-surface text-foreground shadow-sm'
                                                        : 'text-muted-foreground hover:text-foreground',
                                                )}
                                            >
                                                {etiqueta}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <ul className="-mt-2 divide-y divide-border rounded-xl border border-border">
                                    {cargos.map((c) => {
                                        const aplicado = reparto.get(c.id) ?? 0;
                                        const errorCargo = (
                                            form.errors as Record<
                                                string,
                                                string
                                            >
                                        )[`aplicaciones.${c.id}`];

                                        return (
                                            <li
                                                key={c.id}
                                                className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 px-3 py-2.5"
                                            >
                                                <div className="min-w-0">
                                                    <p className="truncate text-sm font-medium">
                                                        {c.descripcion}
                                                    </p>
                                                    <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                                                        <span>
                                                            Vence{' '}
                                                            {formatoFecha(
                                                                c.vence_en,
                                                            )}
                                                        </span>
                                                        {c.estado !==
                                                            'pendiente' && (
                                                            <Estado
                                                                tono={
                                                                    tonoPorEstado[
                                                                        c.estado
                                                                    ]
                                                                }
                                                            >
                                                                {
                                                                    c.estado_etiqueta
                                                                }
                                                            </Estado>
                                                        )}
                                                    </p>
                                                </div>
                                                <div className="text-right">
                                                    <p className="cifras text-sm font-semibold">
                                                        {formatoMoneda(c.saldo)}
                                                    </p>
                                                    {form.data.modo ===
                                                        'automatico' && (
                                                        <p
                                                            className={cn(
                                                                'cifras text-xs',
                                                                aplicado > 0
                                                                    ? 'text-success'
                                                                    : 'text-muted-foreground/70',
                                                            )}
                                                        >
                                                            {aplicado > 0
                                                                ? `− ${formatoMoneda(aplicado / 100)}`
                                                                : 'sin aplicar'}
                                                        </p>
                                                    )}
                                                </div>
                                                {form.data.modo ===
                                                    'manual' && (
                                                    <div className="col-span-2 flex items-center gap-2">
                                                        <CampoMoneda
                                                            aria-label={`Importe a aplicar a ${c.descripcion}`}
                                                            valor={
                                                                form.data
                                                                    .aplicaciones[
                                                                    c.id
                                                                ] ?? null
                                                            }
                                                            alCambiar={(v) =>
                                                                form.setData(
                                                                    'aplicaciones',
                                                                    {
                                                                        ...form
                                                                            .data
                                                                            .aplicaciones,
                                                                        [c.id]: v,
                                                                    },
                                                                )
                                                            }
                                                            maximo={Number(
                                                                c.saldo,
                                                            )}
                                                            invalido={Boolean(
                                                                errorCargo,
                                                            )}
                                                        />
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() =>
                                                                form.setData(
                                                                    'aplicaciones',
                                                                    {
                                                                        ...form
                                                                            .data
                                                                            .aplicaciones,
                                                                        [c.id]: Number(
                                                                            c.saldo,
                                                                        ),
                                                                    },
                                                                )
                                                            }
                                                        >
                                                            Saldo
                                                        </Button>
                                                    </div>
                                                )}
                                                {errorCargo && (
                                                    <p className="col-span-2 text-xs font-medium text-danger">
                                                        {errorCargo}
                                                    </p>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ul>
                                {form.errors.aplicaciones && (
                                    <p className="-mt-3 text-xs font-medium text-danger">
                                        {form.errors.aplicaciones}
                                    </p>
                                )}

                                <div className="grid gap-4 sm:grid-cols-2">
                                    {form.data.modo === 'automatico' ? (
                                        <Campo
                                            etiqueta="Monto recibido"
                                            requerido
                                            error={
                                                form.errors.monto ??
                                                (excede
                                                    ? `Excede el saldo pendiente (${formatoMoneda(saldoTotal / 100)}).`
                                                    : undefined)
                                            }
                                        >
                                            {(p) => (
                                                <div className="flex gap-2">
                                                    <CampoMoneda
                                                        id={p.id}
                                                        aria-describedby={
                                                            p[
                                                                'aria-describedby'
                                                            ]
                                                        }
                                                        invalido={
                                                            Boolean(
                                                                form.errors
                                                                    .monto,
                                                            ) || excede
                                                        }
                                                        valor={form.data.monto}
                                                        alCambiar={(v) =>
                                                            form.setData(
                                                                'monto',
                                                                v,
                                                            )
                                                        }
                                                    />
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        onClick={() =>
                                                            form.setData(
                                                                'monto',
                                                                saldoTotal /
                                                                    100,
                                                            )
                                                        }
                                                    >
                                                        Todo
                                                    </Button>
                                                </div>
                                            )}
                                        </Campo>
                                    ) : (
                                        <div className="grid gap-1.5">
                                            <p className="text-[13px] font-medium">
                                                Monto del pago
                                            </p>
                                            <p className="flex h-9 items-center font-display text-lg font-bold">
                                                <CifraAnimada
                                                    valor={montoManual / 100}
                                                    formato="moneda"
                                                />
                                            </p>
                                        </div>
                                    )}
                                    <Campo
                                        etiqueta="Fecha de pago"
                                        requerido
                                        error={form.errors.pagado_en}
                                    >
                                        {(p) => (
                                            <SelectorFecha
                                                id={p.id}
                                                aria-describedby={
                                                    p['aria-describedby']
                                                }
                                                invalido={Boolean(
                                                    form.errors.pagado_en,
                                                )}
                                                valor={form.data.pagado_en}
                                                maximo={hoyISO()}
                                                alCambiar={(v) =>
                                                    form.setData(
                                                        'pagado_en',
                                                        v ?? hoyISO(),
                                                    )
                                                }
                                            />
                                        )}
                                    </Campo>
                                </div>

                                <Campo
                                    etiqueta="Método de pago"
                                    requerido
                                    error={form.errors.metodo}
                                >
                                    {(p) => (
                                        <div
                                            id={p.id}
                                            role="radiogroup"
                                            aria-describedby={
                                                p['aria-describedby']
                                            }
                                            className="flex flex-wrap gap-1.5"
                                        >
                                            {metodos.map((m) => (
                                                <button
                                                    key={m.valor}
                                                    type="button"
                                                    role="radio"
                                                    aria-checked={
                                                        form.data.metodo ===
                                                        m.valor
                                                    }
                                                    onClick={() =>
                                                        form.setData(
                                                            'metodo',
                                                            m.valor,
                                                        )
                                                    }
                                                    className={cn(
                                                        'h-9 rounded-md border px-3 text-[13px] font-medium transition-colors',
                                                        form.data.metodo ===
                                                            m.valor
                                                            ? 'border-primary bg-primary text-primary-foreground'
                                                            : 'border-border bg-surface text-muted-foreground hover:border-border-strong hover:text-foreground',
                                                    )}
                                                >
                                                    {m.etiqueta}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </Campo>

                                <Campo
                                    etiqueta="Referencia"
                                    requerido={REQUIEREN_REFERENCIA.includes(
                                        form.data.metodo,
                                    )}
                                    ayuda="Número de operación, autorización o cheque."
                                    error={form.errors.referencia}
                                >
                                    {(p) => (
                                        <input
                                            {...p}
                                            className={claseControl}
                                            value={form.data.referencia}
                                            maxLength={100}
                                            onChange={(e) =>
                                                form.setData(
                                                    'referencia',
                                                    e.target.value,
                                                )
                                            }
                                            autoComplete="off"
                                        />
                                    )}
                                </Campo>
                                {form.errors.clave_idempotencia && (
                                    <p className="text-xs font-medium text-danger">
                                        {form.errors.clave_idempotencia}
                                    </p>
                                )}
                            </>
                        )}
                    </motion.form>
                )}
            </AnimatePresence>
        </PanelLateral>
    );
}

/** Comprobante en pantalla tras registrar el pago. */
function Recibo({ pago }: { pago: PagoFila }) {
    return (
        <div className="grid gap-5">
            <div className="relative overflow-hidden rounded-xl border border-border bg-background/60 px-5 pt-5 pb-4">
                <div className="flex items-center gap-2 text-sm font-medium text-success">
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                    Recibido de {pago.alumno.nombre}
                </div>
                <p className="mt-3 font-display text-[2.4rem] leading-none font-extrabold tracking-tight">
                    <CifraAnimada valor={Number(pago.monto)} formato="moneda" />
                </p>
                <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-dashed border-border-strong pt-4 text-sm">
                    <div>
                        <dt className="text-xs text-muted-foreground">Folio</dt>
                        <dd className="cifras font-semibold">{pago.folio}</dd>
                    </div>
                    <div>
                        <dt className="text-xs text-muted-foreground">
                            Método
                        </dt>
                        <dd className="font-medium">{pago.metodo_etiqueta}</dd>
                    </div>
                    <div>
                        <dt className="text-xs text-muted-foreground">Fecha</dt>
                        <dd className="font-medium">
                            {formatoFechaHora(pago.pagado_en)}
                        </dd>
                    </div>
                    <div>
                        <dt className="text-xs text-muted-foreground">
                            Referencia
                        </dt>
                        <dd className="font-medium break-all">
                            {pago.referencia ?? '—'}
                        </dd>
                    </div>
                </dl>
            </div>
            <div className="flex flex-wrap gap-2">
                <Button asChild>
                    <a
                        href={recibo.url(pago.id)}
                        target="_blank"
                        rel="noopener"
                    >
                        <Download aria-hidden="true" />
                        Descargar recibo
                    </a>
                </Button>
                <Button asChild variant="outline">
                    <a href={estadoCuenta.url(pago.alumno.id)}>
                        Ver estado de cuenta
                    </a>
                </Button>
            </div>
        </div>
    );
}
