import { Link } from '@inertiajs/react';
import {
    AlertTriangle,
    FileText,
    Link2,
    LoaderCircle,
    PenLine,
    RotateCcw,
    ShieldCheck,
    ShieldOff,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { claseControl } from '@/components/sistema/campo';
import { Confirmar } from '@/components/sistema/confirmar';
import { Estado } from '@/components/sistema/estado';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatoFecha, formatoFechaHora } from '@/lib/formato';
import { cn } from '@/lib/utils';
import { DialogoEnlace } from './enlace-firma';
import { ErrorHttp, pedirJson } from './http';
import type { EnlaceFirma, ResumenConsentimiento, TutorBreve } from './tipos';
import { ETIQUETA_CONSENTIMIENTO } from './tipos';

type Datos = {
    actual: ResumenConsentimiento | null;
    historial: ResumenConsentimiento[];
    aviso: { id: number; version: string; titulo: string } | null;
    tutores: TutorBreve[];
    puede_gestionar: boolean;
    urls: { presencial: string; enlace: string };
};

/**
 * CONTRATO: estado del consentimiento de tratamiento de datos del alumno y
 * acciones para recabarlo (firma presencial o enlace remoto), descargar el
 * PDF y revocarlo.
 */
export function ConsentimientosAlumno({ alumnoId }: { alumnoId: number }) {
    const [datos, setDatos] = useState<Datos | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [generando, setGenerando] = useState<number | 'auto' | null>(null);
    const [enlace, setEnlace] = useState<EnlaceFirma | null>(null);
    const [revocar, setRevocar] = useState(false);
    const [motivo, setMotivo] = useState('');
    const [revocando, setRevocando] = useState(false);

    const cargar = useCallback(async () => {
        try {
            setError(null);
            setDatos(
                await pedirJson<Datos>(`/consentimientos/alumnos/${alumnoId}`),
            );
        } catch (e) {
            setError(
                e instanceof ErrorHttp
                    ? e.message
                    : 'No se pudo cargar el consentimiento.',
            );
        }
    }, [alumnoId]);

    useEffect(() => {
        void cargar();
    }, [cargar]);

    if (error) {
        return (
            <Vacio
                compacto
                icono={AlertTriangle}
                titulo="No se pudo cargar"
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
        return <Skeleton className="h-28 w-full rounded-xl" />;
    }

    const { actual, aviso, tutores, puede_gestionar: gestiona } = datos;
    const clave = actual ? actual.estado : 'sin';
    const etiqueta =
        ETIQUETA_CONSENTIMIENTO[clave] ?? ETIQUETA_CONSENTIMIENTO.sin;
    const desactualizado =
        actual?.estado === 'firmado' &&
        aviso &&
        actual.aviso_version !== aviso.version;

    const generar = async (tutorId: number | null) => {
        setGenerando(tutorId ?? 'auto');

        try {
            const r = await pedirJson<EnlaceFirma>(datos.urls.enlace, {
                metodo: 'POST',
                datos: { tutor_id: tutorId },
            });
            setEnlace(r);
            void cargar();
        } catch (e) {
            toast.error(
                e instanceof ErrorHttp
                    ? e.message
                    : 'No se pudo generar el enlace.',
            );
        } finally {
            setGenerando(null);
        }
    };

    const alRevocar = async () => {
        if (!actual?.url_revocar) {
            return;
        }

        setRevocando(true);

        try {
            const r = await pedirJson<{ message: string }>(actual.url_revocar, {
                metodo: 'POST',
                datos: { motivo },
            });
            toast.success(r.message);
            setRevocar(false);
            setMotivo('');
            void cargar();
        } catch (e) {
            toast.error(
                e instanceof ErrorHttp ? e.message : 'No se pudo revocar.',
            );
        } finally {
            setRevocando(false);
        }
    };

    const Icono =
        actual?.estado === 'firmado'
            ? ShieldCheck
            : actual?.estado === 'revocado'
              ? ShieldOff
              : FileText;

    return (
        <section
            aria-label="Consentimiento de tratamiento de datos"
            className="grid gap-4"
        >
            <div className="flex flex-wrap items-start gap-4">
                <span
                    className={cn(
                        'grid size-11 shrink-0 place-items-center rounded-xl',
                        actual?.estado === 'firmado'
                            ? 'bg-success-soft text-success'
                            : actual?.estado === 'revocado'
                              ? 'bg-danger-soft text-danger'
                              : 'bg-muted text-muted-foreground',
                    )}
                    aria-hidden="true"
                >
                    <Icono className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <p className="font-display text-[15px] font-semibold">
                            Aviso de privacidad y tratamiento de datos
                        </p>
                        <Estado tono={etiqueta.tono}>{etiqueta.texto}</Estado>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                        {actual?.estado === 'firmado' &&
                            `Firmó ${actual.firmante ?? 'el tutor'}${actual.parentesco ? ` (${actual.parentesco})` : ''} el ${formatoFechaHora(actual.firmado_en)}, ${actual.canal === 'remoto' ? 'desde su teléfono' : 'en la escuela'}. Aviso v${actual.aviso_version}. ${actual.acepta_uso_imagen ? 'Autoriza' : 'No autoriza'} uso de imagen.`}
                        {actual?.estado === 'pendiente' &&
                            `Se envió un enlace de firma; vence el ${formatoFecha(actual.expira_en)}.`}
                        {actual?.estado === 'revocado' &&
                            `Revocado el ${formatoFecha(actual.revocado_en)}: ${actual.motivo_revocacion}`}
                        {!actual &&
                            (aviso
                                ? 'Todavía no hay consentimiento firmado para este alumno.'
                                : 'Publica un aviso de privacidad para recabar consentimientos.')}
                    </p>
                    {desactualizado && (
                        <p className="mt-1 text-xs font-medium text-warning">
                            Se firmó la versión {actual.aviso_version}; la
                            vigente es la {aviso.version}. Conviene recabarlo de
                            nuevo.
                        </p>
                    )}
                </div>
            </div>

            <div className="flex flex-wrap gap-2">
                {actual?.url_pdf && (
                    <Button variant="outline" size="sm" asChild>
                        <a href={actual.url_pdf} target="_blank" rel="noopener">
                            <FileText aria-hidden="true" />
                            Ver PDF firmado
                        </a>
                    </Button>
                )}
                {gestiona && aviso && actual?.estado !== 'firmado' && (
                    <>
                        <Button size="sm" asChild>
                            <Link href={datos.urls.presencial}>
                                <PenLine aria-hidden="true" />
                                Firmar aquí
                            </Link>
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={generando !== null}
                            onClick={() => generar(tutores[0]?.id ?? null)}
                        >
                            {generando ? (
                                <LoaderCircle
                                    className="animate-spin"
                                    aria-hidden="true"
                                />
                            ) : (
                                <Link2 aria-hidden="true" />
                            )}
                            {actual?.estado === 'pendiente'
                                ? 'Generar enlace nuevo'
                                : 'Enviar enlace al tutor'}
                        </Button>
                    </>
                )}
                {gestiona && desactualizado && (
                    <Button size="sm" variant="outline" asChild>
                        <Link href={datos.urls.presencial}>
                            <PenLine aria-hidden="true" />
                            Firmar versión {aviso?.version}
                        </Link>
                    </Button>
                )}
                {gestiona && actual?.url_revocar && (
                    <Button
                        variant="ghost"
                        size="sm"
                        className="text-danger hover:bg-danger-soft hover:text-danger"
                        onClick={() => setRevocar(true)}
                    >
                        <ShieldOff aria-hidden="true" />
                        Revocar
                    </Button>
                )}
            </div>

            {datos.historial.length > 1 && (
                <details className="group text-sm">
                    <summary className="cursor-pointer text-[13px] text-muted-foreground hover:text-foreground">
                        Historial ({datos.historial.length})
                    </summary>
                    <ul className="mt-2 divide-y divide-border rounded-lg border border-border">
                        {datos.historial.map((h) => {
                            const e = ETIQUETA_CONSENTIMIENTO[h.estado];

                            return (
                                <li
                                    key={h.id}
                                    className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2"
                                >
                                    <Estado tono={e.tono}>{e.texto}</Estado>
                                    <span className="text-xs text-muted-foreground">
                                        {formatoFechaHora(
                                            h.firmado_en ?? h.creado_en,
                                        )}{' '}
                                        ·{' '}
                                        {h.canal === 'remoto'
                                            ? 'Enlace'
                                            : 'Presencial'}{' '}
                                        · v{h.aviso_version}
                                    </span>
                                    {h.url_pdf && (
                                        <a
                                            href={h.url_pdf}
                                            target="_blank"
                                            rel="noopener"
                                            className="ml-auto text-xs font-medium text-primary hover:underline"
                                        >
                                            PDF
                                        </a>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </details>
            )}

            <DialogoEnlace enlace={enlace} alCerrar={() => setEnlace(null)} />

            <Confirmar
                abierto={revocar}
                alCambiar={setRevocar}
                titulo="Revocar consentimiento"
                descripcion="El tutor retira su consentimiento. El PDF firmado se conserva como evidencia y queda marcado como revocado."
                accion="Revocar consentimiento"
                peligro
                procesando={revocando}
                alConfirmar={alRevocar}
            >
                <div className="grid gap-1.5">
                    <label
                        htmlFor={`motivo-${alumnoId}`}
                        className="text-[13px] font-medium"
                    >
                        Motivo
                    </label>
                    <textarea
                        id={`motivo-${alumnoId}`}
                        rows={3}
                        maxLength={300}
                        value={motivo}
                        onChange={(e) => setMotivo(e.target.value)}
                        placeholder="Ej. Solicitud por escrito del padre recibida el 3 de diciembre."
                        className={cn(claseControl, 'h-auto py-2')}
                    />
                </div>
            </Confirmar>
        </section>
    );
}
