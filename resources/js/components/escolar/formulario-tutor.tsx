import { BuscadorRemoto } from '@/components/escolar/buscador-remoto';
import type { TutorBusqueda } from '@/components/escolar/tipos';
import { urlsEscolar } from '@/components/escolar/url';
import { Campo, claseControl } from '@/components/sistema/campo';
import { CampoTelefono } from '@/components/sistema/campo-numero';
import type { Opcion } from '@/components/sistema/selector';
import { Selector } from '@/components/sistema/selector';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';

export type DatosTutor = {
    modo: 'ninguno' | 'existente' | 'nuevo';
    id: number | null;
    nombre: string;
    apellidos: string;
    telefono: string;
    correo: string;
    ocupacion: string;
    parentesco: string | null;
    responsable_pago: boolean;
    contacto_emergencia: boolean;
};

export const tutorVacio: DatosTutor = {
    modo: 'nuevo',
    id: null,
    nombre: '',
    apellidos: '',
    telefono: '',
    correo: '',
    ocupacion: '',
    parentesco: null,
    responsable_pago: true,
    contacto_emergencia: true,
};

const MODOS: { valor: DatosTutor['modo']; etiqueta: string }[] = [
    { valor: 'nuevo', etiqueta: 'Registrar nuevo' },
    { valor: 'existente', etiqueta: 'Ya registrado' },
    { valor: 'ninguno', etiqueta: 'Después' },
];

/**
 * Captura de un tutor: nuevo o existente (por ejemplo, el de un hermano) y
 * datos del vínculo. `prefijo` traduce los errores anidados ('tutor.').
 */
