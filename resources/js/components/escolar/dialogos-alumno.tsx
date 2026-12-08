import { useForm } from '@inertiajs/react';
import { useEffect } from 'react';
import type { OpcionGrupo } from '@/components/escolar/tipos';
import { urlsEscolar } from '@/components/escolar/url';
import { Campo, claseControl } from '@/components/sistema/campo';
import { Confirmar } from '@/components/sistema/confirmar';
import { Selector } from '@/components/sistema/selector';
import { SelectorFecha } from '@/components/sistema/selector-fecha';
import { cn } from '@/lib/utils';

const hoy = () => new Date().toISOString().slice(0, 10);

/** Baja definitiva o temporal de un alumno: fecha y motivo obligatorios. */
export function DialogoBaja({
    alumno,
    abierto,
    alCambiar,
}: {
    alumno: {
        id: number;
        nombre_completo: string;
        grupo: { etiqueta: string } | null;
    };
    abierto: boolean;
    alCambiar: (v: boolean) => void;
}) {
    const form = useForm({
        tipo: 'baja' as 'baja' | 'baja_temporal',
        fecha: hoy() as string | null,
        motivo: '',
    });

    useEffect(() => {
        if (abierto) {
            form.reset();
            form.clearErrors();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [abierto]);

    const temporal = form.data.tipo === 'baja_temporal';

    return (
        <Confirmar
            abierto={abierto}
            alCambiar={alCambiar}
            titulo={`Dar de baja a ${alumno.nombre_completo}`}
            descripcion={
                alumno.grupo
                    ? `Su inscripción en ${alumno.grupo.etiqueta} quedará como baja y liberará el lugar en el grupo.`
                    : 'El alumno no tiene inscripción activa en este momento.'
            }
            accion={temporal ? 'Registrar baja temporal' : 'Dar de baja'}
            peligro={!temporal}
            procesando={form.processing}
            alConfirmar={() =>
                form.post(urlsEscolar.baja(alumno.id), {
                    preserveScroll: true,
                    onSuccess: () => alCambiar(false),
                })
            }
        >
            <div className="grid gap-4">
                <div
                    role="radiogroup"
                    aria-label="Tipo de baja"
                    className="grid grid-cols-2 gap-2"
                >
                    {(
                        [
                            ['baja', 'Definitiva', 'Deja la institución.'],
                            [
                                'baja_temporal',
                                'Temporal',
                                'Puede reactivarse después.',
                            ],
                        ] as const
                    ).map(([valor, etiqueta, ayuda]) => (
                        <button
                            key={valor}
                            type="button"
                            role="radio"
                            aria-checked={form.data.tipo === valor}
                            onClick={() => form.setData('tipo', valor)}
                            className={cn(
                                'rounded-lg border px-3 py-2.5 text-left transition-colors',
                                form.data.tipo === valor
                                    ? 'border-primary bg-secondary/60'
                                    : 'border-border hover:bg-accent',
                            )}
                        >
                            <span className="block text-sm font-medium">
                                {etiqueta}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                                {ayuda}
                            </span>
                        </button>
                    ))}
                </div>
                <Campo
                    etiqueta="Fecha de baja"
                    requerido
                    error={form.errors.fecha}
                >
                    {(p) => (
                        <SelectorFecha
                            id={p.id}
                            valor={form.data.fecha}
                            alCambiar={(v) => form.setData('fecha', v)}
                            invalido={Boolean(form.errors.fecha)}
                        />
                    )}
                </Campo>
                <Campo etiqueta="Motivo" requerido error={form.errors.motivo}>
                    {(p) => (
                        <textarea
                            {...p}
                            rows={3}
                            className={cn(claseControl, 'h-auto py-2')}
                            value={form.data.motivo}
                            onChange={(e) =>
                                form.setData('motivo', e.target.value)
                            }
                            placeholder="Cambio de domicilio, situación económica…"
                        />
                    )}
                </Campo>
                {form.errors.tipo && (
                    <p className="text-xs font-medium text-danger">
                        {form.errors.tipo}
                    </p>
                )}
            </div>
        </Confirmar>
    );
}

/** Reactivar a un alumno dado de baja, con reingreso opcional a un grupo del ciclo actual. */
export function DialogoReactivar({
    alumno,
    grupos,
    abierto,
    alCambiar,
}: {
    alumno: { id: number; nombre_completo: string; plantel_id: number };
    grupos: OpcionGrupo[];
    abierto: boolean;
    alCambiar: (v: boolean) => void;
}) {
    const form = useForm({ grupo_id: null as number | null });
    const opciones = grupos.filter((g) => g.plantel_id === alumno.plantel_id);

    return (
        <Confirmar
            abierto={abierto}
            alCambiar={alCambiar}
            titulo={`Reactivar a ${alumno.nombre_completo}`}
            descripcion="El alumno vuelve a estar activo. Si eliges un grupo, quedará inscrito como reingreso en el ciclo actual."
            accion="Reactivar alumno"
            procesando={form.processing}
            alConfirmar={() =>
                form.post(urlsEscolar.reactivar(alumno.id), {
                    preserveScroll: true,
                    onSuccess: () => alCambiar(false),
                })
            }
        >
            <Campo
                etiqueta="Grupo de reingreso"
                error={
                    form.errors.grupo_id ??
                    (form.errors as Record<string, string>).general
                }
                ayuda="Opcional. Puedes inscribirlo después."
            >
                {(p) => (
                    <Selector
                        id={p.id}
                        opciones={opciones}
                        valor={form.data.grupo_id}
                        alCambiar={(v) =>
                            form.setData(
                                'grupo_id',
                                v === null ? null : Number(v),
                            )
                        }
                        marcador={
                            opciones.length
                                ? 'Sin grupo por ahora'
                                : 'No hay grupos de su plantel en el ciclo actual'
                        }
                    />
                )}
            </Campo>
        </Confirmar>
    );
}

/** Cambiar de grupo a uno o varios alumnos (mismo ciclo, mismo plantel). */
export function DialogoCambiarGrupo({
    alumnos,
    grupos,
    abierto,
    alCambiar,
    alTerminar,
}: {
    alumnos: {
        id: number;
        nombre_completo: string;
        plantel?: { id: number } | null;
    }[];
    grupos: OpcionGrupo[];
    abierto: boolean;
    alCambiar: (v: boolean) => void;
    alTerminar?: () => void;
}) {
    const form = useForm({
        alumnos: [] as number[],
        grupo_id: null as number | null,
    });
    const planteles = new Set(
        alumnos.map((a) => a.plantel?.id).filter(Boolean),
    );
    const opciones =
        planteles.size === 1
            ? grupos.filter((g) => planteles.has(g.plantel_id))
            : grupos;
    const errorAlumnos = Object.entries(form.errors).find(([k]) =>
        k.startsWith('alumnos'),
    )?.[1];

    useEffect(() => {
        if (abierto) {
            form.setData({ alumnos: alumnos.map((a) => a.id), grupo_id: null });
            form.clearErrors();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [abierto]);

    return (
        <Confirmar
            abierto={abierto}
            alCambiar={alCambiar}
            titulo={
                alumnos.length === 1
                    ? `Cambiar de grupo a ${alumnos[0].nombre_completo}`
                    : `Cambiar de grupo a ${alumnos.length} alumnos`
            }
            descripcion={
                planteles.size > 1
                    ? 'La selección incluye alumnos de varios planteles: solo se pueden mover a un grupo de su mismo plantel.'
                    : 'Se moverá su inscripción del ciclo del grupo destino. Quien no tenga inscripción en ese ciclo quedará inscrito.'
            }
            accion="Cambiar de grupo"
            procesando={form.processing}
            alConfirmar={() =>
                form.post(urlsEscolar.cambiarGrupo, {
                    preserveScroll: true,
                    onSuccess: () => {
                        alCambiar(false);
                        alTerminar?.();
                    },
                })
            }
        >
            <Campo
                etiqueta="Grupo destino"
                requerido
                error={form.errors.grupo_id ?? errorAlumnos}
            >
                {(p) => (
                    <Selector
                        id={p.id}
                        opciones={opciones}
                        valor={form.data.grupo_id}
                        alCambiar={(v) =>
                            form.setData(
                                'grupo_id',
                                v === null ? null : Number(v),
                            )
                        }
                        marcador="Elige el grupo"
                        invalido={Boolean(form.errors.grupo_id)}
                    />
                )}
            </Campo>
        </Confirmar>
    );
}
