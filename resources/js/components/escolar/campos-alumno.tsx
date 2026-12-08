import { DatoRestringido } from '@/components/escolar/dato-restringido';
import type { CatalogosAlumno } from '@/components/escolar/tipos';
import { Campo, claseControl } from '@/components/sistema/campo';
import { Selector } from '@/components/sistema/selector';
import { SelectorFecha } from '@/components/sistema/selector-fecha';

export type DatosPersonales = {
    nombre: string;
    apellido_paterno: string;
    apellido_materno: string;
    curp: string;
    fecha_nacimiento: string | null;
    sexo: string | null;
    tipo_sangre: string | null;
    alergias: string;
    notas: string;
};

type Errores = Partial<Record<string, string>>;

/**
 * Datos personales del alumno (alta y edición). Sin permiso de datos
 * sensibles, en edición los campos protegidos no se muestran ni se envían.
 */
export function CamposAlumno<T extends DatosPersonales>({
    datos,
    cambiar,
    errores,
    catalogos,
    sensibles = true,
}: {
    datos: T;
    cambiar: <K extends keyof DatosPersonales>(
        campo: K,
        valor: DatosPersonales[K],
    ) => void;
    errores: Errores;
    catalogos: CatalogosAlumno;
    /** false: CURP, nacimiento, sangre y alergias quedan restringidos. */
    sensibles?: boolean;
}) {
    const hoy = new Date().toISOString().slice(0, 10);

    return (
        <div className="grid gap-5">
            <div className="grid gap-4 sm:grid-cols-3">
                <Campo etiqueta="Nombre(s)" requerido error={errores.nombre}>
                    {(p) => (
                        <input
                            {...p}
                            className={claseControl}
                            value={datos.nombre}
                            onChange={(e) => cambiar('nombre', e.target.value)}
                            autoComplete="off"
                        />
                    )}
                </Campo>
                <Campo
                    etiqueta="Apellido paterno"
                    requerido
                    error={errores.apellido_paterno}
                >
                    {(p) => (
                        <input
                            {...p}
                            className={claseControl}
                            value={datos.apellido_paterno}
                            onChange={(e) =>
                                cambiar('apellido_paterno', e.target.value)
                            }
                            autoComplete="off"
                        />
                    )}
                </Campo>
                <Campo
                    etiqueta="Apellido materno"
                    error={errores.apellido_materno}
                >
                    {(p) => (
                        <input
                            {...p}
                            className={claseControl}
                            value={datos.apellido_materno}
                            onChange={(e) =>
                                cambiar('apellido_materno', e.target.value)
                            }
                            autoComplete="off"
                        />
                    )}
                </Campo>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
                {sensibles ? (
                    <>
                        <Campo
                            etiqueta="CURP"
                            error={errores.curp}
                            ayuda="18 caracteres; la validamos al guardar."
                        >
                            {(p) => (
                                <input
                                    {...p}
                                    className={`${claseControl} font-mono tracking-wide uppercase`}
                                    value={datos.curp}
                                    maxLength={18}
                                    onChange={(e) =>
                                        cambiar(
                                            'curp',
                                            e.target.value
                                                .toUpperCase()
                                                .replace(/[^A-Z0-9]/g, ''),
                                        )
                                    }
                                    autoComplete="off"
                                    spellCheck={false}
                                />
                            )}
                        </Campo>
                        <Campo
                            etiqueta="Fecha de nacimiento"
                            error={errores.fecha_nacimiento}
                        >
                            {(p) => (
                                <SelectorFecha
                                    id={p.id}
                                    aria-describedby={p['aria-describedby']}
                                    invalido={Boolean(errores.fecha_nacimiento)}
                                    valor={datos.fecha_nacimiento}
                                    maximo={hoy}
                                    alCambiar={(v) =>
                                        cambiar('fecha_nacimiento', v)
                                    }
                                />
                            )}
                        </Campo>
                    </>
                ) : (
                    <>
                        <div className="grid gap-1.5">
                            <span className="text-[13px] font-medium">
                                CURP
                            </span>
                            <span className="flex h-9 items-center text-sm">
                                <DatoRestringido />
                            </span>
                        </div>
                        <div className="grid gap-1.5">
                            <span className="text-[13px] font-medium">
                                Fecha de nacimiento
                            </span>
                            <span className="flex h-9 items-center text-sm">
                                <DatoRestringido />
                            </span>
                        </div>
                    </>
                )}
                <Campo etiqueta="Sexo" error={errores.sexo}>
                    {(p) => (
                        <Selector
                            id={p.id}
                            aria-describedby={p['aria-describedby']}
                            opciones={catalogos.sexos}
                            valor={datos.sexo}
                            alCambiar={(v) =>
                                cambiar('sexo', v === null ? null : String(v))
                            }
                            marcador="Sin especificar"
                        />
                    )}
                </Campo>
            </div>

            {sensibles && (
                <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                    <Campo
                        etiqueta="Tipo de sangre"
                        error={errores.tipo_sangre}
                    >
                        {(p) => (
                            <Selector
                                id={p.id}
                                opciones={catalogos.tiposSangre}
                                valor={datos.tipo_sangre}
                                alCambiar={(v) =>
                                    cambiar(
                                        'tipo_sangre',
                                        v === null ? null : String(v),
                                    )
                                }
                                marcador="Sin dato"
                            />
                        )}
                    </Campo>
                    <Campo
                        etiqueta="Alergias o condiciones médicas"
                        error={errores.alergias}
                    >
                        {(p) => (
                            <input
                                {...p}
                                className={claseControl}
                                value={datos.alergias}
                                onChange={(e) =>
                                    cambiar('alergias', e.target.value)
                                }
                                placeholder="Ninguna conocida"
                            />
                        )}
                    </Campo>
                </div>
            )}

            <Campo
                etiqueta="Notas internas"
                error={errores.notas}
                ayuda="Visibles solo para el personal con acceso al expediente."
            >
                {(p) => (
                    <textarea
                        {...p}
                        rows={3}
                        className={`${claseControl} h-auto py-2`}
                        value={datos.notas}
                        onChange={(e) => cambiar('notas', e.target.value)}
                    />
                )}
            </Campo>
        </div>
    );
}
