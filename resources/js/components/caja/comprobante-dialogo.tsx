import { CheckCircle2, FileText, Printer, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { formatoMoneda } from '@/lib/formato';
import { aCentavos, urlsCaja } from './api';
import type { ComprobanteCaja } from './api';

/** Comparte el PDF (hoja de compartir del teléfono) o, si no se puede, lo abre. */
export async function compartirComprobante(c: ComprobanteCaja): Promise<void> {
    const url = urlsCaja.comprobantePdf(c.clave, 'carta');
    const titulo =
        `Comprobante ${c.venta?.folio ?? c.colegiaturas[0]?.folios[0] ?? ''}`.trim();

    try {
        const respuesta = await fetch(url, { credentials: 'same-origin' });

        if (
            !respuesta.ok ||
            !respuesta.headers.get('Content-Type')?.includes('pdf')
        ) {
            throw new Error('pdf');
        }

        const archivo = new File(
            [await respuesta.blob()],
            `${titulo.replace(/\s+/g, '-').toLowerCase()}.pdf`,
            { type: 'application/pdf' },
        );

        if (navigator.canShare?.({ files: [archivo] })) {
            await navigator.share({ files: [archivo], title: titulo });

            return;
        }

        window.open(URL.createObjectURL(archivo), '_blank');
    } catch (e) {
        if ((e as Error).name !== 'AbortError') {
            toast.error(
                'No se pudo preparar el comprobante para compartir. Intenta imprimirlo.',
            );
        }
    }
}

export function ComprobanteDialogo({
    comprobante,
    alCerrar,
}: {
    comprobante: ComprobanteCaja | null;
    alCerrar: () => void;
}) {
    const c = comprobante;
    const cambio = c ? aCentavos(c.cambio) : 0;

    return (
        <Dialog open={c !== null} onOpenChange={(v) => !v && alCerrar()}>
            <DialogContent className="gap-0 bg-surface p-0 sm:max-w-md">
                {c && (
                    <>
                        <div className="flex flex-col items-center gap-2 border-b border-border px-6 pt-7 pb-5 text-center">
                            <CheckCircle2
                                className="size-10 text-success"
                                aria-hidden="true"
                            />
                            <DialogTitle className="font-display text-xl font-bold">
                                {c.repetido
                                    ? 'Este cobro ya estaba registrado'
                                    : 'Cobro registrado'}
                            </DialogTitle>
                            <DialogDescription className="text-sm text-muted-foreground">
                                {[
                                    c.venta ? `Venta ${c.venta.folio}` : null,
                                    ...c.colegiaturas.map(
                                        (col) =>
                                            `Recibo ${col.folios.join(', ')}`,
                                    ),
                                ]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </DialogDescription>
                            {cambio > 0 && (
                                <div className="mt-2 rounded-xl bg-secondary px-6 py-3">
                                    <p className="text-[13px] text-secondary-foreground">
                                        Entrega de cambio
                                    </p>
                                    <p className="cifras font-display text-4xl font-extrabold tracking-tight">
                                        {formatoMoneda(c.cambio)}
                                    </p>
                                </div>
                            )}
                        </div>
                        <dl className="grid gap-1.5 px-6 py-4 text-sm">
                            {c.colegiaturas.map((col) => (
                                <div
                                    key={col.id}
                                    className="flex justify-between gap-4"
                                >
                                    <dt className="min-w-0 truncate text-muted-foreground">
                                        {col.descripcion} · {col.alumno.nombre}
                                    </dt>
                                    <dd className="cifras">
                                        {formatoMoneda(col.importe)}
                                    </dd>
                                </div>
                            ))}
                            {c.venta && (
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">
                                        Artículos (
                                        {c.venta.detalles.reduce(
                                            (s, d) => s + d.cantidad,
                                            0,
                                        )}
                                        )
                                    </dt>
                                    <dd className="cifras">
                                        {formatoMoneda(c.venta.total)}
                                    </dd>
                                </div>
                            )}
                            {c.metodos.map((m) => (
                                <div
                                    key={m.metodo}
                                    className="flex justify-between gap-4 border-t border-border pt-1.5"
                                >
                                    <dt>{m.etiqueta}</dt>
                                    <dd className="cifras font-medium">
                                        {formatoMoneda(m.monto)}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                        <div className="grid grid-cols-3 gap-2 px-6 pb-4">
                            <a
                                href={urlsCaja.comprobantePdf(
                                    c.clave,
                                    'ticket',
                                )}
                                target="_blank"
                                rel="noopener"
                                className="flex h-14 flex-col items-center justify-center gap-0.5 rounded-lg border border-border text-[12.5px] font-medium hover:bg-accent"
                            >
                                <Printer
                                    className="size-4"
                                    aria-hidden="true"
                                />{' '}
                                Ticket 80 mm
                            </a>
                            <a
                                href={urlsCaja.comprobantePdf(c.clave, 'carta')}
                                target="_blank"
                                rel="noopener"
                                className="flex h-14 flex-col items-center justify-center gap-0.5 rounded-lg border border-border text-[12.5px] font-medium hover:bg-accent"
                            >
                                <FileText
                                    className="size-4"
                                    aria-hidden="true"
                                />{' '}
                                Hoja carta
                            </a>
                            <button
                                type="button"
                                onClick={() => void compartirComprobante(c)}
                                className="flex h-14 flex-col items-center justify-center gap-0.5 rounded-lg border border-border text-[12.5px] font-medium hover:bg-accent"
                            >
                                <Share2 className="size-4" aria-hidden="true" />{' '}
                                Compartir
                            </button>
                        </div>
                        <div className="px-6 pb-6">
                            <button
                                type="button"
                                autoFocus
                                onClick={alCerrar}
                                className="h-12 w-full rounded-lg bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
                            >
                                Nueva venta
                            </button>
                        </div>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}
