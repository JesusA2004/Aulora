import { Link, router, useForm } from '@inertiajs/react';
import {
    ArrowRightLeft,
    ExternalLink,
    HeartPulse,
    Pencil,
    Phone,
    RotateCcw,
    Star,
    UserMinus,
    UserPlus,
    Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import type { DatosPersonales } from '@/components/escolar/campos-alumno';
import { CamposAlumno } from '@/components/escolar/campos-alumno';
import { DatoRestringido } from '@/components/escolar/dato-restringido';
import {
    DialogoBaja,
    DialogoCambiarGrupo,
    DialogoReactivar,
} from '@/components/escolar/dialogos-alumno';
import type { DatosTutor } from '@/components/escolar/formulario-tutor';
import {
    Casilla,
    FormularioTutor,
    tutorParaEnviar,
    tutorVacio,
} from '@/components/escolar/formulario-tutor';
import type {
    AlumnoDetalle,
    CatalogosAlumno,
    InscripcionDatos,
    OpcionGrupo,
    OpcionPlantel,
    TutorVinculado,
} from '@/components/escolar/tipos';
import { urlsEscolar } from '@/components/escolar/url';
import { ConsentimientosAlumno } from '@/components/expedientes/consentimientos-alumno';
import { DocumentosExpediente } from '@/components/expedientes/documentos-expediente';
import { Campo, claseControl } from '@/components/sistema/campo';
import { Confirmar } from '@/components/sistema/confirmar';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado, tonoPorEstado } from '@/components/sistema/estado';
import { ListaDatos, PanelLateral } from '@/components/sistema/panel-lateral';
import { Selector } from '@/components/sistema/selector';
import { SelectorFecha } from '@/components/sistema/selector-fecha';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import { formatoFecha, formatoFechaHora, iniciales } from '@/lib/formato';
import { transicion } from '@/lib/movimiento';
import { usePermisos } from '@/lib/permisos';
import { cn } from '@/lib/utils';

type Actividad = {
    id: number;
    descripcion: string;
    fecha: string | null;
    usuario: string | null;
};

type Props = {
    alumno: AlumnoDetalle;
    inscripciones: InscripcionDatos[];
    actividad: Actividad[];
    ciclo: { id: number; nombre: string } | null;
    opciones: CatalogosAlumno & {
        planteles: OpcionPlantel[];
        grupos: OpcionGrupo[];
    };
    datosSensibles: boolean;
};

type Pestana =
    | 'datos'
    | 'tutores'
    | 'historial'
    | 'documentos'
    | 'consentimiento'
    | 'finanzas';

function pestanaInicial(): Pestana {
    const p =
        typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search).get('pestana')
            : null;

    return (
        (
            [
                'datos',
                'tutores',
                'historial',
                'documentos',
                'consentimiento',
                'finanzas',
            ] as const
        ).find((x) => x === p) ?? 'datos'
    );
}

