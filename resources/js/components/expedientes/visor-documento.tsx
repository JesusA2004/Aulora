import {
    Check,
    Copy,
    Download,
    ExternalLink,
    FileWarning,
    LoaderCircle,
    RefreshCw,
    Trash2,
    X,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { claseControl } from '@/components/sistema/campo';
import { Confirmar } from '@/components/sistema/confirmar';
import { Estado } from '@/components/sistema/estado';
import { ListaDatos, PanelLateral } from '@/components/sistema/panel-lateral';
import { Button } from '@/components/ui/button';
import { useClipboard } from '@/hooks/use-clipboard';
import { formatoFecha, formatoFechaHora } from '@/lib/formato';
import { cn } from '@/lib/utils';
import { ErrorHttp, pedirJson } from './http';
import { tamanoLegible } from './imagen';
import type { DocumentoExpediente } from './tipos';
import { ETIQUETA_ESTADO, TONO_ESTADO, estadoDocumento } from './tipos';

const ORIGEN: Record<string, string> = {
    archivo: 'Archivo',
    camara: 'Foto con cámara',
    firma: 'Firma electrónica',
};

/**
 * Vista previa de un documento (imagen o PDF servido por ruta autenticada)
 * con su revisión: validar, rechazar con observaciones, reemplazar o eliminar.
 */
export function VisorDocumento({
    documento,
    abierto,
    alCambiar,
    permisos,
    alActualizar,
    alEliminar,
    alReemplazar,
}: {
    documento: DocumentoExpediente | null;
    abierto: boolean;
    alCambiar: (abierto: boolean) => void;
    permisos: { subir: boolean; validar: boolean; eliminar: boolean };
    alActualizar: (documento: DocumentoExpediente) => void;
    alEliminar: (documento: DocumentoExpediente) => void;
    alReemplazar?: (documento: DocumentoExpediente) => void;
}) {
    const [rechazando, setRechazando] = useState(false);
    const [observaciones, setObservaciones] = useState('');
    const [procesando, setProcesando] = useState<
        null | 'validar' | 'rechazar' | 'eliminar'
    >(null);
    const [confirmarEliminar, setConfirmarEliminar] = useState(false);
    const [cargado, setCargado] = useState(false);
    const [, copiar] = useClipboard();

    if (!documento) {
        return (
            <PanelLateral
                abierto={false}
                alCambiar={alCambiar}
                titulo=""
                children={null}
            />
        );
    }

    const estado = estadoDocumento(documento);

    const revisar = async (nuevo: 'validado' | 'rechazado') => {
        setProcesando(nuevo === 'validado' ? 'validar' : 'rechazar');

        try {
            const r = await pedirJson<{
                message: string;
                documento: DocumentoExpediente;
            }>(`/expedientes/documentos/${documento.id}/revision`, {
                metodo: 'PATCH',
                datos: {
                    estado: nuevo,
                    observaciones: nuevo === 'rechazado' ? observaciones : null,
                },
            });
            toast.success(r.message);
            setRechazando(false);
            setObservaciones('');
            alActualizar(r.documento);
        } catch (e) {
            toast.error(
                e instanceof ErrorHttp
                    ? e.message
                    : 'No se pudo guardar la revisión.',
            );
        } finally {
            setProcesando(null);
        }
    };

    const eliminar = async () => {
        setProcesando('eliminar');

        try {
            const r = await pedirJson<{ message: string }>(
                `/expedientes/documentos/${documento.id}`,
                { metodo: 'DELETE' },
            );
            toast.success(r.message);
            setConfirmarEliminar(false);
            alEliminar(documento);
        } catch (e) {
            toast.error(
                e instanceof ErrorHttp ? e.message : 'No se pudo eliminar.',
            );
        } finally {
            setProcesando(null);
        }
    };

    return (
        <>
            <PanelLateral
                abierto={abierto}
                alCambiar={(v) => {
                    if (!v) {
                        setRechazando(false);
                        setCargado(false);
                    }

                    alCambiar(v);
                }}
                ancho="lg"
                titulo={documento.nombre}
                subtitulo={
                    documento.tipo && documento.tipo !== documento.nombre
                        ? documento.tipo
                        : `Subido ${formatoFechaHora(documento.subido_en)}`
                }
                encabezado={
                    <Estado tono={TONO_ESTADO[estado]}>
                        {ETIQUETA_ESTADO[estado]}
                    </Estado>
                }
                pie={
                    permisos.validar && !rechazando ? (
                        <div className="flex w-full flex-wrap items-center justify-end gap-2">
                            {documento.estado !== 'rechazado' && (
                                <Button
                                    variant="outline"
                                    onClick={() => setRechazando(true)}
                                    disabled={procesando !== null}
                                >
                                    <X aria-hidden="true" />
                                    Rechazar
                                </Button>
                            )}
                            {documento.estado !== 'validado' && (
                                <Button
                                    onClick={() => revisar('validado')}
                                    disabled={procesando !== null}
                                >
                                    {procesando === 'validar' ? (
                                        <LoaderCircle
                                            className="animate-spin"
                                            aria-hidden="true"
                                        />
                                    ) : (
                                        <Check aria-hidden="true" />
                                    )}
                                    Validar documento
                                </Button>
                            )}
                        </div>
                    ) : undefined
                }
            >
                <div className="grid gap-5">
                    {documento.estado === 'rechazado' &&
                        documento.observaciones && (
                            <div className="rounded-lg border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger">
                                <p className="font-medium">
                                    Motivo del rechazo
                                </p>
                                <p className="mt-0.5 text-foreground">
                                    {documento.observaciones}
                                </p>
                            </div>
                        )}

                    {rechazando && (
                        <div className="grid gap-2 rounded-lg border border-border bg-background p-4">
                            <label
                                htmlFor="observaciones-rechazo"
                                className="text-[13px] font-medium"
                            >
                                ¿Qué hay que corregir?
                            </label>
                            <textarea
                                id="observaciones-rechazo"
                                autoFocus
                                rows={3}
                                maxLength={500}
                                value={observaciones}
                                onChange={(e) =>
                                    setObservaciones(e.target.value)
                                }
                                placeholder="Ej. La foto está borrosa; vuelve a tomarla con buena luz."
                                className={cn(claseControl, 'h-auto py-2')}
                            />
                            <div className="flex justify-end gap-2">
                                <Button
                                    variant="ghost"
                                    onClick={() => setRechazando(false)}
                                >
                                    Volver
                                </Button>
                                <Button
                                    variant="destructive"
                                    disabled={
                                        observaciones.trim().length < 3 ||
                                        procesando !== null
                                    }
                                    onClick={() => revisar('rechazado')}
                                >
                                    {procesando === 'rechazar' && (
                                        <LoaderCircle
                                            className="animate-spin"
                                            aria-hidden="true"
                                        />
                                    )}
                                    Rechazar documento
                                </Button>
                            </div>
                        </div>
                    )}

                    <div className="relative overflow-hidden rounded-lg border border-border bg-muted">
                        {!cargado &&
                            (documento.es_imagen || documento.es_pdf) && (
                                <div className="absolute inset-0 grid place-items-center">
                                    <LoaderCircle
                                        className="size-5 animate-spin text-muted-foreground"
                                        aria-label="Cargando vista previa"
                                    />
                                </div>
                            )}
                        {documento.es_imagen ? (
                            <img
                                src={documento.url_ver}
                                alt={documento.nombre}
                                onLoad={() => setCargado(true)}
                                className={cn(
                                    'mx-auto max-h-[62vh] w-auto object-contain transition-opacity',
                                    cargado ? 'opacity-100' : 'opacity-0',
                                )}
                            />
                        ) : documento.es_pdf ? (
                            <iframe
                                src={documento.url_ver}
                                title={`Vista previa de ${documento.nombre}`}
                                onLoad={() => setCargado(true)}
                                className="h-[62vh] w-full bg-surface"
                            />
                        ) : (
                            <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                                <FileWarning
                                    className="size-6 text-muted-foreground"
                                    aria-hidden="true"
                                />
                                <p className="text-sm text-muted-foreground">
                                    Este formato no tiene vista previa en el
                                    navegador. Descárgalo para abrirlo.
                                </p>
                            </div>
                        )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" size="sm" asChild>
                            <a href={documento.url_descargar}>
                                <Download aria-hidden="true" />
                                Descargar
                            </a>
                        </Button>
                        <Button variant="outline" size="sm" asChild>
                            <a
                                href={documento.url_ver}
                                target="_blank"
                                rel="noopener"
                            >
                                <ExternalLink aria-hidden="true" />
                                Abrir en pestaña
                            </a>
                        </Button>
                        {permisos.subir &&
                            alReemplazar &&
                            documento.origen !== 'firma' && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => alReemplazar(documento)}
                                >
                                    <RefreshCw aria-hidden="true" />
                                    Reemplazar
                                </Button>
                            )}
                        {permisos.eliminar && (
                            <Button
                                variant="ghost"
                                size="sm"
                                className="text-danger hover:bg-danger-soft hover:text-danger sm:ml-auto"
                                onClick={() => setConfirmarEliminar(true)}
                            >
                                <Trash2 aria-hidden="true" />
                                Eliminar
                            </Button>
                        )}
                    </div>

                    <ListaDatos
                        datos={[
                            {
                                etiqueta: 'Origen',
                                valor:
                                    ORIGEN[documento.origen] ??
                                    documento.origen,
                            },
                            {
                                etiqueta: 'Tamaño',
                                valor: tamanoLegible(documento.tamano),
                            },
                            {
                                etiqueta: 'Subido por',
                                valor: documento.subido_por ?? '—',
                            },
                            {
                                etiqueta: 'Fecha de carga',
                                valor: formatoFechaHora(documento.subido_en),
                            },
                            {
                                etiqueta: 'Vence',
                                valor: documento.vence_en
                                    ? formatoFecha(documento.vence_en)
                                    : 'Sin vigencia',
                            },
                            {
                                etiqueta: 'Revisado',
                                valor: documento.revisado_en
                                    ? formatoFechaHora(documento.revisado_en)
                                    : 'Sin revisar',
                            },
                        ]}
                    />
                    <div>
                        <p className="text-xs text-muted-foreground">
                            Huella SHA-256 (integridad del archivo)
                        </p>
                        <button
                            type="button"
                            onClick={async () =>
                                (await copiar(documento.hash)) &&
                                toast.success('Huella copiada')
                            }
                            className="group mt-1 flex w-full items-center gap-2 rounded-md bg-muted/70 px-2.5 py-1.5 text-left"
                        >
                            <code className="min-w-0 flex-1 truncate font-mono text-xs text-foreground">
                                {documento.hash}
                            </code>
                            <Copy
                                className="size-3.5 shrink-0 text-muted-foreground group-hover:text-foreground"
                                aria-hidden="true"
                            />
                            <span className="sr-only">Copiar huella</span>
                        </button>
                    </div>
                </div>
            </PanelLateral>

            <Confirmar
                abierto={confirmarEliminar}
                alCambiar={setConfirmarEliminar}
                titulo="¿Eliminar este documento?"
                descripcion="Deja de contar para el expediente. La bitácora conserva el registro de quién lo eliminó."
                accion="Eliminar documento"
                peligro
                procesando={procesando === 'eliminar'}
                alConfirmar={eliminar}
            />
        </>
    );
}
