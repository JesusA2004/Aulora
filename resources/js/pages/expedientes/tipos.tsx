import { router, useForm } from '@inertiajs/react';
import {
    Briefcase,
    GraduationCap,
    LoaderCircle,
    Pencil,
    Plus,
} from 'lucide-react';
import { useState } from 'react';
import { NavExpedientes } from '@/components/expedientes/nav-expedientes';
import { Campo, claseControl } from '@/components/sistema/campo';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { PanelLateral } from '@/components/sistema/panel-lateral';
import { Button } from '@/components/ui/button';
import { formatoNumero } from '@/lib/formato';
import { usePermisos } from '@/lib/permisos';
import { cn } from '@/lib/utils';

type Tipo = {
    id: number;
    aplica_a: 'alumno' | 'empleado';
    nombre: string;
    descripcion: string | null;
    obligatorio: boolean;
    requiere_vigencia: boolean;
    activo: boolean;
    orden: number;
    documentos: number;
};

const GRUPOS = [
    {
        clave: 'alumno',
        titulo: 'Alumnos',
        icono: GraduationCap,
        modulo: 'control_escolar',
    },
    {
        clave: 'empleado',
        titulo: 'Personal',
        icono: Briefcase,
        modulo: 'recursos_humanos',
    },
] as const;

/**
 * Catálogo de documentos que la institución pide a alumnos y a personal.
 */