export default function AlumnoShow({
    alumno,
    inscripciones,
    actividad,
    opciones,
    datosSensibles,
}: Props) {
    const { puede, tieneModulo } = usePermisos();
    const [pestana, setPestana] = useState<Pestana>(pestanaInicial);
    const [editar, setEditar] = useState(false);
    const [baja, setBaja] = useState(false);
    const [reactivar, setReactivar] = useState(false);
    const [mover, setMover] = useState(false);
    const activo = alumno.estatus === 'activo';

    const pestanas: {
        id: Pestana;
        titulo: string;
        total?: number;
        visible: boolean;
    }[] = [
        { id: 'datos', titulo: 'Datos generales', visible: true },
        {
            id: 'tutores',
            titulo: 'Tutores',
            total: alumno.tutores.length,
            visible: true,
        },
        {
            id: 'historial',
            titulo: 'Historial académico',
            total: inscripciones.length,
            visible: true,
        },
        {
            id: 'documentos',
            titulo: 'Documentos',
            visible: puede('expedientes.ver'),
        },
        {
            id: 'consentimiento',
            titulo: 'Consentimiento',
            visible:
                puede('expedientes.ver') || puede('consentimientos.gestionar'),
        },
        {
            id: 'finanzas',
            titulo: 'Finanzas',
            visible: tieneModulo('finanzas') && puede('finanzas.ver'),
        },
    ];

    const cambiarPestana = (p: Pestana) => {
        setPestana(p);
        const url = new URL(window.location.href);

        if (p === 'datos') {
            url.searchParams.delete('pestana');
        } else {
            url.searchParams.set('pestana', p);
        }

        window.history.replaceState(window.history.state, '', url);
    };

    return (
        <>
            <EncabezadoPagina
                titulo={alumno.nombre_completo}
                migas={[
                    { titulo: 'Alumnos', href: urlsEscolar.alumnos },
                    { titulo: alumno.matricula },
                ]}
                descripcion={
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <Estado tono={tonoPorEstado[alumno.estatus]}>
                            {alumno.estatus_etiqueta}
                        </Estado>
                        <span className="cifras">
                            Matrícula {alumno.matricula}
                        </span>
                        <span>
                            {alumno.grupo
                                ? `${alumno.grupo.etiqueta} · ${alumno.grupo.nivel_etiqueta}`
                                : 'Sin inscripción activa'}
                        </span>
                        <span>{alumno.plantel?.nombre}</span>
                    </span>
                }
                acciones={
                    <>
                        {puede('alumnos.editar') && (
                            <Button
                                variant="outline"
                                onClick={() => setEditar(true)}
                            >
                                <Pencil aria-hidden="true" />
                                Editar
                            </Button>
                        )}
                        {puede('inscripciones.gestionar') && activo && (
                            <Button
                                variant="outline"
                                onClick={() => setMover(true)}
                            >
                                <ArrowRightLeft aria-hidden="true" />
                                Cambiar de grupo
                            </Button>
                        )}
                        {puede('alumnos.baja') &&
                            (activo ? (
                                <Button
                                    variant="outline"
                                    className="text-danger hover:text-danger"
                                    onClick={() => setBaja(true)}
                                >
                                    <UserMinus aria-hidden="true" />
                                    Dar de baja
                                </Button>
                            ) : (
                                <Button onClick={() => setReactivar(true)}>
                                    <RotateCcw aria-hidden="true" />
                                    Reactivar alumno
                                </Button>
                            ))}
                    </>
                }
                debajo={
                    <div
                        role="tablist"
                        aria-label="Expediente"
                        className="-mx-4 flex gap-1 overflow-x-auto border-b border-border px-4 sm:mx-0 sm:px-0"
                    >
                        {pestanas
                            .filter((p) => p.visible)
                            .map((p) => (
                                <button
                                    key={p.id}
                                    type="button"
                                    role="tab"
                                    id={`pestana-${p.id}`}
                                    aria-selected={pestana === p.id}
                                    aria-controls={`panel-${p.id}`}
                                    onClick={() => cambiarPestana(p.id)}
                                    className={cn(
                                        'relative flex h-10 shrink-0 items-center gap-1.5 px-3 text-sm font-medium transition-colors',
                                        pestana === p.id
                                            ? 'text-foreground'
                                            : 'text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    {p.titulo}
                                    {p.total !== undefined && (
                                        <span className="cifras text-xs text-muted-foreground">
                                            {p.total}
                                        </span>
                                    )}
                                    {pestana === p.id && (
                                        <motion.span
                                            layoutId="pestana-alumno"
                                            transition={transicion.resorte}
                                            className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary"
                                        />
                                    )}
                                </button>
                            ))}
                    </div>
                }
            />

            {alumno.estatus !== 'activo' && alumno.motivo_baja && (
                <p className="mb-5 rounded-lg border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
                    {alumno.estatus_etiqueta} desde el{' '}
                    {formatoFecha(alumno.fecha_baja, 'larga')}. Motivo:{' '}
                    {alumno.motivo_baja}
                </p>
            )}

            <div
                role="tabpanel"
                id={`panel-${pestana}`}
                aria-labelledby={`pestana-${pestana}`}
            >
                {pestana === 'datos' && (
                    <DatosGenerales
                        alumno={alumno}
                        datosSensibles={datosSensibles}
                    />
                )}
                {pestana === 'tutores' && (
                    <TutoresAlumno
                        alumno={alumno}
                        parentescos={opciones.parentescos}
                    />
                )}
                {pestana === 'historial' && (
                    <Historial
                        inscripciones={inscripciones}
                        actividad={actividad}
                    />
                )}
                {pestana === 'documentos' && (
                    <DocumentosExpediente tipo="alumno" id={alumno.id} />
                )}
                {pestana === 'consentimiento' && (
                    <ConsentimientosAlumno alumnoId={alumno.id} />
                )}
                {pestana === 'finanzas' && (
                    <Vacio
                        compacto
                        icono={ExternalLink}
                        titulo="Estado de cuenta"
                        descripcion="Cargos, pagos, becas y saldo del alumno en el módulo de finanzas."
                        accion={
                            <Button asChild>
                                <Link
                                    href={urlsEscolar.estadoCuenta(alumno.id)}
                                >
                                    Ver estado de cuenta
                                </Link>
                            </Button>
                        }
                    />
                )}
            </div>

            {puede('alumnos.editar') && (
                <EditarAlumno
                    alumno={alumno}
                    opciones={opciones}
                    abierto={editar}
                    alCambiar={setEditar}
                    datosSensibles={datosSensibles}
                />
            )}
            <DialogoBaja alumno={alumno} abierto={baja} alCambiar={setBaja} />
            <DialogoReactivar
                alumno={alumno}
                grupos={opciones.grupos}
                abierto={reactivar}
                alCambiar={setReactivar}
            />
            <DialogoCambiarGrupo
                alumnos={[alumno]}
                grupos={opciones.grupos}
                abierto={mover}
                alCambiar={setMover}
            />
        </>
    );
}

function Seccion({
    titulo,
    children,
    className,
}: {
    titulo: string;
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <section
            className={cn(
                'rounded-xl border border-border bg-surface p-5 shadow-xs sm:p-6',
                className,
            )}
        >
            <h2 className="mb-4 font-display text-[15px] font-semibold">
                {titulo}
            </h2>
            {children}
        </section>
    );
}

function DatosGenerales({
    alumno,
    datosSensibles,
}: {
    alumno: AlumnoDetalle;
    datosSensibles: boolean;
}) {
    const restringido = <DatoRestringido />;

    return (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Seccion titulo="Identificación">
                <div className="flex items-start gap-4">
                    <span className="hidden size-14 shrink-0 place-items-center rounded-xl bg-secondary font-display text-lg font-bold text-secondary-foreground sm:grid">
                        {iniciales(
                            `${alumno.nombre} ${alumno.apellido_paterno}`,
                        )}
                    </span>
                    <div className="min-w-0 flex-1">
                        <ListaDatos
                            datos={[
                                { etiqueta: 'Nombre(s)', valor: alumno.nombre },
                                {
                                    etiqueta: 'Apellidos',
                                    valor: `${alumno.apellido_paterno} ${alumno.apellido_materno ?? ''}`,
                                },
                                {
                                    etiqueta: 'CURP',
                                    valor: alumno.curp ? (
                                        <span className="font-mono text-[13px]">
                                            {alumno.curp}
                                        </span>
                                    ) : (
                                        '—'
                                    ),
                                },
                                {
                                    etiqueta: 'Fecha de nacimiento',
                                    valor: datosSensibles
                                        ? alumno.fecha_nacimiento
                                            ? `${formatoFecha(alumno.fecha_nacimiento, 'larga')} · ${alumno.edad} años`
                                            : '—'
                                        : restringido,
                                },
                                {
                                    etiqueta: 'Sexo',
                                    valor: alumno.sexo_etiqueta ?? '—',
                                },
                                {
                                    etiqueta: 'Plantel',
                                    valor: alumno.plantel?.nombre,
                                },
                                {
                                    etiqueta: 'Fecha de ingreso',
                                    valor: formatoFecha(
                                        alumno.fecha_ingreso,
                                        'larga',
                                    ),
                                },
                                {
                                    etiqueta: 'Grupo actual',
                                    valor: alumno.grupo
                                        ? `${alumno.grupo.etiqueta} · ${alumno.grupo.nivel_etiqueta}`
                                        : 'Sin inscripción activa',
                                },
                            ]}
                        />
                    </div>
                </div>
            </Seccion>
            <div className="grid content-start gap-5">
                <Seccion titulo="Salud">
                    {datosSensibles ? (
                        <ListaDatos
                            columnas={1}
                            datos={[
                                {
                                    etiqueta: 'Tipo de sangre',
                                    valor: alumno.tipo_sangre ?? 'Sin dato',
                                },
                                {
                                    etiqueta: 'Alergias o condiciones',
                                    valor: alumno.alergias ? (
                                        <span className="inline-flex items-start gap-1.5 text-warning">
                                            <HeartPulse
                                                className="mt-0.5 size-4 shrink-0"
                                                aria-hidden="true"
                                            />
                                            {alumno.alergias}
                                        </span>
                                    ) : (
                                        'Ninguna registrada'
                                    ),
                                },
                            ]}
                        />
                    ) : (
                        <p className="text-sm">{restringido}</p>
                    )}
                </Seccion>
                <Seccion titulo="Notas internas">
                    <p className="text-sm whitespace-pre-line text-foreground">
                        {alumno.notas || (
                            <span className="text-muted-foreground">
                                Sin notas.
                            </span>
                        )}
                    </p>
                </Seccion>
            </div>
        </div>
    );
}

function TutoresAlumno({
    alumno,
    parentescos,
}: {
    alumno: AlumnoDetalle;
    parentescos: CatalogosAlumno['parentescos'];
}) {
    const { puede } = usePermisos();
    const [vincular, setVincular] = useState(false);
    const [editando, setEditando] = useState<TutorVinculado | null>(null);
    const [quitar, setQuitar] = useState<TutorVinculado | null>(null);
    const [procesando, setProcesando] = useState(false);
    const editable = puede('alumnos.editar');

    return (
        <>
            {alumno.tutores.length === 0 ? (
                <div className="rounded-xl border border-border bg-surface shadow-xs">
                    <Vacio
                        icono={Users}
                        titulo="Sin tutores vinculados"
                        descripcion="Vincula a la madre, padre o tutor legal; el responsable de pago recibe los estados de cuenta."
                        accion={
                            editable && (
                                <Button onClick={() => setVincular(true)}>
                                    <UserPlus aria-hidden="true" />
                                    Vincular tutor
                                </Button>
                            )
                        }
                    />
                </div>
            ) : (
                <>
                    {editable && (
                        <div className="mb-3 flex justify-end">
                            <Button
                                variant="outline"
                                onClick={() => setVincular(true)}
                            >
                                <UserPlus aria-hidden="true" />
                                Vincular tutor
                            </Button>
                        </div>
                    )}
                    <ul className="grid gap-3 md:grid-cols-2">
                        {alumno.tutores.map((t) => (
                            <li
                                key={t.id}
                                className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-xs"
                            >
                                <div className="flex items-start gap-3">
                                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
                                        {iniciales(t.nombre_completo)}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <Link
                                            href={urlsEscolar.tutor(t.id)}
                                            className="block truncate font-medium hover:underline"
                                        >
                                            {t.nombre_completo}
                                        </Link>
                                        <p className="text-sm text-muted-foreground">
                                            {t.parentesco}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {t.responsable_pago && (
                                        <Estado tono="marca">
                                            <Star
                                                className="-ml-1 size-3 fill-brass text-brass"
                                                aria-hidden="true"
                                            />
                                            Responsable de pago
                                        </Estado>
                                    )}
                                    {t.contacto_emergencia && (
                                        <Estado tono="info">
                                            Contacto de emergencia
                                        </Estado>
                                    )}
                                </div>
                                <ListaDatos
                                    datos={[
                                        {
                                            etiqueta: 'Teléfono',
                                            valor: t.telefono ? (
                                                <span className="cifras inline-flex items-center gap-1">
                                                    <Phone
                                                        className="size-3.5"
                                                        aria-hidden="true"
                                                    />
                                                    {t.telefono}
                                                </span>
                                            ) : (
                                                '—'
                                            ),
                                        },
                                        {
                                            etiqueta: 'Correo',
                                            valor: t.correo ?? '—',
                                        },
                                    ]}
                                />
                                {editable && (
                                    <div className="mt-auto flex gap-1 border-t border-border pt-3">
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => setEditando(t)}
                                        >
                                            Editar vínculo
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className="text-danger hover:text-danger"
                                            onClick={() => setQuitar(t)}
                                        >
                                            Desvincular
                                        </Button>
                                    </div>
                                )}
                            </li>
                        ))}
                    </ul>
                </>
            )}

            <VincularTutor
                alumnoId={alumno.id}
                parentescos={parentescos}
                abierto={vincular}
                alCambiar={setVincular}
            />
            {editando && (
                <EditarVinculo
                    alumnoId={alumno.id}
                    tutor={editando}
                    parentescos={parentescos}
                    alCerrar={() => setEditando(null)}
                />
            )}
            <Confirmar
                abierto={quitar !== null}
                alCambiar={(v) => !v && setQuitar(null)}
                titulo={`Desvincular a ${quitar?.nombre_completo ?? ''}`}
                descripcion="El tutor deja de aparecer en el expediente de este alumno. Su registro y sus otros vínculos se conservan."
                accion="Desvincular"
                peligro
                procesando={procesando}
                alConfirmar={() =>
                    quitar &&
                    router.delete(urlsEscolar.vinculo(alumno.id, quitar.id), {
                        preserveScroll: true,
                        onStart: () => setProcesando(true),
                        onFinish: () => setProcesando(false),
                        onSuccess: () => setQuitar(null),
                    })
                }
            />
        </>
    );
}

function VincularTutor({
    alumnoId,
    parentescos,
    abierto,
    alCambiar,
}: {
    alumnoId: number;
    parentescos: CatalogosAlumno['parentescos'];
    abierto: boolean;
    alCambiar: (v: boolean) => void;
}) {
    const form = useForm<{ tutor: DatosTutor }>({
        tutor: { ...tutorVacio, responsable_pago: false },
    });

    return (
        <PanelLateral
            abierto={abierto}
            alCambiar={alCambiar}
            titulo="Vincular tutor"
            subtitulo="Registra un tutor nuevo o elige uno existente, por ejemplo el de un hermano."
            pie={
                <>
                    <Button variant="ghost" onClick={() => alCambiar(false)}>
                        Cancelar
                    </Button>
                    <Button
                        disabled={form.processing}
                        onClick={() => {
                            form.transform((d) => tutorParaEnviar(d.tutor));
                            form.post(urlsEscolar.tutoresDeAlumno(alumnoId), {
                                preserveScroll: true,
                                onSuccess: () => {
                                    form.reset();
                                    alCambiar(false);
                                },
                            });
                        }}
                    >
                        Vincular tutor
                    </Button>
                </>
            }
        >
            <FormularioTutor
                datos={form.data.tutor}
                cambiar={(p) =>
                    form.setData('tutor', { ...form.data.tutor, ...p })
                }
                errores={form.errors as Record<string, string>}
                parentescos={parentescos}
            />
        </PanelLateral>
    );
}

function EditarVinculo({
    alumnoId,
    tutor,
    parentescos,
    alCerrar,
}: {
    alumnoId: number;
    tutor: TutorVinculado;
    parentescos: CatalogosAlumno['parentescos'];
    alCerrar: () => void;
}) {
    const form = useForm({
        parentesco: tutor.parentesco,
        responsable_pago: tutor.responsable_pago,
        contacto_emergencia: tutor.contacto_emergencia,
    });

    return (
        <PanelLateral
            abierto
            ancho="sm"
            alCambiar={(v) => !v && alCerrar()}
            titulo={tutor.nombre_completo}
            subtitulo="Vínculo con el alumno"
            pie={
                <>
                    <Button variant="ghost" onClick={alCerrar}>
                        Cancelar
                    </Button>
                    <Button
                        disabled={form.processing}
                        onClick={() =>
                            form.put(urlsEscolar.vinculo(alumnoId, tutor.id), {
                                preserveScroll: true,
                                onSuccess: alCerrar,
                            })
                        }
                    >
                        Guardar vínculo
                    </Button>
                </>
            }
        >
            <div className="grid gap-4">
                <Campo
                    etiqueta="Parentesco"
                    requerido
                    error={form.errors.parentesco}
                >
                    {(p) => (
                        <Selector
                            id={p.id}
                            opciones={parentescos}
                            valor={form.data.parentesco}
                            alCambiar={(v) =>
                                form.setData(
                                    'parentesco',
                                    v === null ? null : String(v),
                                )
                            }
                        />
                    )}
                </Campo>
                <Casilla
                    etiqueta="Responsable de pago"
                    ayuda="Solo puede haber uno: si lo marcas, se quita del otro tutor."
                    marcada={form.data.responsable_pago}
                    alCambiar={(v) => form.setData('responsable_pago', v)}
                />
                <Casilla
                    etiqueta="Contacto de emergencia"
                    marcada={form.data.contacto_emergencia}
                    alCambiar={(v) => form.setData('contacto_emergencia', v)}
                />
            </div>
        </PanelLateral>
    );
}

function Historial({
    inscripciones,
    actividad,
}: {
    inscripciones: InscripcionDatos[];
    actividad: Actividad[];
}) {
    return (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <Seccion titulo="Inscripciones">
                {inscripciones.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                        Todavía no tiene inscripciones. Inscríbelo desde
                        «Cambiar de grupo» o en Inscripciones.
                    </p>
                ) : (
                    <ol className="relative grid gap-5 border-l border-border pl-5">
                        {inscripciones.map((i) => (
                            <li key={i.id} className="relative">
                                <span
                                    aria-hidden="true"
                                    className={cn(
                                        'absolute top-1.5 -left-[25px] size-2.5 rounded-full ring-4 ring-surface',
                                        i.estado === 'activa'
                                            ? 'bg-brass'
                                            : 'bg-border-strong',
                                    )}
                                />
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="font-medium">
                                        {i.ciclo}{' '}
                                        <span className="font-normal text-muted-foreground">
                                            · {i.grupo?.etiqueta}
                                        </span>
                                    </p>
                                    <Estado tono={tonoPorEstado[i.estado]}>
                                        {i.estado_etiqueta}
                                    </Estado>
                                </div>
                                <p className="mt-0.5 text-sm text-muted-foreground">
                                    {i.tipo_etiqueta} el {formatoFecha(i.fecha)}
                                    {i.grupo && ` · ${i.grupo.nivel_etiqueta}`}
                                </p>
                                {i.fecha_baja && (
                                    <p className="mt-1 text-sm text-danger">
                                        Baja el {formatoFecha(i.fecha_baja)}:{' '}
                                        {i.motivo_baja}
                                    </p>
                                )}
                            </li>
                        ))}
                    </ol>
                )}
            </Seccion>
            <Seccion titulo="Movimientos del expediente">
                {actividad.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                        Sin movimientos registrados.
                    </p>
                ) : (
                    <ul className="grid gap-3">
                        {actividad.map((a) => (
                            <li key={a.id} className="text-sm">
                                <p className="text-foreground">
                                    {a.descripcion}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    {formatoFechaHora(a.fecha)}
                                    {a.usuario && ` · ${a.usuario}`}
                                </p>
                            </li>
                        ))}
                    </ul>
                )}
            </Seccion>
        </div>
    );
}

