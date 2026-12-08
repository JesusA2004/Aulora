import { Link } from '@inertiajs/react';
import { HeartPulse, Phone, ShieldAlert, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DatoRestringido } from '@/components/escolar/dato-restringido';
import type { AlumnoFila, AlumnoResumen } from '@/components/escolar/tipos';
import { obtenerJson, urlsEscolar } from '@/components/escolar/url';
import { Estado, tonoPorEstado } from '@/components/sistema/estado';
import { ListaDatos, PanelLateral } from '@/components/sistema/panel-lateral';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatoFecha } from '@/lib/formato';

/**
 * Resumen del expediente sin salir del listado. Pide el detalle al abrir
 * (los datos sensibles llegan ya enmascarados desde el servidor).
 */
export function PanelAlumno({
    alumno,
    alCerrar,
    datosSensibles,
}: {
    alumno: AlumnoFila | null;
    alCerrar: () => void;
    datosSensibles: boolean;
}) {
    const [resumen, setResumen] = useState<AlumnoResumen | null>(null);
    const [error, setError] = useState(false);

    useEffect(() => {
        if (!alumno) {
            return;
        }

        const control = new AbortController();
        setResumen(null);
        setError(false);
        obtenerJson<AlumnoResumen>(
            urlsEscolar.resumen(alumno.id),
            control.signal,
        )
            .then(setResumen)
            .catch((e: unknown) => {
                if (!(e instanceof DOMException && e.name === 'AbortError')) {
                    setError(true);
                }
            });

        return () => control.abort();
    }, [alumno]);

    return (
        <PanelLateral
            abierto={alumno !== null}
            alCambiar={(v) => !v && alCerrar()}
            titulo={alumno?.nombre_completo ?? ''}
            subtitulo={alumno ? `Matrícula ${alumno.matricula}` : undefined}
            encabezado={
                alumno && (
                    <div className="flex flex-wrap items-center gap-2">
                        <Estado tono={tonoPorEstado[alumno.estatus]}>
                            {alumno.estatus_etiqueta}
                        </Estado>
                        {alumno.grupo && (
                            <span className="text-sm text-muted-foreground">
                                {alumno.grupo.etiqueta} ·{' '}
                                {alumno.grupo.nivel_etiqueta}
                            </span>
                        )}
                    </div>
                )
            }
            pie={
                alumno && (
                    <Button asChild>
                        <Link href={urlsEscolar.alumno(alumno.id)}>
                            Abrir expediente
                        </Link>
                    </Button>
                )
            }
        >
            {error && (
                <p className="text-sm text-danger">
                    No se pudo cargar el expediente. Cierra el panel e intenta
                    de nuevo.
                </p>
            )}
            {!error && !resumen && (
                <div
                    className="grid gap-4"
                    aria-busy="true"
                    aria-label="Cargando expediente"
                >
                    {Array.from({ length: 5 }, (_, i) => (
                        <Skeleton key={i} className="h-10 w-full" />
                    ))}
                </div>
            )}
            {resumen && (
                <div className="grid gap-7">
                    <section aria-labelledby="panel-datos">
                        <h3
                            id="panel-datos"
                            className="mb-3 font-display text-sm font-semibold"
                        >
                            Datos generales
                        </h3>
                        <ListaDatos
                            datos={[
                                {
                                    etiqueta: 'CURP',
                                    valor: resumen.curp ? (
                                        <span className="font-mono text-[13px]">
                                            {resumen.curp}
                                        </span>
                                    ) : (
                                        '—'
                                    ),
                                },
                                {
                                    etiqueta: 'Fecha de nacimiento',
                                    valor: datosSensibles ? (
                                        resumen.fecha_nacimiento ? (
                                            `${formatoFecha(resumen.fecha_nacimiento)} (${resumen.edad} años)`
                                        ) : (
                                            '—'
                                        )
                                    ) : (
                                        <DatoRestringido />
                                    ),
                                },
                                {
                                    etiqueta: 'Plantel',
                                    valor: resumen.plantel?.nombre,
                                },
                                {
                                    etiqueta: 'Fecha de ingreso',
                                    valor: formatoFecha(resumen.fecha_ingreso),
                                },
                            ]}
                        />
                        {datosSensibles &&
                            (resumen.alergias || resumen.tipo_sangre) && (
                                <p className="mt-4 flex items-start gap-2 rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning">
                                    <HeartPulse
                                        className="mt-0.5 size-4 shrink-0"
                                        aria-hidden="true"
                                    />
                                    <span>
                                        {resumen.tipo_sangre && (
                                            <>Sangre {resumen.tipo_sangre}. </>
                                        )}
                                        {resumen.alergias && (
                                            <>Alergias: {resumen.alergias}</>
                                        )}
                                    </span>
                                </p>
                            )}
                        {resumen.estatus !== 'activo' &&
                            resumen.motivo_baja && (
                                <p className="mt-4 flex items-start gap-2 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
                                    <ShieldAlert
                                        className="mt-0.5 size-4 shrink-0"
                                        aria-hidden="true"
                                    />
                                    <span>
                                        Baja desde{' '}
                                        {formatoFecha(resumen.fecha_baja)}:{' '}
                                        {resumen.motivo_baja}
                                    </span>
                                </p>
                            )}
                    </section>

                    <section aria-labelledby="panel-tutores">
                        <h3
                            id="panel-tutores"
                            className="mb-3 font-display text-sm font-semibold"
                        >
                            Tutores
                        </h3>
                        {resumen.tutores.length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                                Sin tutores vinculados.
                            </p>
                        ) : (
                            <ul className="divide-y divide-border">
                                {resumen.tutores.map((t) => (
                                    <li
                                        key={t.id}
                                        className="flex items-start justify-between gap-3 py-2.5 first:pt-0"
                                    >
                                        <div className="min-w-0">
                                            <p className="flex items-center gap-1.5 text-sm font-medium">
                                                {t.nombre_completo}
                                                {t.responsable_pago && (
                                                    <Star
                                                        className="size-3.5 fill-brass text-brass"
                                                        aria-label="Responsable de pago"
                                                    />
                                                )}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {t.parentesco}
                                                {t.contacto_emergencia &&
                                                    ' · Contacto de emergencia'}
                                            </p>
                                        </div>
                                        {t.telefono && (
                                            <span className="cifras inline-flex shrink-0 items-center gap-1 text-sm text-muted-foreground">
                                                <Phone
                                                    className="size-3.5"
                                                    aria-hidden="true"
                                                />
                                                {t.telefono}
                                            </span>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    <section aria-labelledby="panel-historial">
                        <h3
                            id="panel-historial"
                            className="mb-3 font-display text-sm font-semibold"
                        >
                            Inscripciones recientes
                        </h3>
                        {resumen.inscripciones.length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                                Todavía no tiene inscripciones.
                            </p>
                        ) : (
                            <ul className="grid gap-2">
                                {resumen.inscripciones.map((i) => (
                                    <li
                                        key={i.id}
                                        className="flex items-center justify-between gap-3 text-sm"
                                    >
                                        <span className="min-w-0 truncate">
                                            <span className="font-medium">
                                                {i.ciclo}
                                            </span>{' '}
                                            <span className="text-muted-foreground">
                                                {i.grupo?.etiqueta}
                                            </span>
                                        </span>
                                        <Estado tono={tonoPorEstado[i.estado]}>
                                            {i.estado_etiqueta}
                                        </Estado>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                </div>
            )}
        </PanelLateral>
    );
}
