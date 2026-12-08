import { router, useForm } from '@inertiajs/react';
import {
    Ban,
    CirclePlay,
    LoaderCircle,
    PauseCircle,
    RotateCcw,
    ShieldCheck,
    TriangleAlert,
} from 'lucide-react';
import { useState } from 'react';
import InstitucionController from '@/actions/App/Http/Controllers/Plataforma/InstitucionController';
import { BarraUso } from '@/components/administracion/barra-uso';
import { CredencialesUnaVez } from '@/components/administracion/credenciales-una-vez';
import { avisarError } from '@/components/administracion/errores';
import { SeccionCuenta } from '@/components/cuenta/seccion';
import { CamposInstitucion } from '@/components/plataforma/campos-institucion';
import type { ResumenSuscripcion } from '@/components/plataforma/estado-suscripcion';
import { ModulosInstitucion } from '@/components/plataforma/modulos-institucion';
import { SuscripcionInstitucion } from '@/components/plataforma/suscripcion-institucion';
import type { PagoSuscripcion } from '@/components/plataforma/suscripcion-institucion';
import type {
    DatosInstitucion,
    PlanOpcion,
} from '@/components/plataforma/campos-institucion';
import { Campo, claseControl } from '@/components/sistema/campo';
import { CampoCantidad } from '@/components/sistema/campo-numero';
import { Confirmar } from '@/components/sistema/confirmar';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado, tonoPorEstado } from '@/components/sistema/estado';
import { Selector } from '@/components/sistema/selector';
import { SelectorFecha } from '@/components/sistema/selector-fecha';
import { Button } from '@/components/ui/button';
import {
    formatoFecha,
    formatoFechaHora,
    formatoNumero,
    formatoRelativo,
} from '@/lib/formato';
import { cn } from '@/lib/utils';
import type { ModuloCatalogo } from '@/types/auth';

type Uso = { usados: number; limite: number | null };
type Institucion = {
    id: number;
    nombre: string;
    nombre_corto: string;
    slug: string;
    razon_social: string | null;
    rfc: string | null;
    correo_contacto: string | null;
    telefono: string | null;
    dominio: string | null;
    plan_id: number | null;
    limite_alumnos: number | null;
    limite_usuarios: number | null;
    limite_planteles: number | null;
    motivo_suspension: string | null;
    estado: string;
    estado_etiqueta: string;
    prueba_hasta: string | null;
    suspendida_en: string | null;
    creada_en: string;
    modulos: string[] | null;
    modulos_activos: string[];
    plan: { id: number; nombre: string; modulos: string[] | null } | null;
};

type Props = {
    ficha: Institucion;
    uso: { alumnos: Uso; usuarios: Uso; planteles: Uso };
    usuarios: {
        id: number;
        nombre: string;
        email: string;
        activo: boolean;
        roles: string[];
        dos_pasos: boolean;
        ultimo_acceso_en: string | null;
    }[];
    historial: {
        id: number;
        descripcion: string;
        fecha: string;
        usuario: string | null;
        motivo: string | null;
    }[];
    planes: PlanOpcion[];
    catalogo: ModuloCatalogo[];
    suscripcion: ResumenSuscripcion;
    pagos: PagoSuscripcion[];
    metodosPago: { valor: string; etiqueta: string }[];
};

type AccionEstado = 'activar' | 'suspender' | 'reactivar' | 'cancelar';

const ACCIONES: Record<
    AccionEstado,
    {
        titulo: string;
        boton: string;
        descripcion: string;
        peligro: boolean;
        motivo: boolean;
    }
> = {
    activar: {
        titulo: 'Activar institución',
        boton: 'Activar',
        descripcion:
            'Termina el periodo de prueba y la institución queda como cliente activo.',
        peligro: false,
        motivo: false,
    },
    suspender: {
        titulo: 'Suspender institución',
        boton: 'Suspender',
        descripcion:
            'Todos sus usuarios perderán el acceso de inmediato. Sus datos se conservan y puedes reactivarla cuando quieras.',
        peligro: true,
        motivo: true,
    },
    reactivar: {
        titulo: 'Reactivar institución',
        boton: 'Reactivar',
        descripcion: 'Sus usuarios podrán volver a entrar.',
        peligro: false,
        motivo: false,
    },
    cancelar: {
        titulo: 'Cancelar el servicio',
        boton: 'Cancelar servicio',
        descripcion:
            'La institución deja de ser cliente y sus usuarios pierden el acceso. Los datos se conservan por si regresa.',
        peligro: true,
        motivo: true,
    },
};

