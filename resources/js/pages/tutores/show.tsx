import { Link, useForm } from '@inertiajs/react';
import { Pencil, Star } from 'lucide-react';
import { useState } from 'react';
import { DatoRestringido } from '@/components/escolar/dato-restringido';
import type { AlumnoFila, TutorDatos } from '@/components/escolar/tipos';
import { urlsEscolar } from '@/components/escolar/url';
import { Campo, claseControl } from '@/components/sistema/campo';
import { CampoTelefono } from '@/components/sistema/campo-numero';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado, tonoPorEstado } from '@/components/sistema/estado';
import { ListaDatos, PanelLateral } from '@/components/sistema/panel-lateral';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import { iniciales } from '@/lib/formato';
import { usePermisos } from '@/lib/permisos';

type AlumnoDeTutor = AlumnoFila & {
    parentesco: string;
    responsable_pago: boolean;
    contacto_emergencia: boolean;
};

type Props = {
    tutor: TutorDatos;
    alumnos: AlumnoDeTutor[];
    datosSensibles: boolean;
};

export default function TutorShow({ tutor, alumnos, datosSensibles }: Props) {
    const { puede } = usePermisos();
    const [editar, setEditar] = useState(false);

    return (
        <>
            <EncabezadoPagina
                titulo={tutor.nombre_completo}
                migas={[
                    { titulo: 'Tutores', href: urlsEscolar.tutores },
                    { titulo: tutor.nombre_completo },
                ]}
                descripcion={
                    alumnos.length === 1
                        ? 'Tutor de 1 alumno.'
                        : `Tutor de ${alumnos.length} alumnos.`
                }
                acciones={
                    puede('alumnos.editar') && (
                        <Button
                            variant="outline"
                            onClick={() => setEditar(true)}
                        >
                            <Pencil aria-hidden="true" />
                            Editar
                        </Button>
                    )
                }
            />

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                <section className="rounded-xl border border-border bg-surface p-5 shadow-xs sm:p-6">
                    <div className="mb-5 flex items-center gap-3">
                        <span className="grid size-12 place-items-center rounded-xl bg-secondary font-display text-base font-bold text-secondary-foreground">
                            {iniciales(tutor.nombre_completo)}
                        </span>
                        <h2 className="font-display text-[15px] font-semibold">
                            Contacto
                        </h2>
                    </div>
                    <ListaDatos
                        columnas={1}
                        datos={[
                            {
                                etiqueta: 'Teléfono',
                                valor: tutor.telefono ? (
                                    <span className="cifras">
                                        {tutor.telefono}
                                    </span>
                                ) : (
                                    '—'
                                ),
                            },
                            { etiqueta: 'Correo', valor: tutor.correo ?? '—' },
                            {
                                etiqueta: 'Ocupación',
                                valor: tutor.ocupacion ?? '—',
                            },
                            {
                                etiqueta: 'RFC',
                                valor: tutor.rfc ? (
                                    <span className="font-mono text-[13px]">
                                        {tutor.rfc}
                                    </span>
                                ) : (
                                    '—'
                                ),
                            },
                        ]}
                    />
                    {!datosSensibles && (
                        <p className="mt-4 text-xs text-muted-foreground">
                            <DatoRestringido /> El teléfono y el RFC se muestran
                            parcialmente.
                        </p>
                    )}
                </section>

                <section className="rounded-xl border border-border bg-surface shadow-xs">
                    <h2 className="border-b border-border px-5 py-4 font-display text-[15px] font-semibold sm:px-6">
                        Alumnos
                    </h2>
                    {alumnos.length === 0 ? (
                        <Vacio
                            compacto
                            titulo="Sin alumnos vinculados"
                            descripcion="Vincúlalo desde el expediente de un alumno, en la pestaña Tutores."
                        />
                    ) : (
                        <ul className="divide-y divide-border">
                            {alumnos.map((a) => (
                                <li key={a.id}>
                                    <Link
                                        href={urlsEscolar.alumno(a.id)}
                                        className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-5 py-3.5 transition-colors hover:bg-accent/60 sm:px-6"
                                    >
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate font-medium">
                                                {a.nombre_completo}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                <span className="cifras">
                                                    {a.matricula}
                                                </span>{' '}
                                                ·{' '}
                                                {a.grupo?.etiqueta ??
                                                    'Sin inscripción activa'}{' '}
                                                · {a.parentesco}
                                            </p>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            {a.responsable_pago && (
                                                <Estado tono="marca">
                                                    <Star
                                                        className="-ml-1 size-3 fill-brass text-brass"
                                                        aria-hidden="true"
                                                    />
                                                    Responsable de pago
                                                </Estado>
                                            )}
                                            <Estado
                                                tono={tonoPorEstado[a.estatus]}
                                            >
                                                {a.estatus_etiqueta}
                                            </Estado>
                                        </div>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>

            {puede('alumnos.editar') && (
                <EditarTutor
                    tutor={tutor}
                    abierto={editar}
                    alCambiar={setEditar}
                    datosSensibles={datosSensibles}
                />
            )}
        </>
    );
}

function EditarTutor({
    tutor,
    abierto,
    alCambiar,
    datosSensibles,
}: {
    tutor: TutorDatos;
    abierto: boolean;
    alCambiar: (v: boolean) => void;
    datosSensibles: boolean;
}) {
    const form = useForm({
        nombre: tutor.nombre,
        apellidos: tutor.apellidos ?? '',
        telefono: datosSensibles ? (tutor.telefono ?? '') : '',
        correo: tutor.correo ?? '',
        ocupacion: tutor.ocupacion ?? '',
        rfc: datosSensibles ? (tutor.rfc ?? '') : '',
    });

    const guardar = () => {
        form.transform((d) => {
            const base = {
                nombre: d.nombre,
                apellidos: d.apellidos || null,
                correo: d.correo || null,
                ocupacion: d.ocupacion || null,
            };

            return datosSensibles
                ? {
                      ...base,
                      telefono: d.telefono || null,
                      rfc: d.rfc ? d.rfc.toUpperCase() : null,
                  }
                : base;
        });
        form.put(urlsEscolar.tutor(tutor.id), {
            preserveScroll: true,
            onSuccess: () => alCambiar(false),
        });
    };

    return (
        <PanelLateral
            abierto={abierto}
            alCambiar={alCambiar}
            titulo="Editar tutor"
            subtitulo={tutor.nombre_completo}
            pie={
                <>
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
                className="grid gap-4 sm:grid-cols-2"
                onSubmit={(e) => {
                    e.preventDefault();
                    guardar();
                }}
            >
                <Campo
                    etiqueta="Nombre(s)"
                    requerido
                    error={form.errors.nombre}
                >
                    {(p) => (
                        <input
                            {...p}
                            className={claseControl}
                            value={form.data.nombre}
                            onChange={(e) =>
                                form.setData('nombre', e.target.value)
                            }
                        />
                    )}
                </Campo>
                <Campo etiqueta="Apellidos" error={form.errors.apellidos}>
                    {(p) => (
                        <input
                            {...p}
                            className={claseControl}
                            value={form.data.apellidos}
                            onChange={(e) =>
                                form.setData('apellidos', e.target.value)
                            }
                        />
                    )}
                </Campo>
                {datosSensibles && (
                    <Campo
                        etiqueta="Teléfono celular"
                        error={form.errors.telefono}
                    >
                        {(p) => (
                            <CampoTelefono
                                id={p.id}
                                valor={form.data.telefono}
                                alCambiar={(v) => form.setData('telefono', v)}
                                invalido={Boolean(form.errors.telefono)}
                            />
                        )}
                    </Campo>
                )}
                <Campo etiqueta="Correo" error={form.errors.correo}>
                    {(p) => (
                        <input
                            {...p}
                            type="email"
                            className={claseControl}
                            value={form.data.correo}
                            onChange={(e) =>
                                form.setData('correo', e.target.value)
                            }
                        />
                    )}
                </Campo>
                <Campo etiqueta="Ocupación" error={form.errors.ocupacion}>
                    {(p) => (
                        <input
                            {...p}
                            className={claseControl}
                            value={form.data.ocupacion}
                            onChange={(e) =>
                                form.setData('ocupacion', e.target.value)
                            }
                        />
                    )}
                </Campo>
                {datosSensibles && (
                    <Campo etiqueta="RFC" error={form.errors.rfc}>
                        {(p) => (
                            <input
                                {...p}
                                className={`${claseControl} font-mono uppercase`}
                                maxLength={13}
                                value={form.data.rfc}
                                onChange={(e) =>
                                    form.setData('rfc', e.target.value)
                                }
                            />
                        )}
                    </Campo>
                )}
                <button type="submit" hidden />
            </form>
        </PanelLateral>
    );
}