export function FormularioTutor({
    datos,
    cambiar,
    errores,
    parentescos,
    prefijo = '',
    permitirDespues = false,
}: {
    datos: DatosTutor;
    cambiar: (parcial: Partial<DatosTutor>) => void;
    errores: Partial<Record<string, string>>;
    parentescos: Opcion[];
    prefijo?: string;
    permitirDespues?: boolean;
}) {
    const e = (campo: string) => errores[`${prefijo}${campo}`];
    const modos = MODOS.filter((m) => permitirDespues || m.valor !== 'ninguno');

    return (
        <div className="grid gap-5">
            <div
                role="radiogroup"
                aria-label="Tutor"
                className="inline-flex w-fit flex-wrap gap-0.5 rounded-lg bg-muted/70 p-0.5"
            >
                {modos.map((m) => (
                    <button
                        key={m.valor}
                        type="button"
                        role="radio"
                        aria-checked={datos.modo === m.valor}
                        onClick={() => cambiar({ modo: m.valor })}
                        className={cn(
                            'inline-flex h-8 items-center rounded-md px-3 text-[13px] font-medium transition-colors',
                            datos.modo === m.valor
                                ? 'bg-surface text-foreground shadow-sm'
                                : 'text-muted-foreground hover:text-foreground',
                        )}
                    >
                        {m.etiqueta}
                    </button>
                ))}
            </div>

            {datos.modo === 'ninguno' && (
                <p className="rounded-lg border border-dashed border-border-strong px-4 py-3 text-sm text-muted-foreground">
                    Podrás vincular tutores desde el expediente del alumno. Sin
                    tutor responsable no se podrán emitir estados de cuenta a su
                    nombre.
                </p>
            )}

            {datos.modo === 'existente' && (
                <div className="grid gap-1.5">
                    <span className="text-[13px] font-medium">
                        Buscar tutor por nombre o correo
                    </span>
                    <BuscadorRemoto<TutorBusqueda>
                        etiqueta="Tutores encontrados"
                        url={urlsEscolar.buscarTutores}
                        elegido={datos.id}
                        alElegir={(t) => cambiar({ id: t.id })}
                        renderizar={(t) => (
                            <>
                                <span className="block truncate font-medium">
                                    {t.nombre_completo}
                                </span>
                                <span className="block truncate text-xs text-muted-foreground">
                                    {[
                                        t.telefono,
                                        t.correo,
                                        t.alumnos_count === 1
                                            ? '1 alumno'
                                            : `${t.alumnos_count} alumnos`,
                                    ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </span>
                            </>
                        )}
                    />
                    {e('id') && (
                        <p className="text-xs font-medium text-danger">
                            {e('id')}
                        </p>
                    )}
                </div>
            )}

            {datos.modo === 'nuevo' && (
                <div className="grid gap-4 sm:grid-cols-2">
                    <Campo etiqueta="Nombre(s)" requerido error={e('nombre')}>
                        {(p) => (
                            <input
                                {...p}
                                className={claseControl}
                                value={datos.nombre}
                                onChange={(ev) =>
                                    cambiar({ nombre: ev.target.value })
                                }
                            />
                        )}
                    </Campo>
                    <Campo etiqueta="Apellidos" error={e('apellidos')}>
                        {(p) => (
                            <input
                                {...p}
                                className={claseControl}
                                value={datos.apellidos}
                                onChange={(ev) =>
                                    cambiar({ apellidos: ev.target.value })
                                }
                            />
                        )}
                    </Campo>
                    <Campo etiqueta="Teléfono celular" error={e('telefono')}>
                        {(p) => (
                            <CampoTelefono
                                id={p.id}
                                aria-describedby={p['aria-describedby']}
                                invalido={Boolean(e('telefono'))}
                                valor={datos.telefono}
                                alCambiar={(v) => cambiar({ telefono: v })}
                            />
                        )}
                    </Campo>
                    <Campo etiqueta="Correo" error={e('correo')}>
                        {(p) => (
                            <input
                                {...p}
                                type="email"
                                className={claseControl}
                                value={datos.correo}
                                onChange={(ev) =>
                                    cambiar({ correo: ev.target.value })
                                }
                            />
                        )}
                    </Campo>
                    <Campo
                        etiqueta="Ocupación"
                        error={e('ocupacion')}
                        className="sm:col-span-2"
                    >
                        {(p) => (
                            <input
                                {...p}
                                className={claseControl}
                                value={datos.ocupacion}
                                onChange={(ev) =>
                                    cambiar({ ocupacion: ev.target.value })
                                }
                            />
                        )}
                    </Campo>
                </div>
            )}

            {datos.modo !== 'ninguno' && (
                <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
                    <Campo
                        etiqueta="Parentesco"
                        requerido
                        error={e('parentesco')}
                    >
                        {(p) => (
                            <Selector
                                id={p.id}
                                invalido={Boolean(e('parentesco'))}
                                opciones={parentescos}
                                valor={datos.parentesco}
                                alCambiar={(v) =>
                                    cambiar({
                                        parentesco:
                                            v === null ? null : String(v),
                                    })
                                }
                                marcador="Elige el parentesco"
                            />
                        )}
                    </Campo>
                    <div className="grid content-end gap-2.5 pb-1">
                        <Casilla
                            etiqueta="Responsable de pago"
                            marcada={datos.responsable_pago}
                            alCambiar={(v) => cambiar({ responsable_pago: v })}
                        />
                        <Casilla
                            etiqueta="Contacto de emergencia"
                            marcada={datos.contacto_emergencia}
                            alCambiar={(v) =>
                                cambiar({ contacto_emergencia: v })
                            }
                        />
                    </div>
                </div>
            )}
        </div>
    );
}

export function Casilla({
    etiqueta,
    marcada,
    alCambiar,
    ayuda,
}: {
    etiqueta: string;
    marcada: boolean;
    alCambiar: (v: boolean) => void;
    ayuda?: string;
}) {
    return (
        <label className="flex min-h-6 cursor-pointer items-start gap-2.5 text-sm">
            <Checkbox
                checked={marcada}
                onCheckedChange={(v) => alCambiar(v === true)}
                className="mt-0.5"
            />
            <span>
                {etiqueta}
                {ayuda && (
                    <span className="block text-xs text-muted-foreground">
                        {ayuda}
                    </span>
                )}
            </span>
        </label>
    );
}

/** Datos del tutor listos para enviar (sin campos que no aplican al modo). */
export function tutorParaEnviar(d: DatosTutor) {
    if (d.modo === 'ninguno') {
        return { modo: 'ninguno' as const };
    }

    const vinculo = {
        parentesco: d.parentesco,
        responsable_pago: d.responsable_pago,
        contacto_emergencia: d.contacto_emergencia,
    };

    return d.modo === 'existente'
        ? { modo: 'existente' as const, id: d.id, ...vinculo }
        : {
              modo: 'nuevo' as const,
              nombre: d.nombre,
              apellidos: d.apellidos || null,
              telefono: d.telefono || null,
              correo: d.correo || null,
              ocupacion: d.ocupacion || null,
              ...vinculo,
          };
}
