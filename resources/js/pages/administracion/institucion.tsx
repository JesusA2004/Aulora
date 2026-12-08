import { router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    Check,
    CircleDashed,
    LoaderCircle,
    Lock,
    Trash2,
    Upload,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import InstitucionController from '@/actions/App/Http/Controllers/Administracion/InstitucionController';
import { BarraUso } from '@/components/administracion/barra-uso';
import { avisarError } from '@/components/administracion/errores';
import {
    contrasteConBlanco,
    VistaPreviaMenu,
    VistaPreviaPdf,
} from '@/components/administracion/vista-previa-identidad';
import { SeccionCuenta } from '@/components/cuenta/seccion';
import { Campo, claseControl } from '@/components/sistema/campo';
import { CampoTelefono } from '@/components/sistema/campo-numero';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado, tonoPorEstado } from '@/components/sistema/estado';
import { SubirArchivo } from '@/components/sistema/subir-archivo';
import { Button } from '@/components/ui/button';
import { formatoFecha } from '@/lib/formato';
import { cn } from '@/lib/utils';

type Uso = { usados: number; limite: number | null };
type Props = {
    datos: {
        nombre: string;
        nombre_corto: string;
        razon_social: string | null;
        rfc: string | null;
        correo_contacto: string | null;
        telefono: string | null;
        color_primario: string;
        color_acento: string;
        logo_url: string | null;
    };
    suscripcion: {
        estado: string;
        estado_etiqueta: string;
        prueba_hasta: string | null;
        plan: { nombre: string; descripcion: string | null } | null;
    };
    modulos: {
        clave: string;
        etiqueta: string;
        descripcion: string;
        disponible: boolean;
        activo: boolean;
    }[];
    uso: { alumnos: Uso; usuarios: Uso; planteles: Uso };
};

/** Paletas sugeridas: probadas con texto blanco en los PDF. */
const SUGERIDOS = {
    primario: [
        '#193F35',
        '#2D3A5C',
        '#5B2333',
        '#1F4E5F',
        '#3B3B58',
        '#4A3B2A',
    ],
    acento: ['#D7A76B', '#C98B5B', '#E3C567', '#9CC2B0', '#E2A3A3', '#B7C4E0'],
};

