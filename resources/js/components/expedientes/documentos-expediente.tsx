import {
    AlertTriangle,
    Camera,
    Check,
    ChevronRight,
    CircleDashed,
    Clock,
    FileText,
    FileUp,
    Image as IconoImagen,
    Plus,
    RotateCcw,
    X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Estado } from '@/components/sistema/estado';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatoFecha, formatoRelativo } from '@/lib/formato';
import { transicion } from '@/lib/movimiento';
import { cn } from '@/lib/utils';
import type { ModoCaptura } from './captura-documento';
import { CapturaDocumento } from './captura-documento';
import { ErrorHttp, pedirJson } from './http';
import type {
    DocumentoExpediente,
    EstadoRequisito,
    Expediente,
    Requisito,
} from './tipos';
import { ETIQUETA_ESTADO, TONO_ESTADO, estadoDocumento } from './tipos';
import { VisorDocumento } from './visor-documento';

const ICONO_ESTADO: Record<EstadoRequisito, typeof Check> = {
    falta: CircleDashed,
    pendiente: Clock,
    validado: Check,
    rechazado: X,
    vencido: AlertTriangle,
};

const FONDO_ICONO: Record<EstadoRequisito, string> = {
    falta: 'text-muted-foreground',
    pendiente: 'bg-info-soft text-info',
    validado: 'bg-success-soft text-success',
    rechazado: 'bg-danger-soft text-danger',
    vencido: 'bg-warning-soft text-warning',
};

/**
 * CONTRATO: lista y carga de documentos de un expediente de alumno o
 * empleado. Obtiene sus datos por JSON, así puede incrustarse en cualquier
 * página. La lista de requisitos sale del catálogo de la institución.
 */
