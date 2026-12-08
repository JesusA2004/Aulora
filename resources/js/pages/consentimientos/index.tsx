import { Link, router } from '@inertiajs/react';
import {
    FileText,
    Link2,
    LoaderCircle,
    PenLine,
    ScrollText,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConsentimientosAlumno } from '@/components/expedientes/consentimientos-alumno';
import {
    AccionesEnlace,
    DialogoEnlace,
} from '@/components/expedientes/enlace-firma';
import { ErrorHttp, pedirJson } from '@/components/expedientes/http';
import { NavExpedientes } from '@/components/expedientes/nav-expedientes';
import type {
    EnlaceFirma,
    ResumenConsentimiento,
    TutorBreve,
} from '@/components/expedientes/tipos';
import { ETIQUETA_CONSENTIMIENTO } from '@/components/expedientes/tipos';
import {
    BusquedaServidor,
    FiltroSegmentado,
} from '@/components/sistema/busqueda';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado } from '@/components/sistema/estado';
import { Paginacion } from '@/components/sistema/paginacion';
import { PanelLateral } from '@/components/sistema/panel-lateral';
import type { ColumnDef } from '@/components/sistema/tabla-datos';
import { TablaDatos } from '@/components/sistema/tabla-datos';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import { formatoFecha } from '@/lib/formato';
import type { Paginado } from '@/types/ui';

type Fila = {
    id: number;
    nombre: string;
    matricula: string;
    grupo: string | null;
    tutores: TutorBreve[];
    consentimiento: ResumenConsentimiento | null;
};

type Props = {
    alumnos: Paginado<Fila>;
    filtros: { estado: string; buscar: string };
    totales: Record<string, number>;
    aviso: {
        id: number;
        version: string;
        titulo: string;
        publicado_en: string | null;
    } | null;
};

type EnlaceMasivo = EnlaceFirma & { alumno_id: number; alumno: string };

