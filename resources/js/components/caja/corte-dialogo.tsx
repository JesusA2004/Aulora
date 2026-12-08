import { router } from '@inertiajs/react';
import { FileText, LoaderCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Campo, claseControl } from '@/components/sistema/campo';
import { CampoMoneda } from '@/components/sistema/campo-numero';
import { PanelLateral } from '@/components/sistema/panel-lateral';
import { formatoFechaHora, formatoMoneda } from '@/lib/formato';
import { cn } from '@/lib/utils';
import { aCentavos, peticion, urlsCaja } from './api';
import type { DetalleTurno } from './api';

/**
 * Corte de caja: esperado por método (ventas + colegiaturas del turno),
 * efectivo contado y diferencia. Si el turno ya está cerrado, solo consulta.
 */
export function CortePanel({
    turnoId,
    alCambiar,
    puedeCerrar = true,
    alCerrado,
}: {
    turnoId: number | null;
    alCambiar: (abierto: boolean) => void;
    puedeCerrar?: boolean;
    alCerrado?: () => void;
}) {
    const [detalle, setDetalle] = useState<DetalleTurno | null>(null);
    const [contado, setContado] = useState<number | null>(null);
    const [notas, setNotas] = useState('');
    const [errores, setErrores] = useState<Record<string, string>>({});
    const [procesando, setProcesando] = useState(false);

    useEffect(() => {
        if (turnoId === null) {
            return;
        }

        setDetalle(null);
        setContado(null);
        setNotas('');
        setErrores({});
        const control = new AbortController();
        peticion<DetalleTurno>(urlsCaja.turno(turnoId), {
            senal: control.signal,
        })
            .then(setDetalle)
            .catch(() => undefined);

        return () => control.abort();
    }, [turnoId]);

    const r = detalle?.resumen;
    const abierto = detalle?.estado === 'abierto';
    const esperado = r ? aCentavos(r.efectivo_esperado) : 0;
    const diferencia = abierto
        ? contado === null
            ? null
            : Math.round(contado * 100) - esperado
        : detalle?.diferencia != null
          ? aCentavos(detalle.diferencia)
          : null;

    const cerrar = () => {
        if (!detalle || contado === null) {
            setErrores({
                efectivo_contado: 'Captura el efectivo contado en caja.',
            });

            return;
        }

        router.post(
            urlsCaja.cerrarTurno(detalle.id),
            {
                efectivo_contado: contado.toFixed(2),
                notas: notas.trim() || null,
            },
            {
                preserveScroll: true,
                onStart: () => setProcesando(true),
                onFinish: () => setProcesando(false),
                onError: (e) => setErrores(e as Record<string, string>),
                onSuccess: () => {
                    window.open(urlsCaja.corte(detalle.id), '_blank');
                    alCambiar(false);
                    alCerrado?.();
                },
            },
        );
    };

    return (
        <PanelLateral
            abierto={turnoId !== null}
            alCambiar={alCambiar}
            titulo={abierto ? 'Corte de caja' : `Turno #${detalle?.id ?? ''}`}
            subtitulo={
                detalle
                    ? `${detalle.cajero} · desde ${formatoFechaHora(detalle.abierto_en)}`
                    : 'Cargando…'
            }
            pie={
                detalle && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <a
                            href={urlsCaja.corte(detalle.id)}
                            target="_blank"
                            rel="noopener"
                            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border px-3 text-sm font-medium hover:bg-accent"
                        >
                            <FileText className="size-4" aria-hidden="true" />{' '}
                            {abierto ? 'Corte parcial (PDF)' : 'Corte (PDF)'}
                        </a>
                        {abierto && puedeCerrar && (
                            <button
                                type="button"
                                onClick={cerrar}
                                disabled={procesando}
                                className="inline-flex h-11 items-center gap-2 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                            >
                                {procesando && (
                                    <LoaderCircle
                                        className="size-4 animate-spin"
                                        aria-hidden="true"
                                    />
                                )}
                                Cerrar turno
                            </button>
                        )}
                    </div>
                )
            }
        >
            {!detalle || !r ? (
                <div className="grid place-items-center py-16">
                    <LoaderCircle
                        className="size-6 animate-spin text-muted-foreground"
                        aria-label="Cargando"
                    />
                </div>
            ) : (
                <div className="grid gap-6">
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
                        <div>
                            <dt className="text-[13px] text-muted-foreground">
                                Ventas de inventario
                            </dt>
                            <dd className="cifras font-display text-xl font-bold">
                                {formatoMoneda(r.total_ventas)}
                            </dd>
                            <dd className="text-[12.5px] text-muted-foreground">
                                {r.ventas} ventas
                                {r.ventas_canceladas > 0
                                    ? ` · ${r.ventas_canceladas} canceladas`
                                    : ''}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-[13px] text-muted-foreground">
                                Colegiaturas y cuotas
                            </dt>
                            <dd className="cifras font-display text-xl font-bold">
                                {formatoMoneda(r.total_colegiaturas)}
                            </dd>
                            <dd className="text-[12.5px] text-muted-foreground">
                                {r.cobros} cobrados
                            </dd>
                        </div>
                    </dl>

                    <table className="w-full text-sm">
                        <caption className="mb-2 text-left text-[13px] font-semibold">
                            Esperado por método
                        </caption>
                        <thead>
                            <tr className="border-b border-border text-[12.5px] text-muted-foreground">
                                <th className="py-1.5 text-left font-medium">
                                    Método
                                </th>
                                <th className="py-1.5 text-right font-medium">
                                    Ventas
                                </th>
                                <th className="py-1.5 text-right font-medium">
                                    Colegiaturas
                                </th>
                                <th className="py-1.5 text-right font-medium">
                                    Total
                                </th>
                            </tr>
                        </thead>
                        <tbody className="cifras">
                            {r.por_metodo.map((m) => (
                                <tr
                                    key={m.metodo}
                                    className="border-b border-border/70"
                                >
                                    <td className="py-2">{m.etiqueta}</td>
                                    <td className="py-2 text-right">
                                        {formatoMoneda(m.ventas)}
                                    </td>
                                    <td className="py-2 text-right">
                                        {formatoMoneda(m.colegiaturas)}
                                    </td>
                                    <td className="py-2 text-right font-semibold">
                                        {formatoMoneda(m.total)}
                                    </td>
                                </tr>
                            ))}
                            <tr>
                                <td className="py-2 text-muted-foreground">
                                    Fondo inicial
                                </td>
                                <td colSpan={3} className="py-2 text-right">
                                    {formatoMoneda(r.fondo_inicial)}
                                </td>
                            </tr>
                        </tbody>
                    </table>

                    <div className="grid gap-4 rounded-xl border border-border p-4">
                        <div className="flex items-baseline justify-between gap-4">
                            <span className="text-sm">
                                Efectivo esperado en caja
                            </span>
                            <span className="cifras font-display text-xl font-bold">
                                {formatoMoneda(r.efectivo_esperado)}
                            </span>
                        </div>
                        {abierto ? (
                            <Campo
                                etiqueta="Efectivo contado"
                                requerido
                                error={errores.efectivo_contado}
                            >
                                {(p) => (
                                    <CampoMoneda
                                        id={p.id}
                                        valor={contado}
                                        alCambiar={setContado}
                                        invalido={!!errores.efectivo_contado}
                                        className="[&_input]:h-12 [&_input]:text-lg"
                                    />
                                )}
                            </Campo>
                        ) : (
                            <div className="flex items-baseline justify-between gap-4">
                                <span className="text-sm">
                                    Efectivo contado
                                </span>
                                <span className="cifras font-display text-xl font-bold">
                                    {formatoMoneda(detalle.efectivo_contado)}
                                </span>
                            </div>
                        )}
                        {diferencia !== null && (
                            <p
                                aria-live="polite"
                                className={cn(
                                    'rounded-md px-3 py-2 text-sm font-medium',
                                    diferencia === 0
                                        ? 'bg-success-soft text-success'
                                        : diferencia > 0
                                          ? 'bg-info-soft text-info'
                                          : 'bg-danger-soft text-danger',
                                )}
                            >
                                {diferencia === 0
                                    ? 'La caja cuadra.'
                                    : `${diferencia > 0 ? 'Sobrante' : 'Faltante'} de ${formatoMoneda(Math.abs(diferencia) / 100)}`}
                            </p>
                        )}
                        {abierto && (
                            <Campo
                                etiqueta="Notas del corte"
                                ayuda="Opcional: retiros, billetes dudosos, incidencias."
                            >
                                {(p) => (
                                    <textarea
                                        {...p}
                                        rows={2}
                                        maxLength={300}
                                        className={cn(
                                            claseControl,
                                            'h-auto py-2',
                                        )}
                                        value={notas}
                                        onChange={(e) =>
                                            setNotas(e.target.value)
                                        }
                                    />
                                )}
                            </Campo>
                        )}
                        {!abierto && detalle.notas && (
                            <p className="text-sm whitespace-pre-line text-muted-foreground">
                                {detalle.notas}
                            </p>
                        )}
                    </div>

                    {(detalle.ventas.length > 0 ||
                        detalle.cobros.length > 0) && (
                        <div className="grid gap-2">
                            <h3 className="text-[13px] font-semibold">
                                Movimientos del turno
                            </h3>
                            <ul className="divide-y divide-border text-sm">
                                {detalle.cobros.map((c) => (
                                    <li
                                        key={`c-${c.folio}`}
                                        className="flex items-center justify-between gap-3 py-2"
                                    >
                                        <span className="min-w-0">
                                            <span className="font-medium">
                                                {c.folio}
                                            </span>{' '}
                                            <span className="text-muted-foreground">
                                                {c.descripcion} · {c.alumno} ·{' '}
                                                {c.metodo}
                                            </span>
                                        </span>
                                        <span
                                            className={cn(
                                                'cifras shrink-0',
                                                c.cancelado &&
                                                    'line-through opacity-60',
                                            )}
                                        >
                                            {formatoMoneda(c.monto)}
                                        </span>
                                    </li>
                                ))}
                                {detalle.ventas.map((v) => (
                                    <li
                                        key={`v-${v.id}`}
                                        className="flex items-center justify-between gap-3 py-2"
                                    >
                                        <a
                                            href={urlsCaja.comprobantePdf(
                                                v.clave,
                                            )}
                                            target="_blank"
                                            rel="noopener"
                                            className="min-w-0 hover:underline"
                                        >
                                            <span className="font-medium">
                                                {v.folio}
                                            </span>{' '}
                                            <span className="text-muted-foreground">
                                                {v.metodos}
                                            </span>
                                        </a>
                                        <span
                                            className={cn(
                                                'cifras shrink-0',
                                                v.estado === 'cancelada' &&
                                                    'line-through opacity-60',
                                            )}
                                        >
                                            {formatoMoneda(v.total)}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            )}
        </PanelLateral>
    );
}