export default function DetalleInstitucion({
    ficha: institucion,
    uso,
    usuarios,
    historial,
    planes,
    catalogo,
    suscripcion,
    pagos,
    metodosPago,
}: Props) {
    const [accion, setAccion] = useState<AccionEstado | null>(null);
    const [motivo, setMotivo] = useState('');
    const [errorMotivo, setErrorMotivo] = useState<string | undefined>();
    const [procesando, setProcesando] = useState(false);

    const form = useForm<
        DatosInstitucion & {
            plan_id: number | null;
            prueba_hasta: string | null;
            limite_alumnos: number | null;
            limite_usuarios: number | null;
            limite_planteles: number | null;
        }
    >({
        nombre: institucion.nombre,
        nombre_corto: institucion.nombre_corto,
        razon_social: institucion.razon_social ?? '',
        rfc: institucion.rfc ?? '',
        correo_contacto: institucion.correo_contacto ?? '',
        telefono: institucion.telefono ?? '',
        dominio: institucion.dominio ?? '',
        plan_id: institucion.plan_id,
        prueba_hasta: institucion.prueba_hasta,
        limite_alumnos: institucion.limite_alumnos,
        limite_usuarios: institucion.limite_usuarios,
        limite_planteles: institucion.limite_planteles,
    });
    const plan = planes.find((p) => p.id === form.data.plan_id) ?? null;
    const errores = form.errors as Record<string, string | undefined>;

    const guardar = () =>
        form.submit(InstitucionController.update(institucion.id), {
            preserveScroll: true,
        });

    const cambiarEstado = () => {
        if (!accion) {
            return;
        }

        router.patch(
            InstitucionController.estado.url(institucion.id),
            { accion, motivo },
            {
                preserveScroll: true,
                onStart: () => setProcesando(true),
                onFinish: () => setProcesando(false),
                onSuccess: () => {
                    setAccion(null);
                    setMotivo('');
                },
                onError: (e) =>
                    e.motivo ? setErrorMotivo(e.motivo) : avisarError(e),
            },
        );
    };

    const botones: AccionEstado[] =
        (
            {
                prueba: ['activar', 'suspender', 'cancelar'],
                activa: ['suspender', 'cancelar'],
                suspendida: ['reactivar', 'cancelar'],
                cancelada: ['reactivar'],
            } as Record<string, AccionEstado[]>
        )[institucion.estado] ?? [];
    const iconos = {
        activar: CirclePlay,
        suspender: PauseCircle,
        reactivar: RotateCcw,
        cancelar: Ban,
    };

    return (
        <>
            <EncabezadoPagina
                titulo={institucion.nombre}
                migas={[
                    {
                        titulo: 'Instituciones',
                        href: InstitucionController.index.url(),
                    },
                    { titulo: institucion.nombre_corto },
                ]}
                descripcion={
                    <span className="flex flex-wrap items-center gap-2">
                        <Estado
                            tono={tonoPorEstado[institucion.estado] ?? 'neutro'}
                        >
                            {institucion.estado_etiqueta}
                        </Estado>
                        <span className="font-mono text-xs">
                            {institucion.slug}
                        </span>
                        <span>
                            · alta {formatoFecha(institucion.creada_en)}
                        </span>
                    </span>
                }
                acciones={botones.map((a) => {
                    const Icono = iconos[a];

                    return (
                        <Button
                            key={a}
                            variant={
                                ACCIONES[a].peligro ? 'outline' : 'default'
                            }
                            className={cn(
                                ACCIONES[a].peligro &&
                                    'text-danger hover:bg-danger-soft hover:text-danger',
                            )}
                            onClick={() => {
                                setErrorMotivo(undefined);
                                setAccion(a);
                            }}
                        >
                            <Icono aria-hidden="true" /> {ACCIONES[a].boton}
                        </Button>
                    );
                })}
            />

            {(institucion.estado === 'suspendida' ||
                institucion.estado === 'cancelada') && (
                <p
                    role="status"
                    className="mb-6 flex items-start gap-2.5 rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger"
                >
                    <TriangleAlert
                        className="mt-0.5 size-4 shrink-0"
                        aria-hidden="true"
                    />
                    <span>
                        <strong className="font-semibold">
                            Sin acceso desde{' '}
                            {formatoFecha(institucion.suspendida_en)}.
                        </strong>{' '}
                        {institucion.motivo_suspension}
                    </span>
                </p>
            )}

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
                <div className="min-w-0 space-y-6">
                    <SuscripcionInstitucion
                        institucionId={institucion.id}
                        suscripcion={suscripcion}
                        pagos={pagos}
                        metodos={metodosPago}
                    />

                    <ModulosInstitucion
                        institucionId={institucion.id}
                        catalogo={catalogo}
                        activos={institucion.modulos_activos}
                        personalizados={institucion.modulos !== null}
                        delPlan={institucion.plan?.modulos ?? []}
                        nombrePlan={institucion.plan?.nombre ?? null}
                    />

                    <SeccionCuenta titulo="Datos del colegio">
                        <CamposInstitucion form={form} />
                    </SeccionCuenta>

                    <SeccionCuenta
                        titulo="Plan y límites"
                        descripcion="Los límites vacíos se toman del plan."
                    >
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Campo
                                etiqueta="Plan"
                                requerido
                                error={errores.plan_id}
                            >
                                {(p) => (
                                    <Selector
                                        id={p.id}
                                        opciones={planes.map((pl) => ({
                                            valor: pl.id,
                                            etiqueta: pl.nombre,
                                            detalle: pl.activo
                                                ? undefined
                                                : 'Inactivo',
                                        }))}
                                        valor={form.data.plan_id}
                                        alCambiar={(v) =>
                                            form.setData(
                                                'plan_id',
                                                v === null ? null : Number(v),
                                            )
                                        }
                                    />
                                )}
                            </Campo>
                            <Campo
                                etiqueta="Fin de la prueba"
                                error={errores.prueba_hasta}
                                ayuda={
                                    institucion.estado === 'prueba'
                                        ? undefined
                                        : 'Solo aplica mientras está en prueba.'
                                }
                            >
                                {(p) => (
                                    <SelectorFecha
                                        id={p.id}
                                        valor={form.data.prueba_hasta}
                                        alCambiar={(v) =>
                                            form.setData('prueba_hasta', v)
                                        }
                                    />
                                )}
                            </Campo>
                            {(
                                ['alumnos', 'usuarios', 'planteles'] as const
                            ).map((r) => {
                                const campo = `limite_${r}` as const;
                                const delPlan = plan?.[campo];

                                return (
                                    <Campo
                                        key={r}
                                        etiqueta={`Límite de ${r}`}
                                        error={errores[campo]}
                                        ayuda={`Del plan: ${delPlan === null || delPlan === undefined ? 'sin límite' : formatoNumero(delPlan)}`}
                                    >
                                        {(p) => (
                                            <CampoCantidad
                                                id={p.id}
                                                aria-describedby={
                                                    p['aria-describedby']
                                                }
                                                minimo={1}
                                                valor={form.data[campo]}
                                                alCambiar={(v) =>
                                                    form.setData(campo, v)
                                                }
                                                marcador="Del plan"
                                            />
                                        )}
                                    </Campo>
                                );
                            })}
                        </div>
                    </SeccionCuenta>

                    <div className="flex items-center gap-3">
                        <Button
                            onClick={guardar}
                            disabled={form.processing || !form.isDirty}
                        >
                            {form.processing && (
                                <LoaderCircle
                                    className="animate-spin"
                                    aria-hidden="true"
                                />
                            )}
                            Guardar cambios
                        </Button>
                        {form.isDirty && (
                            <button
                                type="button"
                                onClick={() => form.reset()}
                                className="text-sm text-muted-foreground hover:text-foreground"
                            >
                                Descartar
                            </button>
                        )}
                    </div>
                </div>

                <aside className="space-y-6">
                    <section
                        className="space-y-4 rounded-xl border border-border bg-surface p-5 shadow-xs"
                        aria-label="Uso"
                    >
                        <BarraUso
                            etiqueta="Alumnos activos"
                            usados={uso.alumnos.usados}
                            limite={uso.alumnos.limite}
                        />
                        <BarraUso
                            etiqueta="Usuarios activos"
                            usados={uso.usuarios.usados}
                            limite={uso.usuarios.limite}
                        />
                        <BarraUso
                            etiqueta="Planteles"
                            usados={uso.planteles.usados}
                            limite={uso.planteles.limite}
                        />
                    </section>

                    <section
                        className="rounded-xl border border-border bg-surface shadow-xs"
                        aria-labelledby="usuarios-inst"
                    >
                        <h2
                            id="usuarios-inst"
                            className="border-b border-border px-5 py-3.5 font-display text-[15px] font-bold"
                        >
                            Usuarios{' '}
                            <span className="cifras text-sm font-normal text-muted-foreground">
                                {usuarios.length}
                            </span>
                        </h2>
                        <ul className="scroll-fino max-h-96 divide-y divide-border overflow-y-auto">
                            {usuarios.map((u) => (
                                <li
                                    key={u.id}
                                    className={cn(
                                        'px-5 py-2.5',
                                        !u.activo && 'opacity-60',
                                    )}
                                >
                                    <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                                        {u.nombre}
                                        {u.dos_pasos && (
                                            <ShieldCheck
                                                className="size-3.5 text-success"
                                                aria-label="Verificación en dos pasos activa"
                                            />
                                        )}
                                    </p>
                                    <p className="truncate text-xs text-muted-foreground">
                                        {u.email} ·{' '}
                                        {u.roles.join(', ') || 'Sin rol'}
                                        {!u.activo && ' · desactivado'}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        {u.ultimo_acceso_en
                                            ? `Entró ${formatoRelativo(u.ultimo_acceso_en)}`
                                            : 'Nunca ha entrado'}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    </section>

                    {historial.length > 0 && (
                        <section aria-labelledby="historial-inst">
                            <h2
                                id="historial-inst"
                                className="mb-3 font-display text-[15px] font-bold"
                            >
                                Historial en la plataforma
                            </h2>
                            <ol className="space-y-3 border-l border-border pl-4">
                                {historial.map((h) => (
                                    <li key={h.id} className="relative">
                                        <span
                                            className="absolute top-1.5 -left-[21px] size-2.5 rounded-full border-2 border-background bg-border-strong"
                                            aria-hidden="true"
                                        />
                                        <p className="text-sm">
                                            {h.descripcion}
                                        </p>
                                        {h.motivo && (
                                            <p className="text-xs text-muted-foreground">
                                                Motivo: {h.motivo}
                                            </p>
                                        )}
                                        <p className="text-xs text-muted-foreground">
                                            {h.usuario ?? 'Sistema'} ·{' '}
                                            {formatoFechaHora(h.fecha)}
                                        </p>
                                    </li>
                                ))}
                            </ol>
                        </section>
                    )}
                </aside>
            </div>

            <Confirmar
                abierto={accion !== null}
                alCambiar={(v) => !v && setAccion(null)}
                titulo={accion ? ACCIONES[accion].titulo : ''}
                descripcion={accion ? ACCIONES[accion].descripcion : undefined}
                accion={accion ? ACCIONES[accion].boton : ''}
                peligro={accion ? ACCIONES[accion].peligro : false}
                procesando={procesando}
                alConfirmar={cambiarEstado}
            >
                {accion && ACCIONES[accion].motivo && (
                    <Campo
                        etiqueta="Motivo"
                        requerido
                        error={errorMotivo}
                        ayuda="Queda en el historial y se muestra en el detalle."
                    >
                        {(p) => (
                            <textarea
                                {...p}
                                rows={3}
                                className={cn(claseControl, 'h-auto py-2')}
                                value={motivo}
                                onChange={(e) => setMotivo(e.target.value)}
                                maxLength={300}
                            />
                        )}
                    </Campo>
                )}
            </Confirmar>
            <CredencialesUnaVez />
        </>
    );
}
