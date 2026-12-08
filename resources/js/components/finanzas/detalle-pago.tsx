import { Link, useForm } from '@inertiajs/react';
import { Ban, Download, LoaderCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Campo, claseControl } from '@/components/sistema/campo';
import { Confirmar } from '@/components/sistema/confirmar';
import { Estado } from '@/components/sistema/estado';
import { ListaDatos, PanelLateral } from '@/components/sistema/panel-lateral';
import { Button } from '@/components/ui/button';
import { formatoFechaHora, formatoMoneda } from '@/lib/formato';
import { usePermisos } from '@/lib/permisos';
import { show as estadoCuenta } from '@/routes/finanzas/estado-cuenta';
import { cancelar, recibo, show } from '@/routes/finanzas/pagos';
import type { PagoDetalle } from './tipos';

/**
 * Detalle de un pago en panel lateral: aplicaciones, recibo y cancelación
 * con motivo (solo con permiso; el backend lo vuelve a verificar).
 */
export function DetallePago({
    pagoId,
    alCerrar,
}: {
    pagoId: number | null;
    alCerrar: () => void;
}) {
    const { puede } = usePermisos();
    const [pago, setPago] = useState<PagoDetalle | null>(null);
    const [confirmando, setConfirmando] = useState(false);
    const form = useForm({ motivo: '' });

    const cargar = (id: number) =>
        fetch(show.url(id), {
            headers: { Accept: 'application/json' },
            credentials: 'same-origin',
        })
            .then((r) => (r.ok ? r.json() : null))
            .then(setPago);

    useEffect(() => {
        setPago(null);

        if (pagoId !== null) {
            void cargar(pagoId);
        }
    }, [pagoId]);

    const cancelarPago = () => {
        if (!pago) {
            return;
        }

        form.submit(cancelar(pago.id), {
            preserveScroll: true,
            onSuccess: () => {
                setConfirmando(false);
                form.reset();
                void cargar(pago.id);
            },
        });
    };

    return (
        <>
            <PanelLateral
                abierto={pagoId !== null}
                alCambiar={(abierto) => !abierto && alCerrar()}
                titulo={pago ? `Pago ${pago.folio}` : 'Pago'}
                subtitulo={pago ? pago.alumno.nombre : undefined}
                encabezado={
                    pago?.cancelado ? (
                        <Estado tono="neutro">Cancelado</Estado>
                    ) : pago ? (
                        <Estado tono="exito">Vigente</Estado>
                    ) : null
                }
                pie={
                    pago && (
                        <>
                            {puede('finanzas.cancelar_pagos') &&
                                !pago.cancelado && (
                                    <Button
                                        variant="ghost"
                                        className="mr-auto text-danger hover:text-danger"
                                        onClick={() => setConfirmando(true)}
                                    >
                                        <Ban aria-hidden="true" />
                                        Cancelar pago
                                    </Button>
                                )}
                            <Button asChild variant="outline">
                                <a
                                    href={recibo.url(pago.id)}
                                    target="_blank"
                                    rel="noopener"
                                >
                                    <Download aria-hidden="true" />
                                    Recibo
                                </a>
                            </Button>
                        </>
                    )
                }
            >
                {!pago ? (
                    <p className="flex items-center gap-2 text-sm text-muted-foreground">
                        <LoaderCircle
                            className="size-4 animate-spin"
                            aria-hidden="true"
                        />{' '}
                        Cargando…
                    </p>
                ) : (
                    <div className="grid gap-6">
                        <p className="font-display text-[2rem] leading-none font-bold tracking-tight">
                            <span
                                className={
                                    pago.cancelado
                                        ? 'text-muted-foreground line-through'
                                        : undefined
                                }
                            >
                                {formatoMoneda(pago.monto)}
                            </span>
                        </p>
                        {pago.cancelado && (
                            <div className="rounded-lg border border-border bg-muted/50 px-3 py-2.5 text-sm">
                                <p className="font-medium">
                                    Cancelado{' '}
                                    {formatoFechaHora(pago.cancelado_en)}
                                    {pago.cancelado_por
                                        ? ` por ${pago.cancelado_por}`
                                        : ''}
                                </p>
                                <p className="mt-0.5 text-muted-foreground">
                                    {pago.motivo_cancelacion}
                                </p>
                            </div>
                        )}
                        <ListaDatos
                            datos={[
                                {
                                    etiqueta: 'Alumno',
                                    valor: (
                                        <Link
                                            href={estadoCuenta.url(
                                                pago.alumno.id,
                                            )}
                                            className="underline-offset-2 hover:underline"
                                        >
                                            {pago.alumno.nombre}
                                        </Link>
                                    ),
                                },
                                {
                                    etiqueta: 'Matrícula',
                                    valor: pago.alumno.matricula,
                                },
                                {
                                    etiqueta: 'Fecha de pago',
                                    valor: formatoFechaHora(pago.pagado_en),
                                },
                                {
                                    etiqueta: 'Método',
                                    valor: pago.metodo_etiqueta,
                                },
                                {
                                    etiqueta: 'Referencia',
                                    valor: pago.referencia ?? '—',
                                },
                                {
                                    etiqueta: 'Registró',
                                    valor: pago.registrado_por ?? '—',
                                },
                            ]}
                        />
                        <div>
                            <h3 className="mb-2 text-[13px] font-medium">
                                Aplicado a
                            </h3>
                            <ul className="divide-y divide-border rounded-xl border border-border text-sm">
                                {pago.aplicaciones.map((a, i) => (
                                    <li
                                        key={i}
                                        className="flex items-center justify-between gap-3 px-3 py-2.5"
                                    >
                                        <span className="min-w-0 truncate">
                                            {a.cargo ?? 'Cargo'}
                                        </span>
                                        <span className="cifras font-medium">
                                            {formatoMoneda(a.monto)}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                )}
            </PanelLateral>

            <Confirmar
                abierto={confirmando}
                alCambiar={setConfirmando}
                titulo={`Cancelar el pago ${pago?.folio ?? ''}`}
                descripcion="Lo aplicado regresa como saldo pendiente a cada cargo. El pago queda en el historial como cancelado."
                accion="Cancelar pago"
                peligro
                procesando={form.processing}
                alConfirmar={cancelarPago}
            >
                <Campo etiqueta="Motivo" requerido error={form.errors.motivo}>
                    {(p) => (
                        <textarea
                            {...p}
                            rows={3}
                            maxLength={300}
                            value={form.data.motivo}
                            onChange={(e) =>
                                form.setData('motivo', e.target.value)
                            }
                            className={`${claseControl} h-auto py-2`}
                            placeholder="Por ejemplo: cheque sin fondos, error de captura…"
                        />
                    )}
                </Campo>
            </Confirmar>
        </>
    );
}
