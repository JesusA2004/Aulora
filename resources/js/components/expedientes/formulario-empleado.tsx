import { useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { useEffect } from 'react';
import { Campo, claseControl } from '@/components/sistema/campo';
import { CampoTelefono } from '@/components/sistema/campo-numero';
import { PanelLateral } from '@/components/sistema/panel-lateral';
import { Selector } from '@/components/sistema/selector';
import { SelectorFecha } from '@/components/sistema/selector-fecha';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type Empleado = {
    id: number;
    numero_empleado: string;
    nombre: string;
    apellido_paterno: string;
    apellido_materno: string | null;
    nombre_completo: string;
    tipo: string;
    puesto: string | null;
    plantel_id: number | null;
    plantel: string | null;
    correo: string | null;
    telefono: string | null;
    fecha_ingreso: string | null;
    fecha_baja: string | null;
    estatus: string;
    notas: string | null;
    curp: string | null;
    rfc: string | null;
    nss: string | null;
};

export type CatalogosPersonal = {
    tipos: { valor: string; etiqueta: string }[];
    estatus: { valor: string; etiqueta: string }[];
    planteles: { valor: number; etiqueta: string }[];
};

const vacio = {
    numero_empleado: '',
    nombre: '',
    apellido_paterno: '',
    apellido_materno: '',
    tipo: 'docente',
    puesto: '',
    plantel_id: null as number | null,
    correo: '',
    telefono: '',
    fecha_ingreso: null as string | null,
    fecha_baja: null as string | null,
    estatus: 'activo',
    notas: '',
    curp: '',
    rfc: '',
    nss: '',
};

/**
 * Alta y edición de un empleado en panel lateral. RFC, CURP y NSS solo se
 * muestran a quien puede gestionar personal (el backend ya los omite).
 */
export function FormularioEmpleado({
    abierto,
    alCambiar,
    empleado,
    catalogos,
    siguienteNumero,
}: {
    abierto: boolean;
    alCambiar: (abierto: boolean) => void;
    empleado?: Empleado | null;
    catalogos: CatalogosPersonal;
    siguienteNumero?: string;
}) {
    const f = useForm({ ...vacio });

    useEffect(() => {
        if (!abierto) {
            return;
        }

        f.clearErrors();
        f.setData(
            empleado
                ? {
                      numero_empleado: empleado.numero_empleado,
                      nombre: empleado.nombre,
                      apellido_paterno: empleado.apellido_paterno,
                      apellido_materno: empleado.apellido_materno ?? '',
                      tipo: empleado.tipo,
                      puesto: empleado.puesto ?? '',
                      plantel_id: empleado.plantel_id,
                      correo: empleado.correo ?? '',
                      telefono: empleado.telefono ?? '',
                      fecha_ingreso: empleado.fecha_ingreso,
                      fecha_baja: empleado.fecha_baja,
                      estatus: empleado.estatus,
                      notas: empleado.notas ?? '',
                      curp: empleado.curp ?? '',
                      rfc: empleado.rfc ?? '',
                      nss: empleado.nss ?? '',
                  }
                : { ...vacio },
        );
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [abierto, empleado?.id]);

    const guardar = (e: React.FormEvent) => {
        e.preventDefault();
        const opciones = {
            preserveScroll: true,
            onSuccess: () => alCambiar(false),
        };

        if (empleado) {
            f.put(`/personal/${empleado.id}`, opciones);
        } else {
            f.post('/personal', opciones);
        }
    };

    const texto =
        (
            campo:
                | 'nombre'
                | 'apellido_paterno'
                | 'apellido_materno'
                | 'puesto'
                | 'correo'
                | 'numero_empleado',
            extra: React.InputHTMLAttributes<HTMLInputElement> = {},
        ) =>
        (p: { id: string }) => (
            <input
                {...p}
                {...extra}
                value={f.data[campo]}
                onChange={(e) => f.setData(campo, e.target.value)}
                className={claseControl}
            />
        );

    return (
        <PanelLateral
            abierto={abierto}
            alCambiar={alCambiar}
            titulo={
                empleado ? `Editar a ${empleado.nombre}` : 'Registrar empleado'
            }
            subtitulo={
                empleado
                    ? empleado.numero_empleado
                    : 'Después podrás subir su CV, títulos e identificaciones.'
            }
            pie={
                <>
                    <Button variant="ghost" onClick={() => alCambiar(false)}>
                        Cancelar
                    </Button>
                    <Button
                        type="submit"
                        form="form-empleado"
                        disabled={f.processing}
                    >
                        {f.processing && (
                            <LoaderCircle
                                className="animate-spin"
                                aria-hidden="true"
                            />
                        )}
                        {empleado ? 'Guardar cambios' : 'Registrar empleado'}
                    </Button>
                </>
            }
        >
            <form id="form-empleado" onSubmit={guardar} className="grid gap-5">
                <fieldset className="grid gap-4">
                    <legend className="mb-1 font-display text-sm font-bold">
                        Datos generales
                    </legend>
                    <Campo
                        etiqueta="Nombre(s)"
                        requerido
                        error={f.errors.nombre}
                    >
                        {texto('nombre', {
                            autoComplete: 'off',
                            maxLength: 100,
                        })}
                    </Campo>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Campo
                            etiqueta="Primer apellido"
                            requerido
                            error={f.errors.apellido_paterno}
                        >
                            {texto('apellido_paterno', { maxLength: 80 })}
                        </Campo>
                        <Campo
                            etiqueta="Segundo apellido"
                            error={f.errors.apellido_materno}
                        >
                            {texto('apellido_materno', { maxLength: 80 })}
                        </Campo>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Campo
                            etiqueta="Tipo de personal"
                            requerido
                            error={f.errors.tipo}
                        >
                            {(p) => (
                                <select
                                    {...p}
                                    value={f.data.tipo}
                                    onChange={(e) =>
                                        f.setData('tipo', e.target.value)
                                    }
                                    className={claseControl}
                                >
                                    {catalogos.tipos.map((t) => (
                                        <option key={t.valor} value={t.valor}>
                                            {t.etiqueta}
                                        </option>
                                    ))}
                                </select>
                            )}
                        </Campo>
                        <Campo etiqueta="Puesto" error={f.errors.puesto}>
                            {texto('puesto', {
                                maxLength: 120,
                                placeholder: 'Ej. Docente de 3.º de primaria',
                            })}
                        </Campo>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Campo etiqueta="Plantel" error={f.errors.plantel_id}>
                            {(p) => (
                                <Selector
                                    id={p.id}
                                    opciones={catalogos.planteles}
                                    valor={f.data.plantel_id}
                                    alCambiar={(v) =>
                                        f.setData(
                                            'plantel_id',
                                            v === null ? null : Number(v),
                                        )
                                    }
                                    marcador="Sin plantel"
                                />
                            )}
                        </Campo>
                        <Campo
                            etiqueta="Número de empleado"
                            ayuda={
                                empleado
                                    ? undefined
                                    : `Si lo dejas vacío se asigna ${siguienteNumero ?? 'el siguiente'}.`
                            }
                            error={f.errors.numero_empleado}
                        >
                            {texto('numero_empleado', {
                                maxLength: 30,
                                placeholder: siguienteNumero,
                            })}
                        </Campo>
                    </div>
                </fieldset>

                <fieldset className="grid gap-4">
                    <legend className="mb-1 font-display text-sm font-bold">
                        Contacto
                    </legend>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Campo etiqueta="Correo" error={f.errors.correo}>
                            {texto('correo', {
                                type: 'email',
                                inputMode: 'email',
                                maxLength: 160,
                            })}
                        </Campo>
                        <Campo etiqueta="Teléfono" error={f.errors.telefono}>
                            {(p) => (
                                <CampoTelefono
                                    id={p.id}
                                    valor={f.data.telefono}
                                    alCambiar={(v) => f.setData('telefono', v)}
                                    invalido={Boolean(f.errors.telefono)}
                                />
                            )}
                        </Campo>
                    </div>
                </fieldset>

                <fieldset className="grid gap-4">
                    <legend className="mb-1 font-display text-sm font-bold">
                        Datos laborales y fiscales
                    </legend>
                    <div className="grid gap-4 sm:grid-cols-3">
                        <Campo etiqueta="CURP" error={f.errors.curp}>
                            {(p) => (
                                <input
                                    {...p}
                                    value={f.data.curp}
                                    onChange={(e) =>
                                        f.setData(
                                            'curp',
                                            e.target.value.toUpperCase(),
                                        )
                                    }
                                    maxLength={18}
                                    className={cn(claseControl, 'uppercase')}
                                />
                            )}
                        </Campo>
                        <Campo etiqueta="RFC" error={f.errors.rfc}>
                            {(p) => (
                                <input
                                    {...p}
                                    value={f.data.rfc}
                                    onChange={(e) =>
                                        f.setData(
                                            'rfc',
                                            e.target.value.toUpperCase(),
                                        )
                                    }
                                    maxLength={13}
                                    className={cn(claseControl, 'uppercase')}
                                />
                            )}
                        </Campo>
                        <Campo etiqueta="NSS" error={f.errors.nss}>
                            {(p) => (
                                <input
                                    {...p}
                                    value={f.data.nss}
                                    inputMode="numeric"
                                    onChange={(e) =>
                                        f.setData(
                                            'nss',
                                            e.target.value.replace(/\D/g, ''),
                                        )
                                    }
                                    maxLength={11}
                                    className={cn(claseControl, 'cifras')}
                                />
                            )}
                        </Campo>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-3">
                        <Campo
                            etiqueta="Estatus"
                            requerido
                            error={f.errors.estatus}
                        >
                            {(p) => (
                                <select
                                    {...p}
                                    value={f.data.estatus}
                                    onChange={(e) =>
                                        f.setData('estatus', e.target.value)
                                    }
                                    className={claseControl}
                                >
                                    {catalogos.estatus.map((t) => (
                                        <option key={t.valor} value={t.valor}>
                                            {t.etiqueta}
                                        </option>
                                    ))}
                                </select>
                            )}
                        </Campo>
                        <Campo
                            etiqueta="Fecha de ingreso"
                            error={f.errors.fecha_ingreso}
                        >
                            {(p) => (
                                <SelectorFecha
                                    id={p.id}
                                    valor={f.data.fecha_ingreso}
                                    alCambiar={(v) =>
                                        f.setData('fecha_ingreso', v)
                                    }
                                />
                            )}
                        </Campo>
                        {f.data.estatus === 'baja' && (
                            <Campo
                                etiqueta="Fecha de baja"
                                requerido
                                error={f.errors.fecha_baja}
                            >
                                {(p) => (
                                    <SelectorFecha
                                        id={p.id}
                                        valor={f.data.fecha_baja}
                                        alCambiar={(v) =>
                                            f.setData('fecha_baja', v)
                                        }
                                        invalido={Boolean(f.errors.fecha_baja)}
                                    />
                                )}
                            </Campo>
                        )}
                    </div>
                    <Campo etiqueta="Notas internas" error={f.errors.notas}>
                        {(p) => (
                            <textarea
                                {...p}
                                rows={3}
                                maxLength={2000}
                                value={f.data.notas}
                                onChange={(e) =>
                                    f.setData('notas', e.target.value)
                                }
                                className={cn(claseControl, 'h-auto py-2')}
                            />
                        )}
                    </Campo>
                </fieldset>
            </form>
        </PanelLateral>
    );
}