function EditarAlumno({
    alumno,
    opciones,
    abierto,
    alCambiar,
    datosSensibles,
}: {
    alumno: AlumnoDetalle;
    opciones: Props['opciones'];
    abierto: boolean;
    alCambiar: (v: boolean) => void;
    datosSensibles: boolean;
}) {
    const form = useForm<
        DatosPersonales & {
            matricula: string;
            plantel_id: number;
            fecha_ingreso: string | null;
        }
    >({
        nombre: alumno.nombre,
        apellido_paterno: alumno.apellido_paterno,
        apellido_materno: alumno.apellido_materno ?? '',
        curp: alumno.curp ?? '',
        fecha_nacimiento: alumno.fecha_nacimiento,
        sexo: alumno.sexo,
        tipo_sangre: alumno.tipo_sangre,
        alergias: alumno.alergias ?? '',
        notas: alumno.notas ?? '',
        matricula: alumno.matricula,
        plantel_id: alumno.plantel_id,
        fecha_ingreso: alumno.fecha_ingreso,
    });

    const guardar = () => {
        form.transform((d) => {
            const base = {
                ...d,
                apellido_materno: d.apellido_materno || null,
                curp: d.curp || null,
                alergias: d.alergias || null,
                notas: d.notas || null,
            };

            if (!datosSensibles) {
                const {
                    curp: _c,
                    fecha_nacimiento: _f,
                    tipo_sangre: _t,
                    alergias: _a,
                    ...resto
                } = base;

                return resto;
            }

            return base;
        });
        form.put(urlsEscolar.alumno(alumno.id), {
            preserveScroll: true,
            onSuccess: () => alCambiar(false),
        });
    };

    return (
        <PanelLateral
            abierto={abierto}
            alCambiar={alCambiar}
            ancho="lg"
            titulo="Editar expediente"
            subtitulo={alumno.nombre_completo}
            pie={
                <>
                    <span
                        className="mr-auto text-xs text-muted-foreground"
                        aria-live="polite"
                    >
                        {form.processing
                            ? 'Guardando…'
                            : form.isDirty
                              ? 'Cambios sin guardar'
                              : ''}
                    </span>
                    <Button variant="ghost" onClick={() => alCambiar(false)}>
                        Cancelar
                    </Button>
                    <Button
                        onClick={guardar}
                        disabled={form.processing || !form.isDirty}
                    >
                        Guardar cambios
                    </Button>
                </>
            }
        >
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    guardar();
                }}
                className="grid gap-6"
            >
                <CamposAlumno
                    datos={form.data}
                    cambiar={(c, v) => form.setData(c, v as never)}
                    errores={form.errors as Record<string, string>}
                    catalogos={opciones}
                    sensibles={datosSensibles}
                />
                <div className="grid gap-4 border-t border-border pt-5 sm:grid-cols-3">
                    <Campo
                        etiqueta="Matrícula"
                        requerido
                        error={form.errors.matricula}
                    >
                        {(p) => (
                            <input
                                {...p}
                                className={cn(claseControl, 'cifras')}
                                value={form.data.matricula}
                                onChange={(e) =>
                                    form.setData('matricula', e.target.value)
                                }
                            />
                        )}
                    </Campo>
                    <Campo
                        etiqueta="Plantel"
                        requerido
                        error={form.errors.plantel_id}
                    >
                        {(p) => (
                            <Selector
                                id={p.id}
                                opciones={opciones.planteles}
                                valor={form.data.plantel_id}
                                alCambiar={(v) =>
                                    v !== null &&
                                    form.setData('plantel_id', Number(v))
                                }
                            />
                        )}
                    </Campo>
                    <Campo
                        etiqueta="Fecha de ingreso"
                        error={form.errors.fecha_ingreso}
                    >
                        {(p) => (
                            <SelectorFecha
                                id={p.id}
                                valor={form.data.fecha_ingreso}
                                alCambiar={(v) =>
                                    form.setData('fecha_ingreso', v)
                                }
                            />
                        )}
                    </Campo>
                </div>
                <button type="submit" hidden />
            </form>
        </PanelLateral>
    );
}