export default function TiposDocumento({
    tipos,
    puedeEditar,
}: {
    tipos: Tipo[];
    puedeEditar: boolean;
}) {
    const { tieneModulo } = usePermisos();
    const [panel, setPanel] = useState<{
        abierto: boolean;
        tipo: Tipo | null;
        aplica: 'alumno' | 'empleado';
    }>({ abierto: false, tipo: null, aplica: 'alumno' });
    const formulario = useForm({
        aplica_a: 'alumno' as 'alumno' | 'empleado',
        nombre: '',
        descripcion: '',
        obligatorio: true,
        requiere_vigencia: false,
        activo: true,
    });

    const abrir = (aplica: 'alumno' | 'empleado', tipo: Tipo | null) => {
        formulario.clearErrors();
        formulario.setData({
            aplica_a: aplica,
            nombre: tipo?.nombre ?? '',
            descripcion: tipo?.descripcion ?? '',
            obligatorio: tipo?.obligatorio ?? true,
            requiere_vigencia: tipo?.requiere_vigencia ?? false,
            activo: tipo?.activo ?? true,
        });
        setPanel({ abierto: true, tipo, aplica });
    };

    const guardar = (e: React.FormEvent) => {
        e.preventDefault();
        const opciones = {
            preserveScroll: true,
            onSuccess: () => setPanel((p) => ({ ...p, abierto: false })),
        };

        if (panel.tipo) {
            formulario.transform(({ aplica_a: _a, ...resto }) => resto);
            formulario.put(`/expedientes/tipos/${panel.tipo.id}`, opciones);
        } else {
            formulario.transform((d) => d);
            formulario.post('/expedientes/tipos', opciones);
        }
    };

    const alternar = (
        t: Tipo,
        campo: 'obligatorio' | 'requiere_vigencia' | 'activo',
    ) => {
        router.put(
            `/expedientes/tipos/${t.id}`,
            {
                nombre: t.nombre,
                descripcion: t.descripcion,
                obligatorio: t.obligatorio,
                requiere_vigencia: t.requiere_vigencia,
                activo: t.activo,
                [campo]: !t[campo],
            },
            { preserveScroll: true, only: ['tipos', 'flash'] },
        );
    };

    return (
        <>
            <EncabezadoPagina
                titulo="Documentos que se piden"
                descripcion="Define qué documentos forman un expediente completo. Los obligatorios cuentan para el avance; los que tienen vigencia avisan cuando vencen."
                migas={[
                    { titulo: 'Expedientes', href: '/expedientes' },
                    { titulo: 'Catálogo' },
                ]}
                debajo={<NavExpedientes />}
            />

            <div className="grid gap-8 xl:grid-cols-2">
                {GRUPOS.filter((g) => tieneModulo(g.modulo)).map((g) => {
                    const lista = tipos.filter((t) => t.aplica_a === g.clave);

                    return (
                        <section
                            key={g.clave}
                            aria-labelledby={`grupo-${g.clave}`}
                        >
                            <div className="mb-3 flex items-center justify-between gap-3">
                                <h2
                                    id={`grupo-${g.clave}`}
                                    className="flex items-center gap-2 font-display text-lg font-bold"
                                >
                                    <g.icono
                                        className="size-4 text-muted-foreground"
                                        aria-hidden="true"
                                    />
                                    {g.titulo}
                                    <span className="cifras text-sm font-medium text-muted-foreground">
                                        {lista.filter((t) => t.activo).length}
                                    </span>
                                </h2>
                                {puedeEditar && (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => abrir(g.clave, null)}
                                    >
                                        <Plus aria-hidden="true" />
                                        Agregar
                                    </Button>
                                )}
                            </div>
                            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
                                {lista.length === 0 && (
                                    <li className="px-4 py-8 text-center text-sm text-muted-foreground">
                                        Aún no hay documentos en el catálogo.
                                    </li>
                                )}
                                {lista.map((t) => (
                                    <li
                                        key={t.id}
                                        className={cn(
                                            'flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3',
                                            !t.activo && 'bg-muted/40',
                                        )}
                                    >
                                        <div className="min-w-0 flex-1 basis-48">
                                            <p
                                                className={cn(
                                                    'text-sm font-medium',
                                                    !t.activo &&
                                                        'text-muted-foreground line-through',
                                                )}
                                            >
                                                {t.nombre}
                                            </p>
                                            <p className="truncate text-xs text-muted-foreground">
                                                {t.descripcion ??
                                                    'Sin descripción'}{' '}
                                                · {formatoNumero(t.documentos)}{' '}
                                                archivo
                                                {t.documentos === 1 ? '' : 's'}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <Interruptor
                                                etiqueta="Obligatorio"
                                                activo={t.obligatorio}
                                                deshabilitado={!puedeEditar}
                                                alCambiar={() =>
                                                    alternar(t, 'obligatorio')
                                                }
                                            />
                                            <Interruptor
                                                etiqueta="Vigencia"
                                                activo={t.requiere_vigencia}
                                                deshabilitado={!puedeEditar}
                                                alCambiar={() =>
                                                    alternar(
                                                        t,
                                                        'requiere_vigencia',
                                                    )
                                                }
                                            />
                                            <Interruptor
                                                etiqueta="Activo"
                                                activo={t.activo}
                                                deshabilitado={!puedeEditar}
                                                alCambiar={() =>
                                                    alternar(t, 'activo')
                                                }
                                            />
                                            {puedeEditar && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        abrir(g.clave, t)
                                                    }
                                                    aria-label={`Editar ${t.nombre}`}
                                                    className="grid size-10 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground sm:size-8"
                                                >
                                                    <Pencil
                                                        className="size-4"
                                                        aria-hidden="true"
                                                    />
                                                </button>
                                            )}
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    );
                })}
            </div>

            <PanelLateral
                abierto={panel.abierto}
                alCambiar={(v) => setPanel((p) => ({ ...p, abierto: v }))}
                ancho="sm"
                titulo={
                    panel.tipo
                        ? 'Editar documento'
                        : `Nuevo documento para ${panel.aplica === 'alumno' ? 'alumnos' : 'personal'}`
                }
                pie={
                    <>
                        <Button
                            variant="ghost"
                            onClick={() =>
                                setPanel((p) => ({ ...p, abierto: false }))
                            }
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="submit"
                            form="form-tipo"
                            disabled={formulario.processing}
                        >
                            {formulario.processing && (
                                <LoaderCircle
                                    className="animate-spin"
                                    aria-hidden="true"
                                />
                            )}
                            {panel.tipo
                                ? 'Guardar cambios'
                                : 'Agregar al catálogo'}
                        </Button>
                    </>
                }
            >
                <form id="form-tipo" onSubmit={guardar} className="grid gap-4">
                    <Campo
                        etiqueta="Nombre"
                        requerido
                        error={formulario.errors.nombre}
                    >
                        {(p) => (
                            <input
                                {...p}
                                value={formulario.data.nombre}
                                onChange={(e) =>
                                    formulario.setData('nombre', e.target.value)
                                }
                                maxLength={120}
                                className={claseControl}
                            />
                        )}
                    </Campo>
                    <Campo
                        etiqueta="Indicaciones"
                        ayuda="Se muestran a quien captura el documento."
                        error={formulario.errors.descripcion}
                    >
                        {(p) => (
                            <textarea
                                {...p}
                                rows={3}
                                value={formulario.data.descripcion}
                                onChange={(e) =>
                                    formulario.setData(
                                        'descripcion',
                                        e.target.value,
                                    )
                                }
                                maxLength={300}
                                className={cn(claseControl, 'h-auto py-2')}
                            />
                        )}
                    </Campo>
                    <div className="grid gap-2">
                        <Opcion
                            etiqueta="Obligatorio"
                            detalle="Cuenta para el expediente completo."
                            marcada={formulario.data.obligatorio}
                            alCambiar={(v) =>
                                formulario.setData('obligatorio', v)
                            }
                        />
                        <Opcion
                            etiqueta="Tiene vigencia"
                            detalle="Pide la fecha de vencimiento al subirlo (INE, comprobante de domicilio)."
                            marcada={formulario.data.requiere_vigencia}
                            alCambiar={(v) =>
                                formulario.setData('requiere_vigencia', v)
                            }
                        />
                        <Opcion
                            etiqueta="Activo"
                            detalle="Si lo desactivas deja de pedirse; los archivos se conservan."
                            marcada={formulario.data.activo}
                            alCambiar={(v) => formulario.setData('activo', v)}
                        />
                    </div>
                </form>
            </PanelLateral>
        </>
    );
}

function Interruptor({
    etiqueta,
    activo,
    deshabilitado,
    alCambiar,
}: {
    etiqueta: string;
    activo: boolean;
    deshabilitado?: boolean;
    alCambiar: () => void;
}) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={activo}
            disabled={deshabilitado}
            onClick={alCambiar}
            className={cn(
                'inline-flex h-8 items-center rounded-full px-2.5 text-xs font-medium transition-colors disabled:cursor-default',
                activo
                    ? 'bg-secondary text-secondary-foreground'
                    : 'text-muted-foreground hover:bg-muted',
            )}
        >
            {etiqueta}
        </button>
    );
}

function Opcion({
    etiqueta,
    detalle,
    marcada,
    alCambiar,
}: {
    etiqueta: string;
    detalle: string;
    marcada: boolean;
    alCambiar: (v: boolean) => void;
}) {
    return (
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 hover:border-border-strong">
            <input
                type="checkbox"
                checked={marcada}
                onChange={(e) => alCambiar(e.target.checked)}
                className="mt-0.5 size-4 accent-[var(--color-primary)]"
            />
            <span>
                <span className="block text-sm font-medium">{etiqueta}</span>
                <span className="block text-xs text-muted-foreground">
                    {detalle}
                </span>
            </span>
        </label>
    );
}