export default function Institucion({
    datos,
    suscripcion,
    modulos,
    uso,
}: Props) {
    const form = useForm({
        nombre: datos.nombre,
        nombre_corto: datos.nombre_corto,
        razon_social: datos.razon_social ?? '',
        rfc: datos.rfc ?? '',
        correo_contacto: datos.correo_contacto ?? '',
        telefono: datos.telefono ?? '',
        color_primario: datos.color_primario.toUpperCase(),
        color_acento: datos.color_acento.toUpperCase(),
    });
    const [archivo, setArchivo] = useState<File | null>(null);
    const [subiendo, setSubiendo] = useState(false);
    const vistaArchivo = useMemo(
        () => (archivo ? URL.createObjectURL(archivo) : null),
        [archivo],
    );
    const logo = vistaArchivo ?? datos.logo_url;
    const contraste = contrasteConBlanco(form.data.color_primario);

    useEffect(
        () => () => {
            if (vistaArchivo) {
                URL.revokeObjectURL(vistaArchivo);
            }
        },
        [vistaArchivo],
    );

    const guardar = (e: React.FormEvent) => {
        e.preventDefault();
        form.submit(InstitucionController.update(), { preserveScroll: true });
    };

    const subirLogo = () => {
        if (!archivo) {
            return;
        }

        router.post(
            InstitucionController.subirLogo.url(),
            { logo: archivo },
            {
                forceFormData: true,
                preserveScroll: true,
                onStart: () => setSubiendo(true),
                onFinish: () => setSubiendo(false),
                onSuccess: () => setArchivo(null),
                onError: avisarError,
            },
        );
    };

    return (
        <>
            <EncabezadoPagina
                titulo="Institución"
                descripcion="Datos fiscales, contacto e identidad visual. Aparecen en el menú, en los recibos y en todos los PDF."
                migas={[
                    { titulo: 'Administración' },
                    { titulo: 'Institución' },
                ]}
            />

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
                <div className="min-w-0 space-y-6">
                    <form onSubmit={guardar} noValidate className="space-y-6">
                        <SeccionCuenta titulo="Identidad y datos fiscales">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <Campo
                                    etiqueta="Nombre oficial"
                                    requerido
                                    error={form.errors.nombre}
                                    className="sm:col-span-2"
                                >
                                    {(p) => (
                                        <input
                                            {...p}
                                            className={claseControl}
                                            value={form.data.nombre}
                                            onChange={(e) =>
                                                form.setData(
                                                    'nombre',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                    )}
                                </Campo>
                                <Campo
                                    etiqueta="Nombre corto"
                                    requerido
                                    error={form.errors.nombre_corto}
                                    ayuda="Se muestra en el menú y en espacios reducidos."
                                >
                                    {(p) => (
                                        <input
                                            {...p}
                                            className={claseControl}
                                            maxLength={60}
                                            value={form.data.nombre_corto}
                                            onChange={(e) =>
                                                form.setData(
                                                    'nombre_corto',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                    )}
                                </Campo>
                                <Campo etiqueta="RFC" error={form.errors.rfc}>
                                    {(p) => (
                                        <input
                                            {...p}
                                            className={cn(
                                                claseControl,
                                                'uppercase',
                                            )}
                                            maxLength={13}
                                            value={form.data.rfc}
                                            onChange={(e) =>
                                                form.setData(
                                                    'rfc',
                                                    e.target.value.toUpperCase(),
                                                )
                                            }
                                            placeholder="EVA0908153K1"
                                        />
                                    )}
                                </Campo>
                                <Campo
                                    etiqueta="Razón social"
                                    error={form.errors.razon_social}
                                    className="sm:col-span-2"
                                >
                                    {(p) => (
                                        <input
                                            {...p}
                                            className={claseControl}
                                            value={form.data.razon_social}
                                            onChange={(e) =>
                                                form.setData(
                                                    'razon_social',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Educación Valle Alto, S.C."
                                        />
                                    )}
                                </Campo>
                                <Campo
                                    etiqueta="Correo de contacto"
                                    error={form.errors.correo_contacto}
                                >
                                    {(p) => (
                                        <input
                                            {...p}
                                            type="email"
                                            className={claseControl}
                                            value={form.data.correo_contacto}
                                            onChange={(e) =>
                                                form.setData(
                                                    'correo_contacto',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                    )}
                                </Campo>
                                <Campo
                                    etiqueta="Teléfono"
                                    error={form.errors.telefono}
                                >
                                    {(p) => (
                                        <CampoTelefono
                                            id={p.id}
                                            aria-describedby={
                                                p['aria-describedby']
                                            }
                                            invalido={p['aria-invalid']}
                                            valor={form.data.telefono}
                                            alCambiar={(v) =>
                                                form.setData('telefono', v)
                                            }
                                        />
                                    )}
                                </Campo>
                            </div>
                        </SeccionCuenta>

                        <SeccionCuenta
                            titulo="Colores"
                            descripcion="El primario va en el membrete y los encabezados de tabla de los PDF; el acento, en tu escudo cuando no hay logotipo."
                        >
                            <div className="grid gap-5 sm:grid-cols-2">
                                <SelectorColor
                                    etiqueta="Color primario"
                                    valor={form.data.color_primario}
                                    alCambiar={(v) =>
                                        form.setData('color_primario', v)
                                    }
                                    sugeridos={SUGERIDOS.primario}
                                    error={form.errors.color_primario}
                                />
                                <SelectorColor
                                    etiqueta="Color de acento"
                                    valor={form.data.color_acento}
                                    alCambiar={(v) =>
                                        form.setData('color_acento', v)
                                    }
                                    sugeridos={SUGERIDOS.acento}
                                    error={form.errors.color_acento}
                                />
                            </div>
                            {contraste < 4.5 && (
                                <p className="mt-4 flex items-start gap-2 rounded-lg bg-warning-soft px-3 py-2.5 text-sm text-warning">
                                    <AlertTriangle
                                        className="mt-0.5 size-4 shrink-0"
                                        aria-hidden="true"
                                    />
                                    El texto blanco sobre este primario será
                                    difícil de leer en los encabezados de los
                                    PDF. Elige un tono más oscuro.
                                </p>
                            )}
                        </SeccionCuenta>

                        <div className="flex items-center gap-3">
                            <Button
                                type="submit"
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
                    </form>

                    <SeccionCuenta
                        titulo="Logotipo"
                        descripcion="PNG con fondo transparente, de preferencia cuadrado y de al menos 256 px."
                    >
                        <SubirArchivo
                            archivo={archivo}
                            alCambiar={setArchivo}
                            aceptar=".png,.jpg,.jpeg,.webp"
                            maximoMb={2}
                            descripcion="PNG, JPG o WEBP"
                            vistaPrevia={datos.logo_url}
                        />
                        <div className="mt-3 flex flex-wrap gap-2">
                            {archivo && (
                                <Button onClick={subirLogo} disabled={subiendo}>
                                    {subiendo ? (
                                        <LoaderCircle
                                            className="animate-spin"
                                            aria-hidden="true"
                                        />
                                    ) : (
                                        <Upload aria-hidden="true" />
                                    )}
                                    Usar este logotipo
                                </Button>
                            )}
                            {datos.logo_url && !archivo && (
                                <Button
                                    variant="ghost"
                                    className="text-danger hover:bg-danger-soft hover:text-danger"
                                    onClick={() =>
                                        router.delete(
                                            InstitucionController.eliminarLogo.url(),
                                            { preserveScroll: true },
                                        )
                                    }
                                >
                                    <Trash2 aria-hidden="true" /> Quitar
                                    logotipo
                                </Button>
                            )}
                        </div>
                    </SeccionCuenta>
                </div>

                <aside
                    className="space-y-4 xl:sticky xl:top-6 xl:self-start"
                    aria-label="Vista previa"
                >
                    <div>
                        <p className="mb-2 text-[13px] font-medium">
                            Así se verá en el menú
                        </p>
                        <VistaPreviaMenu
                            nombreCorto={form.data.nombre_corto}
                            logo={logo}
                            acento={form.data.color_acento}
                        />
                    </div>
                    <div>
                        <p className="mb-2 text-[13px] font-medium">
                            Y en los documentos PDF
                        </p>
                        <div className="rounded-xl bg-muted p-4">
                            <VistaPreviaPdf
                                nombre={form.data.nombre}
                                nombreCorto={form.data.nombre_corto}
                                razonSocial={form.data.razon_social}
                                rfc={form.data.rfc}
                                logo={logo}
                                primario={form.data.color_primario}
                                acento={form.data.color_acento}
                            />
                        </div>
                    </div>
                    {(form.isDirty || archivo) && (
                        <p className="text-xs text-muted-foreground">
                            La vista previa muestra cambios sin guardar.
                        </p>
                    )}
                </aside>
            </div>

            <section className="mt-10" aria-labelledby="plan-titulo">
                <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <h2
                            id="plan-titulo"
                            className="font-display text-lg font-bold"
                        >
                            Plan {suscripcion.plan?.nombre ?? 'sin asignar'}
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            {suscripcion.plan?.descripcion ??
                                'Pide a Aulora que te asigne un plan.'}{' '}
                            Para cambiar de plan o ampliar límites, escribe a
                            Aulora.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Estado
                            tono={tonoPorEstado[suscripcion.estado] ?? 'neutro'}
                        >
                            {suscripcion.estado_etiqueta}
                        </Estado>
                        {suscripcion.estado === 'prueba' &&
                            suscripcion.prueba_hasta && (
                                <span className="text-[13px] text-muted-foreground">
                                    hasta el{' '}
                                    {formatoFecha(
                                        suscripcion.prueba_hasta,
                                        'larga',
                                    )}
                                </span>
                            )}
                    </div>
                </div>

                <div className="grid gap-x-10 gap-y-5 rounded-xl border border-border bg-surface px-5 py-5 shadow-xs sm:grid-cols-3">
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
                </div>

                <h3 className="mt-6 mb-3 font-display text-[15px] font-bold">
                    Módulos
                </h3>
                <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {modulos.map((m) => {
                        const estado = !m.disponible
                            ? 'preparacion'
                            : m.activo
                              ? 'activo'
                              : 'no';

                        return (
                            <li
                                key={m.clave}
                                className={cn(
                                    'flex items-start gap-3 rounded-lg border px-3.5 py-3',
                                    estado === 'activo'
                                        ? 'border-border bg-surface'
                                        : 'border-dashed border-border bg-transparent',
                                )}
                            >
                                <span
                                    className={cn(
                                        'mt-0.5 grid size-5 shrink-0 place-items-center rounded-full',
                                        estado === 'activo'
                                            ? 'bg-success-soft text-success'
                                            : 'bg-muted text-muted-foreground',
                                    )}
                                >
                                    {estado === 'activo' ? (
                                        <Check
                                            className="size-3"
                                            strokeWidth={3}
                                            aria-hidden="true"
                                        />
                                    ) : estado === 'no' ? (
                                        <Lock
                                            className="size-3"
                                            aria-hidden="true"
                                        />
                                    ) : (
                                        <CircleDashed
                                            className="size-3"
                                            aria-hidden="true"
                                        />
                                    )}
                                </span>
                                <span className="min-w-0">
                                    <span
                                        className={cn(
                                            'block text-sm font-semibold',
                                            estado !== 'activo' &&
                                                'text-muted-foreground',
                                        )}
                                    >
                                        {m.etiqueta}
                                    </span>
                                    <span className="block text-xs text-muted-foreground">
                                        {estado === 'activo'
                                            ? 'Incluido en tu plan'
                                            : estado === 'no'
                                              ? 'No incluido en tu plan'
                                              : 'En preparación'}
                                    </span>
                                </span>
                            </li>
                        );
                    })}
                </ul>
            </section>
        </>
    );
}

function SelectorColor({
    etiqueta,
    valor,
    alCambiar,
    sugeridos,
    error,
}: {
    etiqueta: string;
    valor: string;
    alCambiar: (v: string) => void;
    sugeridos: string[];
    error?: string;
}) {
    const [texto, setTexto] = useState(valor);

    useEffect(() => setTexto(valor), [valor]);

    return (
        <Campo etiqueta={etiqueta} error={error}>
            {(p) => (
                <div className="space-y-2.5">
                    <div className="flex items-center gap-2">
                        <label
                            className="relative size-9 shrink-0 cursor-pointer overflow-hidden rounded-md border border-input shadow-xs"
                            style={{ backgroundColor: valor }}
                        >
                            <span className="sr-only">
                                Elegir {etiqueta.toLowerCase()} en la paleta
                            </span>
                            <input
                                type="color"
                                value={
                                    /^#[0-9A-F]{6}$/i.test(valor)
                                        ? valor
                                        : '#000000'
                                }
                                onChange={(e) =>
                                    alCambiar(e.target.value.toUpperCase())
                                }
                                className="absolute inset-0 cursor-pointer opacity-0"
                            />
                        </label>
                        <input
                            {...p}
                            className={cn(
                                claseControl,
                                'w-32 font-mono uppercase',
                            )}
                            value={texto}
                            maxLength={7}
                            onChange={(e) => {
                                const v = e.target.value.toUpperCase();
                                setTexto(v);

                                if (/^#[0-9A-F]{6}$/.test(v)) {
                                    alCambiar(v);
                                }
                            }}
                            onBlur={() => setTexto(valor)}
                        />
                    </div>
                    <div
                        className="flex flex-wrap gap-1.5"
                        role="group"
                        aria-label={`Sugerencias de ${etiqueta.toLowerCase()}`}
                    >
                        {sugeridos.map((c) => (
                            <button
                                key={c}
                                type="button"
                                onClick={() => alCambiar(c)}
                                aria-label={c}
                                aria-pressed={valor === c}
                                className={cn(
                                    'size-7 rounded-full ring-offset-2 ring-offset-surface transition-shadow',
                                    valor === c
                                        ? 'ring-2 ring-ring'
                                        : 'hover:ring-2 hover:ring-border-strong',
                                )}
                                style={{ backgroundColor: c }}
                            />
                        ))}
                    </div>
                </div>
            )}
        </Campo>
    );
}
