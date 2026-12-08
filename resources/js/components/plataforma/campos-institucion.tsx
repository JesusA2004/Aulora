import type { InertiaFormProps } from '@inertiajs/react';
import { Campo, claseControl } from '@/components/sistema/campo';
import { CampoTelefono } from '@/components/sistema/campo-numero';
import { cn } from '@/lib/utils';

export type DatosInstitucion = {
    nombre: string;
    nombre_corto: string;
    razon_social: string;
    rfc: string;
    correo_contacto: string;
    telefono: string;
    dominio: string;
};

export type PlanOpcion = {
    id: number;
    nombre: string;
    activo: boolean;
    limite_alumnos: number | null;
    limite_usuarios: number | null;
    limite_planteles: number | null;
    modulos: string[];
};

/** Datos de identidad y contacto de una institución (alta y edición). */
export function CamposInstitucion<T extends DatosInstitucion>({
    form,
}: {
    form: InertiaFormProps<T>;
}) {
    const datos = form.data as DatosInstitucion;
    const errores = form.errors as Partial<
        Record<keyof DatosInstitucion, string>
    >;
    const poner = (campo: keyof DatosInstitucion, valor: string) =>
        (form.setData as unknown as (c: string, v: string) => void)(
            campo,
            valor,
        );

    return (
        <div className="grid gap-4 sm:grid-cols-2">
            <Campo
                etiqueta="Nombre oficial"
                requerido
                error={errores.nombre}
                className="sm:col-span-2"
            >
                {(p) => (
                    <input
                        {...p}
                        className={claseControl}
                        value={datos.nombre}
                        onChange={(e) => poner('nombre', e.target.value)}
                        placeholder="Colegio Valle Alto"
                    />
                )}
            </Campo>
            <Campo
                etiqueta="Nombre corto"
                requerido
                error={errores.nombre_corto}
            >
                {(p) => (
                    <input
                        {...p}
                        className={claseControl}
                        maxLength={60}
                        value={datos.nombre_corto}
                        onChange={(e) => poner('nombre_corto', e.target.value)}
                        placeholder="Valle Alto"
                    />
                )}
            </Campo>
            <Campo etiqueta="RFC" error={errores.rfc}>
                {(p) => (
                    <input
                        {...p}
                        className={cn(claseControl, 'uppercase')}
                        maxLength={13}
                        value={datos.rfc}
                        onChange={(e) =>
                            poner('rfc', e.target.value.toUpperCase())
                        }
                    />
                )}
            </Campo>
            <Campo
                etiqueta="Razón social"
                error={errores.razon_social}
                className="sm:col-span-2"
            >
                {(p) => (
                    <input
                        {...p}
                        className={claseControl}
                        value={datos.razon_social}
                        onChange={(e) => poner('razon_social', e.target.value)}
                    />
                )}
            </Campo>
            <Campo
                etiqueta="Correo de contacto"
                error={errores.correo_contacto}
            >
                {(p) => (
                    <input
                        {...p}
                        type="email"
                        className={claseControl}
                        value={datos.correo_contacto}
                        onChange={(e) =>
                            poner('correo_contacto', e.target.value)
                        }
                    />
                )}
            </Campo>
            <Campo etiqueta="Teléfono" error={errores.telefono}>
                {(p) => (
                    <CampoTelefono
                        id={p.id}
                        aria-describedby={p['aria-describedby']}
                        invalido={p['aria-invalid']}
                        valor={datos.telefono}
                        alCambiar={(v) => poner('telefono', v)}
                    />
                )}
            </Campo>
            <Campo
                etiqueta="Dominio personalizado"
                error={errores.dominio}
                ayuda="Opcional. Sin https://, p. ej. sistema.colegio.mx"
                className="sm:col-span-2"
            >
                {(p) => (
                    <input
                        {...p}
                        className={cn(claseControl, 'font-mono')}
                        value={datos.dominio}
                        onChange={(e) =>
                            poner(
                                'dominio',
                                e.target.value.toLowerCase().trim(),
                            )
                        }
                        placeholder="sistema.colegio.mx"
                    />
                )}
            </Campo>
        </div>
    );
}