export default function Consentimientos({
    alumnos,
    filtros,
    totales,
    aviso,
}: Props) {
    const [detalle, setDetalle] = useState<{
        abierto: boolean;
        fila: Fila | null;
    }>({ abierto: false, fila: null });
    const [enlace, setEnlace] = useState<EnlaceFirma | null>(null);
    const [generando, setGenerando] = useState<number | 'masivo' | null>(null);
    const [masivos, setMasivos] = useState<EnlaceMasivo[] | null>(null);

    const recargar = () => router.reload({ only: ['alumnos', 'totales'] });

    const generar = async (fila: Fila) => {
        setGenerando(fila.id);

        try {
            setEnlace(
                await pedirJson<EnlaceFirma>(
                    `/consentimientos/alumnos/${fila.id}/enlace`,
                    {
                        metodo: 'POST',
                        datos: { tutor_id: fila.tutores[0]?.id ?? null },
                    },
                ),
            );
            recargar();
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

    const generarMasivo = async (filas: Fila[], limpiar: () => void) => {
        setGenerando('masivo');

        try {
            const r = await pedirJson<{
                message: string;
                enlaces: EnlaceMasivo[];
            }>('/consentimientos/enlaces', {
                metodo: 'POST',
                datos: { alumnos: filas.map((f) => f.id) },
            });
            toast.success(r.message);
            setMasivos(r.enlaces);
            limpiar();
            recargar();
        } catch (e) {
            toast.error(
                e instanceof ErrorHttp
                    ? e.message
                    : 'No se pudieron generar los enlaces.',
            );
        } finally {
            setGenerando(null);
        }
    };

    const columnas: ColumnDef<Fila>[] = [
        {
            id: 'alumno',
            header: 'Alumno',
            meta: { etiqueta: 'Alumno', fija: true },
            cell: ({ row }) => (
                <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">
                        {row.original.nombre}
                    </p>
                    <p className="cifras text-xs text-muted-foreground">
                        {row.original.matricula}
                    </p>
                </div>
            ),
        },
        {
            id: 'grupo',
            header: 'Grupo',
            meta: { etiqueta: 'Grupo' },
            cell: ({ row }) =>
                row.original.grupo ?? (
                    <span className="text-muted-foreground">—</span>
                ),
        },
        {
            id: 'tutor',
            header: 'Tutor',
            meta: { etiqueta: 'Tutor' },
            cell: ({ row }) => {
                const t = row.original.tutores[0];

                return t ? (
                    <div className="min-w-0">
                        <p className="truncate">{t.nombre}</p>
                        <p className="text-xs text-muted-foreground">
                            {[t.parentesco, t.telefono]
                                .filter(Boolean)
                                .join(' · ')}
                        </p>
                    </div>
                ) : (
                    <span className="text-xs text-warning">
                        Sin tutor registrado
                    </span>
                );
            },
        },
        {
            id: 'estado',
            header: 'Estado',
            meta: { etiqueta: 'Estado' },
            cell: ({ row }) => {
                const c = row.original.consentimiento;
                const e = ETIQUETA_CONSENTIMIENTO[c?.estado ?? 'sin'];
                const desactualizado =
                    c?.estado === 'firmado' &&
                    aviso &&
                    c.aviso_version !== aviso.version;

                return (
                    <div className="grid justify-items-start gap-0.5">
                        <Estado tono={e.tono}>{e.texto}</Estado>
                        <span className="text-xs text-muted-foreground">
                            {c?.estado === 'firmado' &&
                                `${formatoFecha(c.firmado_en)} · v${c.aviso_version}`}
                            {c?.estado === 'pendiente' &&
                                `Vence ${formatoFecha(c.expira_en)}`}
                            {c?.estado === 'revocado' &&
                                formatoFecha(c.revocado_en)}
                        </span>
                        {desactualizado && (
                            <span className="text-xs font-medium text-warning">
                                Aviso anterior
                            </span>
                        )}
                    </div>
                );
            },
        },
        {
            id: 'acciones',
            header: () => <span className="sr-only">Acciones</span>,
            enableHiding: false,
            meta: { className: 'w-0', fija: true },
            cell: ({ row }) => {
                const c = row.original.consentimiento;

                return (
                    <div
                        className="flex justify-end gap-1"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {c?.url_pdf && (
                            <Button variant="ghost" size="icon" asChild>
                                <a
                                    href={c.url_pdf}
                                    target="_blank"
                                    rel="noopener"
                                    aria-label={`PDF de ${row.original.nombre}`}
                                    title="Ver PDF"
                                >
                                    <FileText aria-hidden="true" />
                                </a>
                            </Button>
                        )}
                        {aviso && c?.estado !== 'firmado' && (
                            <>
                                <Button variant="ghost" size="icon" asChild>
                                    <Link
                                        href={`/consentimientos/alumnos/${row.original.id}/presencial`}
                                        aria-label={`Firmar aquí: ${row.original.nombre}`}
                                        title="Firmar aquí"
                                    >
                                        <PenLine aria-hidden="true" />
                                    </Link>
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    disabled={generando !== null}
                                    onClick={() => generar(row.original)}
                                    aria-label={`Enviar enlace a tutor de ${row.original.nombre}`}
                                    title="Enviar enlace"
                                >
                                    {generando === row.original.id ? (
                                        <LoaderCircle
                                            className="animate-spin"
                                            aria-hidden="true"
                                        />
                                    ) : (
                                        <Link2 aria-hidden="true" />
                                    )}
                                </Button>
                            </>
                        )}
                    </div>
                );
            },
        },
    ];

    return (
        <>
            <EncabezadoPagina
                titulo="Consentimientos"
                descripcion={
                    aviso
                        ? `Aviso de privacidad vigente: versión ${aviso.version}${aviso.publicado_en ? `, publicado el ${formatoFecha(aviso.publicado_en)}` : ''}.`
                        : 'Publica el aviso de privacidad para empezar a recabar firmas.'
                }
                migas={[
                    { titulo: 'Expedientes', href: '/expedientes' },
                    { titulo: 'Consentimientos' },
                ]}
                acciones={
                    <Button variant="outline" asChild>
                        <Link href="/consentimientos/aviso">
                            <ScrollText aria-hidden="true" />
                            Aviso de privacidad
                        </Link>
                    </Button>
                }
                debajo={<NavExpedientes />}
            />

            {!aviso && (
                <div className="mb-5 rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning">
                    No hay un aviso de privacidad vigente.{' '}
                    <Link
                        href="/consentimientos/aviso"
                        className="font-semibold underline underline-offset-4"
                    >
                        Revísalo y publícalo
                    </Link>{' '}
                    para recabar consentimientos.
                </div>
            )}

            <TablaDatos
                columnas={columnas}
                datos={alumnos.data}
                idFila={(f) => String(f.id)}
                seleccionable={Boolean(aviso)}
                alSeleccionarFila={(fila) =>
                    setDetalle({ abierto: true, fila })
                }
                filaActiva={
                    detalle.abierto && detalle.fila
                        ? String(detalle.fila.id)
                        : null
                }
                claveAlmacen="consentimientos"
                visibilidadInicial={
                    typeof window !== 'undefined' && window.innerWidth < 640
                        ? { grupo: false, tutor: false }
                        : undefined
                }
                herramientas={
                    <div className="flex flex-wrap items-center gap-2">
                        <BusquedaServidor
                            valorInicial={filtros.buscar}
                            marcador="Buscar alumno o matrícula"
                            soloProps={['alumnos', 'filtros']}
                        />
                        <FiltroSegmentado
                            parametro="estado"
                            valor={filtros.estado}
                            soloProps={['alumnos', 'filtros']}
                            opciones={[
                                {
                                    valor: '',
                                    etiqueta: 'Todos',
                                    total: totales[''],
                                },
                                {
                                    valor: 'sin',
                                    etiqueta: 'Sin firmar',
                                    total: totales.sin,
                                },
                                {
                                    valor: 'pendiente',
                                    etiqueta: 'Enlace enviado',
                                    total: totales.pendiente,
                                },
                                {
                                    valor: 'firmado',
                                    etiqueta: 'Firmados',
                                    total: totales.firmado,
                                },
                                {
                                    valor: 'revocado',
                                    etiqueta: 'Revocados',
                                    total: totales.revocado,
                                },
                            ]}
                        />
                    </div>
                }
                accionesMasivas={(filas, limpiar) => (
                    <Button
                        size="sm"
                        disabled={generando !== null}
                        onClick={() => generarMasivo(filas, limpiar)}
                    >
                        {generando === 'masivo' ? (
                            <LoaderCircle
                                className="animate-spin"
                                aria-hidden="true"
                            />
                        ) : (
                            <Link2 aria-hidden="true" />
                        )}
                        Generar {filas.length} enlace
                        {filas.length === 1 ? '' : 's'} de firma
                    </Button>
                )}
                vacio={
                    <Vacio
                        icono={Users}
                        titulo={
                            filtros.buscar || filtros.estado
                                ? 'Ningún alumno coincide'
                                : 'No hay alumnos activos'
                        }
                        descripcion={
                            filtros.buscar || filtros.estado
                                ? 'Prueba con otro filtro o búsqueda.'
                                : 'Cuando inscribas alumnos aparecerán aquí con el estado de su consentimiento.'
                        }
                    />
                }
            />
            <Paginacion pagina={alumnos} />

            <PanelLateral
                abierto={detalle.abierto}
                alCambiar={(v) => {
                    setDetalle((d) => ({ ...d, abierto: v }));

                    if (!v) {
                        recargar();
                    }
                }}
                titulo={detalle.fila?.nombre ?? ''}
                subtitulo={
                    detalle.fila
                        ? `${detalle.fila.matricula}${detalle.fila.grupo ? ` · ${detalle.fila.grupo}` : ''}`
                        : undefined
                }
            >
                {detalle.fila && (
                    <ConsentimientosAlumno
                        key={detalle.fila.id}
                        alumnoId={detalle.fila.id}
                    />
                )}
            </PanelLateral>

            <DialogoEnlace enlace={enlace} alCerrar={() => setEnlace(null)} />

            <PanelLateral
                abierto={masivos !== null}
                alCambiar={(v) => !v && setMasivos(null)}
                titulo="Enlaces de firma generados"
                subtitulo="Envía cada enlace a su tutor. No se vuelven a mostrar: si cierras este panel, genera otros."
            >
                <ul className="grid gap-4">
                    {masivos?.map((m) => (
                        <li
                            key={m.alumno_id}
                            className="grid gap-2 border-b border-border pb-4 last:border-0"
                        >
                            <div>
                                <p className="text-sm font-medium">
                                    {m.alumno}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    {m.tutor ?? 'Sin tutor registrado'}
                                </p>
                            </div>
                            <AccionesEnlace enlace={m} compacto />
                        </li>
                    ))}
                </ul>
            </PanelLateral>
        </>
    );
}