export function DocumentosExpediente({
    tipo,
    id,
}: {
    tipo: 'alumno' | 'empleado';
    id: number;
}) {
    const url = `/expedientes/${tipo}/${id}/documentos`;
    const [datos, setDatos] = useState<Expediente | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [captura, setCaptura] = useState<{
        abierto: boolean;
        requisito: Requisito | null;
        modo: ModoCaptura;
        reemplaza: DocumentoExpediente | null;
    }>({
        abierto: false,
        requisito: null,
        modo: 'camara',
        reemplaza: null,
    });
    const [visor, setVisor] = useState<{
        abierto: boolean;
        documento: DocumentoExpediente | null;
    }>({ abierto: false, documento: null });

    const cargar = useCallback(
        async (senal?: AbortSignal) => {
            try {
                setError(null);
                setDatos(await pedirJson<Expediente>(url, { senal }));
            } catch (e) {
                if ((e as Error).name !== 'AbortError') {
                    setError(
                        e instanceof ErrorHttp
                            ? e.message
                            : 'No se pudo cargar el expediente.',
                    );
                }
            }
        },
        [url],
    );

    useEffect(() => {
        const control = new AbortController();
        void cargar(control.signal);

        return () => control.abort();
    }, [cargar]);

    if (error) {
        return (
            <Vacio
                compacto
                icono={AlertTriangle}
                titulo="No se pudo cargar el expediente"
                descripcion={error}
                accion={
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void cargar()}
                    >
                        <RotateCcw aria-hidden="true" />
                        Reintentar
                    </Button>
                }
            />
        );
    }

    if (!datos) {
        return (
            <div
                className="grid gap-2"
                aria-busy="true"
                aria-label="Cargando documentos"
            >
                <Skeleton className="h-14 w-full rounded-xl" />
                {Array.from({ length: 5 }, (_, i) => (
                    <Skeleton key={i} className="h-14 w-full rounded-lg" />
                ))}
            </div>
        );
    }

    const { requisitos, documentos, resumen, permisos, limites } = datos;
    const porId = new Map(documentos.map((d) => [d.id, d]));
    const sueltos = documentos.filter(
        (d) =>
            d.tipo_documento_id === null ||
            !requisitos.some((r) => r.id === d.tipo_documento_id),
    );
    const avance =
        resumen.obligatorios > 0 ? resumen.cumplidos / resumen.obligatorios : 1;

    const abrirCaptura = (requisito: Requisito | null, modo: ModoCaptura) =>
        setCaptura({ abierto: true, requisito, modo, reemplaza: null });
    const abrir = (documento: DocumentoExpediente) =>
        setVisor({ abierto: true, documento });

    const alGuardar = (documento: DocumentoExpediente, mensaje: string) => {
        toast.success(mensaje);
        void cargar();

        if (captura.reemplaza) {
            setVisor({ abierto: true, documento });
        }
    };

    return (
        <section className="grid gap-4" aria-label="Expediente digital">
            {/* Avance: barra de obligatorios con marca de latón en el borde de lo cumplido. */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <div className="min-w-0 flex-1 basis-56">
                    <div className="flex items-baseline justify-between gap-3">
                        <p className="text-sm font-medium text-foreground">
                            {resumen.completo ? (
                                'Expediente completo'
                            ) : (
                                <>
                                    <span className="cifras">
                                        {resumen.cumplidos}
                                    </span>{' '}
                                    de{' '}
                                    <span className="cifras">
                                        {resumen.obligatorios}
                                    </span>{' '}
                                    documentos obligatorios validados
                                </>
                            )}
                        </p>
                        <p className="text-xs text-muted-foreground">
                            {[
                                resumen.pendientes > 0 &&
                                    `${resumen.pendientes} por validar`,
                                resumen.vencidos > 0 &&
                                    `${resumen.vencidos} vencido${resumen.vencidos > 1 ? 's' : ''}`,
                            ]
                                .filter(Boolean)
                                .join(' · ')}
                        </p>
                    </div>
                    <div className="relative mt-2 h-2 overflow-hidden rounded-full bg-muted">
                        <motion.div
                            className={cn(
                                'absolute inset-y-0 left-0 rounded-full',
                                resumen.completo ? 'bg-success' : 'bg-primary',
                            )}
                            initial={false}
                            animate={{ width: `${avance * 100}%` }}
                            transition={transicion.resorteSuave}
                        />
                        {!resumen.completo && avance > 0 && (
                            <motion.span
                                aria-hidden="true"
                                className="absolute inset-y-0 w-1 rounded-full bg-brass"
                                initial={false}
                                animate={{
                                    left: `calc(${avance * 100}% - 4px)`,
                                }}
                                transition={transicion.resorteSuave}
                            />
                        )}
                    </div>
                </div>
                {permisos.subir && (
                    <div className="flex w-full gap-2 sm:w-auto">
                        <Button
                            className="h-10 flex-1 sm:flex-none"
                            onClick={() => abrirCaptura(null, 'camara')}
                        >
                            <Camera aria-hidden="true" />
                            Tomar foto
                        </Button>
                        <Button
                            variant="outline"
                            className="h-10 flex-1 sm:flex-none"
                            onClick={() => abrirCaptura(null, 'archivo')}
                        >
                            <FileUp aria-hidden="true" />
                            Subir archivo
                        </Button>
                    </div>
                )}
            </div>

            {requisitos.length === 0 && documentos.length === 0 ? (
                <Vacio
                    compacto
                    icono={FileText}
                    titulo="Sin documentos todavía"
                    descripcion="Configura en el catálogo qué documentos se piden, o agrega el primero con una foto."
                    accion={
                        permisos.subir ? (
                            <Button
                                size="sm"
                                onClick={() => abrirCaptura(null, 'camara')}
                            >
                                <Plus aria-hidden="true" />
                                Agregar documento
                            </Button>
                        ) : undefined
                    }
                />
            ) : (
                <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
                    {requisitos.map((r) => {
                        const Icono = ICONO_ESTADO[r.estado];
                        const documento = r.documento_id
                            ? porId.get(r.documento_id)
                            : undefined;

                        return (
                            <li
                                key={r.id}
                                className="flex min-h-16 items-center gap-3 px-3 py-2.5 sm:px-4"
                            >
                                <span
                                    className={cn(
                                        'grid size-8 shrink-0 place-items-center rounded-full',
                                        FONDO_ICONO[r.estado],
                                        r.estado === 'falta' &&
                                            r.obligatorio &&
                                            'text-brass',
                                    )}
                                    aria-hidden="true"
                                >
                                    <Icono
                                        className="size-4"
                                        strokeWidth={
                                            r.estado === 'validado' ? 2.6 : 2
                                        }
                                    />
                                </span>
                                <button
                                    type="button"
                                    disabled={!documento}
                                    onClick={() =>
                                        documento && abrir(documento)
                                    }
                                    className="min-w-0 flex-1 rounded-md text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30 disabled:cursor-default"
                                >
                                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                        <span className="text-sm font-medium text-foreground">
                                            {r.nombre}
                                        </span>
                                        {!r.obligatorio && (
                                            <span className="text-xs text-muted-foreground">
                                                Opcional
                                            </span>
                                        )}
                                    </span>
                                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                                        {documento
                                            ? [
                                                  documento.origen === 'camara'
                                                      ? 'Foto'
                                                      : documento.es_pdf
                                                        ? 'PDF'
                                                        : 'Archivo',
                                                  documento.subido_en &&
                                                      formatoRelativo(
                                                          documento.subido_en,
                                                      ),
                                                  r.vence_en &&
                                                      `${r.estado === 'vencido' ? 'Venció' : 'Vence'} ${formatoFecha(r.vence_en)}`,
                                                  r.total > 1 &&
                                                      `${r.total} archivos`,
                                              ]
                                                  .filter(Boolean)
                                                  .join(' · ')
                                            : (r.descripcion ??
                                              (r.obligatorio
                                                  ? 'Pendiente de entregar'
                                                  : 'Si aplica'))}
                                    </span>
                                    {documento?.estado === 'rechazado' &&
                                        documento.observaciones && (
                                            <span className="mt-1 block text-xs text-danger">
                                                {documento.observaciones}
                                            </span>
                                        )}
                                </button>
                                <span className="hidden sm:block">
                                    <Estado tono={TONO_ESTADO[r.estado]}>
                                        {ETIQUETA_ESTADO[r.estado]}
                                    </Estado>
                                </span>
                                {documento &&
                                r.estado !== 'rechazado' &&
                                r.estado !== 'vencido' ? (
                                    <button
                                        type="button"
                                        onClick={() => abrir(documento)}
                                        aria-label={`Ver ${r.nombre}`}
                                        className="grid size-10 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                                    >
                                        <ChevronRight
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </button>
                                ) : permisos.subir ? (
                                    <span className="flex shrink-0 gap-1">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                abrirCaptura(r, 'camara')
                                            }
                                            aria-label={`Tomar foto de ${r.nombre}`}
                                            title="Tomar foto"
                                            className="grid size-10 place-items-center rounded-md border border-border text-foreground hover:border-primary hover:bg-accent"
                                        >
                                            <Camera
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                abrirCaptura(r, 'archivo')
                                            }
                                            aria-label={`Subir archivo de ${r.nombre}`}
                                            title="Subir archivo"
                                            className="grid size-10 place-items-center rounded-md border border-border text-foreground hover:border-primary hover:bg-accent"
                                        >
                                            <FileUp
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        </button>
                                    </span>
                                ) : null}
                            </li>
                        );
                    })}
                    {sueltos.map((d) => {
                        const estado = estadoDocumento(d);
                        const Icono = d.es_imagen ? IconoImagen : FileText;

                        return (
                            <li key={`d${d.id}`}>
                                <button
                                    type="button"
                                    onClick={() => abrir(d)}
                                    className="flex min-h-16 w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-accent/50 sm:px-4"
                                >
                                    <span
                                        className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"
                                        aria-hidden="true"
                                    >
                                        <Icono className="size-4" />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-sm font-medium">
                                            {d.nombre}
                                        </span>
                                        <span className="block text-xs text-muted-foreground">
                                            Documento adicional
                                            {d.subido_en
                                                ? ` · ${formatoRelativo(d.subido_en)}`
                                                : ''}
                                        </span>
                                    </span>
                                    <span className="hidden sm:block">
                                        <Estado tono={TONO_ESTADO[estado]}>
                                            {ETIQUETA_ESTADO[estado]}
                                        </Estado>
                                    </span>
                                    <ChevronRight
                                        className="size-4 shrink-0 text-muted-foreground"
                                        aria-hidden="true"
                                    />
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}

            <CapturaDocumento
                abierto={captura.abierto}
                alCambiar={(v) => setCaptura((c) => ({ ...c, abierto: v }))}
                url={
                    captura.reemplaza
                        ? `/expedientes/documentos/${captura.reemplaza.id}/reemplazar`
                        : url
                }
                requisitos={requisitos}
                requisitoInicial={captura.requisito}
                modoInicial={captura.modo}
                reemplaza={captura.reemplaza}
                limites={limites}
                alGuardar={alGuardar}
            />

            <VisorDocumento
                abierto={visor.abierto}
                documento={visor.documento}
                alCambiar={(v) => setVisor((x) => ({ ...x, abierto: v }))}
                permisos={permisos}
                alActualizar={(d) => {
                    setVisor({ abierto: true, documento: d });
                    void cargar();
                }}
                alEliminar={() => {
                    setVisor((x) => ({ ...x, abierto: false }));
                    void cargar();
                }}
                alReemplazar={(d) => {
                    setVisor((x) => ({ ...x, abierto: false }));
                    setCaptura({
                        abierto: true,
                        requisito:
                            requisitos.find(
                                (r) => r.id === d.tipo_documento_id,
                            ) ?? null,
                        modo: 'camara',
                        reemplaza: d,
                    });
                }}
            />
        </section>
    );
}
