import { useForm, usePage } from '@inertiajs/react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, LoaderCircle, Plus } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import type {
    CampoEsquema,
    EnlaceBloque,
    PropsBloque,
} from '@/components/comercial/bloques/tipos';
import {
    Accion,
    claseFoco,
    moverFoco,
    ListaPuntos,
    Parrafos,
    Seccion,
    TituloSeccion,
    campoFondo,
    esOscuro,
    textos,
} from '@/components/comercial/primitivas';
import type { Fondo } from '@/components/comercial/primitivas';
import { Campo, claseControl } from '@/components/sistema/campo';
import { formatoMoneda, formatoNumero } from '@/lib/formato';
import { cn } from '@/lib/utils';
import { store as solicitarDemo } from '@/routes/solicitud-demo';
import type { ModuloCatalogo } from '@/types/auth';

const campoId: CampoEsquema = {
    tipo: 'texto',
    clave: 'ancla',
    etiqueta: 'Ancla (id para enlazar con #)',
    maximo: 40,
};
const EVENTO_PLAN = 'aulora:interes-plan';

/* ----------------------------------------------------------------- Planes */

export type PlanPublico = {
    clave: string;
    nombre: string;
    descripcion: string | null;
    precio_mensual: number | null;
    limite_alumnos: number | null;
    limite_usuarios: number | null;
    limite_planteles: number | null;
    modulos: string[] | null;
};

export type ContenidoPlanes = {
    ancla: string;
    titulo: string;
    texto: string;
    nota: string;
    textoBoton: string;
    fondo: Fondo;
};

export const planesPorDefecto: ContenidoPlanes = {
    ancla: 'planes',
    titulo: 'Planes según el tamaño de tu colegio',
    texto: 'Todos los planes incluyen actualizaciones, respaldo de la información y acceso desde computadora y celular.',
    nota: 'Si tu institución tiene necesidades particulares, te preparamos una propuesta.',
    textoBoton: 'Me interesa este plan',
    fondo: 'blanco',
};

export const planesEsquema: CampoEsquema[] = [
    { tipo: 'texto', clave: 'titulo', etiqueta: 'Título', maximo: 100 },
    { tipo: 'textoLargo', clave: 'texto', etiqueta: 'Texto', maximo: 300 },
    { tipo: 'texto', clave: 'nota', etiqueta: 'Nota al pie', maximo: 200 },
    {
        tipo: 'texto',
        clave: 'textoBoton',
        etiqueta: 'Texto del botón de cada plan',
        maximo: 40,
    },
    campoFondo,
    campoId,
];

function limite(
    valor: number | null,
    singular: string,
    plural: string,
): string {
    if (valor === null) {
        return `${plural[0].toUpperCase()}${plural.slice(1)} sin límite`;
    }

    return `Hasta ${formatoNumero(valor)} ${valor === 1 ? singular : plural}`;
}

export function BloquePlanes({
    contenido,
    animacion,
    enEditor,
}: PropsBloque<ContenidoPlanes>) {
    const props = usePage().props as {
        planes?: PlanPublico[];
        modulos?: ModuloCatalogo[];
        catalogoModulos?: ModuloCatalogo[];
    };
    const planes = props.planes ?? [];
    const catalogo = props.modulos ?? props.catalogoModulos ?? [];
    const etiquetaModulo = (clave: string) =>
        catalogo.find((m) => m.clave === clave)?.etiqueta ?? clave;
    const oscuro = esOscuro(contenido.fondo);
    const tenue = oscuro ? 'text-[#c9ccd1]/80' : 'text-tinta/65';

    const interes = (plan: PlanPublico) => {
        window.dispatchEvent(
            new CustomEvent(EVENTO_PLAN, { detail: plan.nombre }),
        );
    };

    return (
        <Seccion
            id={contenido.ancla}
            fondo={contenido.fondo}
            animacion={animacion}
            enEditor={enEditor}
            className="py-20 sm:py-28"
        >
            <div className="max-w-2xl">
                <TituloSeccion>{contenido.titulo}</TituloSeccion>
                <Parrafos
                    texto={contenido.texto}
                    className={cn('mt-4 text-[17px]', tenue)}
                />
            </div>

            {planes.length === 0 ? (
                <div className="mt-10 max-w-xl rounded-[20px] bg-laton-200/60 p-5">
                    <p className="font-display text-xl font-bold">
                        El precio depende de tu número de alumnos y planteles.
                    </p>
                    <p className={cn('mt-2', tenue)}>
                        Cuéntanos de tu colegio y te enviamos una propuesta.
                    </p>
                    <Accion
                        enlace={{ texto: 'Solicitar propuesta', href: '#demo' }}
                        enEditor={enEditor}
                        variante={oscuro ? 'laton' : 'primaria'}
                        className="mt-5"
                    />
                </div>
            ) : (
                <ul
                    className={cn(
                        'mt-12 grid gap-4',
                        planes.length === 2 && 'md:grid-cols-2',
                        planes.length >= 3 && 'md:grid-cols-2 lg:grid-cols-3',
                        planes.length >= 4 && 'xl:grid-cols-4',
                    )}
                >
                    {planes.map((plan) => (
                        <li
                            key={plan.clave}
                            data-animar
                            onPointerMove={moverFoco}
                            className={cn(
                                claseFoco,
                                'flex flex-col rounded-[24px] p-6 transition-[translate,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 motion-reduce:hover:translate-y-0 sm:p-8',
                                oscuro
                                    ? 'bg-white/6 ring-1 ring-white/10'
                                    : 'bg-white shadow-[0_0_0_1px_rgb(30_32_35/0.08),0_12px_32px_-24px_rgb(30_32_35/0.4)] hover:shadow-[0_0_0_1px_rgb(30_32_35/0.14),0_28px_48px_-28px_rgb(30_32_35/0.45)]',
                            )}
                        >
                            <h3 className="font-display text-[1.4rem] font-bold tracking-[-0.02em]">
                                {plan.nombre}
                            </h3>
                            {plan.descripcion && (
                                <p
                                    className={cn(
                                        'mt-2 text-[15px] leading-relaxed',
                                        tenue,
                                    )}
                                >
                                    {plan.descripcion}
                                </p>
                            )}
                            <p className="mt-6">
                                {plan.precio_mensual !== null ? (
                                    <>
                                        <span className="font-display text-[2.4rem] leading-none font-extrabold tracking-[-0.04em] tabular-nums">
                                            {formatoMoneda(
                                                plan.precio_mensual,
                                            ).replace(/\.00$/, '')}
                                        </span>
                                        <span
                                            className={cn(
                                                'ml-1.5 text-sm',
                                                tenue,
                                            )}
                                        >
                                            al mes
                                        </span>
                                    </>
                                ) : (
                                    <span
                                        className={cn(
                                            'inline-flex rounded-full px-3 py-1 text-sm font-semibold',
                                            oscuro
                                                ? 'bg-white/10'
                                                : 'bg-salvia-100 text-tinta/80',
                                        )}
                                    >
                                        Precio a cotizar
                                    </span>
                                )}
                            </p>
                            <ul
                                className={cn(
                                    'mt-6 space-y-1.5 border-t pt-6 text-[15px]',
                                    oscuro
                                        ? 'border-white/10'
                                        : 'border-tinta/8',
                                    tenue,
                                )}
                            >
                                <li>
                                    {limite(
                                        plan.limite_alumnos,
                                        'alumno',
                                        'alumnos',
                                    )}
                                </li>
                                <li>
                                    {limite(
                                        plan.limite_usuarios,
                                        'usuario',
                                        'usuarios',
                                    )}
                                </li>
                                <li>
                                    {limite(
                                        plan.limite_planteles,
                                        'plantel',
                                        'planteles',
                                    )}
                                </li>
                            </ul>
                            {plan.modulos && plan.modulos.length > 0 && (
                                <>
                                    <p className="mt-6 text-sm font-semibold">
                                        Módulos incluidos
                                    </p>
                                    <ul className="mt-2 space-y-1.5 text-[15px]">
                                        {plan.modulos.map((m) => (
                                            <li key={m} className="flex gap-2">
                                                <Check
                                                    aria-hidden="true"
                                                    className={cn(
                                                        'mt-1 size-4 shrink-0',
                                                        oscuro
                                                            ? 'text-laton-300'
                                                            : 'text-tinta/45',
                                                    )}
                                                />
                                                {etiquetaModulo(m)}
                                            </li>
                                        ))}
                                    </ul>
                                </>
                            )}
                            <div className="mt-auto pt-8">
                                <Accion
                                    enlace={{
                                        texto:
                                            contenido.textoBoton ||
                                            'Solicitar demostración',
                                        href: '#demo',
                                    }}
                                    variante={oscuro ? 'clara' : 'secundaria'}
                                    enEditor={enEditor}
                                    className="w-full"
                                    onClick={() => interes(plan)}
                                />
                            </div>
                        </li>
                    ))}
                </ul>
            )}
            {contenido.nota && (
                <p className={cn('mt-12 text-sm', tenue)}>{contenido.nota}</p>
            )}
        </Seccion>
    );
}

/* ------------------------------------------------------ Solicitud de demo */

export type ContenidoSolicitudDemo = {
    ancla: string;
    titulo: string;
    texto: string;
    puntos: { texto: string }[];
    textoBoton: string;
    avisoPrivacidad: string;
    fondo: Fondo;
};

export const solicitudDemoPorDefecto: ContenidoSolicitudDemo = {
    ancla: 'demo',
    titulo: 'Solicita una demostración',
    texto: 'Te mostramos Aulora en una videollamada, con ejemplos parecidos a tu colegio, y resolvemos tus dudas sobre precio e implementación.',
    puntos: [
        { texto: 'Te contactamos en un día hábil para agendar' },
        { texto: 'Dura alrededor de 40 minutos' },
        { texto: 'Sin compromiso de contratación' },
    ],
    textoBoton: 'Solicitar demostración',
    avisoPrivacidad: 'Usamos estos datos solo para contactarte sobre Aulora.',
    fondo: 'bosque',
};

export const solicitudDemoEsquema: CampoEsquema[] = [
    { tipo: 'texto', clave: 'titulo', etiqueta: 'Título', maximo: 100 },
    { tipo: 'textoLargo', clave: 'texto', etiqueta: 'Texto', maximo: 400 },
    {
        tipo: 'lista',
        clave: 'puntos',
        etiqueta: 'Qué incluye',
        elemento: [
            { tipo: 'texto', clave: 'texto', etiqueta: 'Punto', maximo: 120 },
        ],
        maximo: 5,
    },
    {
        tipo: 'texto',
        clave: 'textoBoton',
        etiqueta: 'Texto del botón',
        maximo: 40,
    },
    {
        tipo: 'texto',
        clave: 'avisoPrivacidad',
        etiqueta: 'Aviso bajo el botón',
        maximo: 200,
    },
    campoFondo,
    campoId,
];

const opcionesAlumnos = [
    { valor: 'menos_200', etiqueta: 'Menos de 200' },
    { valor: '200_500', etiqueta: 'De 200 a 500' },
    { valor: '500_1000', etiqueta: 'De 500 a 1,000' },
    { valor: 'mas_1000', etiqueta: 'Más de 1,000' },
];

/** Paleta clara fija para los controles: el formulario vive sobre papel aunque el sistema esté en modo oscuro. */
const controlClaro = cn(claseControl, 'h-11 text-[15px] sm:h-10 sm:text-sm');

export function BloqueSolicitudDemo({
    contenido,
    animacion,
    enEditor,
}: PropsBloque<ContenidoSolicitudDemo>) {
    const oscuro = esOscuro(contenido.fondo);
    const [enviado, setEnviado] = useState(false);
    const idTrampa = useId();
    const form = useForm({
        nombre: '',
        correo: '',
        telefono: '',
        institucion: '',
        cargo: '',
        numero_alumnos: '',
        mensaje: '',
        sitio_web: '',
    });

    useEffect(() => {
        const alInteres = (e: Event) => {
            const plan = (e as CustomEvent<string>).detail;
            form.setData('mensaje', `Me interesa el plan ${plan}.`);
            setEnviado(false);
        };
        window.addEventListener(EVENTO_PLAN, alInteres);

        return () => window.removeEventListener(EVENTO_PLAN, alInteres);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const enviar = (e: FormEvent) => {
        e.preventDefault();

        if (enEditor) {
            return;
        }

        form.post(solicitarDemo.url(), {
            preserveScroll: true,
            onSuccess: () => {
                form.reset();
                setEnviado(true);
            },
        });
    };

    return (
        <Seccion
            id={contenido.ancla}
            fondo={contenido.fondo}
            animacion={animacion}
            enEditor={enEditor}
            className="py-20 sm:py-28"
        >
            <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
                <div>
                    <TituloSeccion>{contenido.titulo}</TituloSeccion>
                    <Parrafos
                        texto={contenido.texto}
                        className={cn(
                            'mt-5 max-w-[52ch] text-[17px] leading-relaxed',
                            oscuro ? 'text-[#c9ccd1]' : 'text-tinta/70',
                        )}
                    />
                    <ListaPuntos
                        puntos={textos(contenido.puntos)}
                        oscuro={oscuro}
                        className="mt-8 text-[16px]"
                    />
                </div>

                <div className="rounded-[28px] bg-white p-5 text-tinta shadow-[0_30px_60px_-30px_rgb(0_0_0/0.5)] sm:p-8">
                    <AnimatePresence mode="wait" initial={false}>
                        {enviado ? (
                            <motion.div
                                key="enviado"
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                                className="flex min-h-[420px] flex-col items-start justify-center"
                                role="status"
                            >
                                <span className="grid size-12 place-items-center rounded-full bg-bosque-800 text-papel">
                                    <Check
                                        aria-hidden="true"
                                        className="size-6"
                                    />
                                </span>
                                <p className="mt-5 font-display text-2xl font-extrabold tracking-tight">
                                    Recibimos tu solicitud.
                                </p>
                                <p className="mt-2 max-w-[44ch] text-tinta/70">
                                    Te escribiremos en un día hábil para agendar
                                    la demostración. Revisa también tu carpeta
                                    de correo no deseado.
                                </p>
                                <button
                                    type="button"
                                    onClick={() => setEnviado(false)}
                                    className="mt-6 text-sm font-semibold text-bosque-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-laton-400"
                                >
                                    Enviar otra solicitud
                                </button>
                            </motion.div>
                        ) : (
                            <motion.form
                                key="formulario"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                onSubmit={enviar}
                                noValidate
                                className="grid gap-4 sm:grid-cols-2"
                            >
                                <Campo
                                    etiqueta="Nombre"
                                    requerido
                                    error={form.errors.nombre}
                                >
                                    {(p) => (
                                        <input
                                            {...p}
                                            value={form.data.nombre}
                                            onChange={(e) =>
                                                form.setData(
                                                    'nombre',
                                                    e.target.value,
                                                )
                                            }
                                            autoComplete="name"
                                            required
                                            className={controlClaro}
                                        />
                                    )}
                                </Campo>
                                <Campo
                                    etiqueta="Correo"
                                    requerido
                                    error={form.errors.correo}
                                >
                                    {(p) => (
                                        <input
                                            {...p}
                                            type="email"
                                            inputMode="email"
                                            value={form.data.correo}
                                            onChange={(e) =>
                                                form.setData(
                                                    'correo',
                                                    e.target.value,
                                                )
                                            }
                                            autoComplete="email"
                                            required
                                            className={controlClaro}
                                        />
                                    )}
                                </Campo>
                                <Campo
                                    etiqueta="Institución"
                                    requerido
                                    error={form.errors.institucion}
                                    className="sm:col-span-2"
                                >
                                    {(p) => (
                                        <input
                                            {...p}
                                            value={form.data.institucion}
                                            onChange={(e) =>
                                                form.setData(
                                                    'institucion',
                                                    e.target.value,
                                                )
                                            }
                                            autoComplete="organization"
                                            required
                                            className={controlClaro}
                                        />
                                    )}
                                </Campo>
                                <Campo
                                    etiqueta="Teléfono"
                                    error={form.errors.telefono}
                                >
                                    {(p) => (
                                        <input
                                            {...p}
                                            type="tel"
                                            inputMode="tel"
                                            value={form.data.telefono}
                                            onChange={(e) =>
                                                form.setData(
                                                    'telefono',
                                                    e.target.value,
                                                )
                                            }
                                            autoComplete="tel"
                                            className={controlClaro}
                                        />
                                    )}
                                </Campo>
                                <Campo
                                    etiqueta="Cargo"
                                    error={form.errors.cargo}
                                >
                                    {(p) => (
                                        <input
                                            {...p}
                                            value={form.data.cargo}
                                            onChange={(e) =>
                                                form.setData(
                                                    'cargo',
                                                    e.target.value,
                                                )
                                            }
                                            autoComplete="organization-title"
                                            placeholder="Dirección, administración…"
                                            className={controlClaro}
                                        />
                                    )}
                                </Campo>
                                <Campo
                                    etiqueta="Número de alumnos"
                                    error={form.errors.numero_alumnos}
                                    className="sm:col-span-2"
                                >
                                    {(p) => (
                                        <select
                                            {...p}
                                            value={form.data.numero_alumnos}
                                            onChange={(e) =>
                                                form.setData(
                                                    'numero_alumnos',
                                                    e.target.value,
                                                )
                                            }
                                            className={controlClaro}
                                        >
                                            <option value="">
                                                Selecciona un rango
                                            </option>
                                            {opcionesAlumnos.map((o) => (
                                                <option
                                                    key={o.valor}
                                                    value={o.valor}
                                                >
                                                    {o.etiqueta}
                                                </option>
                                            ))}
                                        </select>
                                    )}
                                </Campo>
                                <Campo
                                    etiqueta="¿Qué te gustaría resolver?"
                                    error={form.errors.mensaje}
                                    className="sm:col-span-2"
                                >
                                    {(p) => (
                                        <textarea
                                            {...p}
                                            rows={3}
                                            value={form.data.mensaje}
                                            onChange={(e) =>
                                                form.setData(
                                                    'mensaje',
                                                    e.target.value,
                                                )
                                            }
                                            className={cn(
                                                claseControl,
                                                'h-auto py-2 text-[15px] sm:text-sm',
                                            )}
                                        />
                                    )}
                                </Campo>
                                {/* Campo trampa para bots: invisible para personas y lectores de pantalla. */}
                                <div
                                    aria-hidden="true"
                                    className="absolute -left-[9999px] h-px w-px overflow-hidden"
                                >
                                    <label htmlFor={idTrampa}>Sitio web</label>
                                    <input
                                        id={idTrampa}
                                        tabIndex={-1}
                                        autoComplete="off"
                                        value={form.data.sitio_web}
                                        onChange={(e) =>
                                            form.setData(
                                                'sitio_web',
                                                e.target.value,
                                            )
                                        }
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <button
                                        type="submit"
                                        disabled={form.processing}
                                        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-tinta px-6 text-[15px] font-semibold text-papel transition-colors hover:bg-bosque-700 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-laton-400 disabled:opacity-70"
                                    >
                                        {form.processing && (
                                            <LoaderCircle
                                                aria-hidden="true"
                                                className="size-4 animate-spin"
                                            />
                                        )}
                                        {form.processing
                                            ? 'Enviando…'
                                            : contenido.textoBoton ||
                                              'Solicitar demostración'}
                                    </button>
                                    {form.hasErrors && (
                                        <p
                                            className="mt-3 text-sm font-medium text-ladrillo-500"
                                            role="alert"
                                        >
                                            Revisa los campos marcados.
                                        </p>
                                    )}
                                    {contenido.avisoPrivacidad && (
                                        <p className="mt-3 text-xs text-tinta/55">
                                            {contenido.avisoPrivacidad}
                                        </p>
                                    )}
                                </div>
                            </motion.form>
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </Seccion>
    );
}

/* ----------------------------------------------------- Preguntas frecuentes */

export type ContenidoPreguntas = {
    ancla: string;
    titulo: string;
    texto: string;
    preguntas: { pregunta: string; respuesta: string }[];
    fondo: Fondo;
};

export const preguntasPorDefecto: ContenidoPreguntas = {
    ancla: 'preguntas',
    titulo: 'Preguntas frecuentes',
    texto: '',
    preguntas: [
        {
            pregunta:
                '¿Necesito instalar algo en las computadoras del colegio?',
            respuesta:
                'No. Aulora funciona en el navegador de cualquier computadora, tableta o celular. Si lo prefieres, puedes instalarlo como app desde el navegador para abrirlo con un ícono, como cualquier otra aplicación.',
        },
        {
            pregunta:
                '¿Puedo administrar varios planteles con una sola cuenta?',
            respuesta:
                'Sí. Una institución puede tener varios planteles, cada uno con sus niveles, grupos y caja. Dirección ve todo junto o plantel por plantel, y cada persona trabaja en los planteles que le asignes.',
        },
        {
            pregunta:
                '¿La información de mi colegio está separada de la de otras escuelas?',
            respuesta:
                'Sí. Cada institución tiene su propio espacio: ningún usuario de otro colegio puede consultar tus alumnos, pagos ni archivos. Los documentos se guardan en almacenamiento privado y solo se abren con permiso.',
        },
        {
            pregunta: '¿Cómo firman los tutores los consentimientos?',
            respuesta:
                'Desde Aulora generas el consentimiento y el tutor recibe un enlace. Lo abre en su celular, lee el documento y firma con el dedo. Queda registrado quién firmó, cuándo y desde qué dispositivo.',
        },
        {
            pregunta: '¿Puedo usar el logo y los colores de mi colegio?',
            respuesta:
                'Sí. El sistema, los recibos y los reportes en PDF muestran el nombre, el logo y los colores de tu institución.',
        },
        {
            pregunta: '¿Qué módulos están disponibles hoy?',
            respuesta:
                'Control escolar, estructura académica, finanzas y cobranza, reportes y personal. Los demás módulos del catálogo aparecen como «En preparación» y se activan en tu cuenta cuando estén listos.',
        },
        {
            pregunta: '¿Cuánto cuesta?',
            respuesta:
                'Depende del plan, del número de alumnos y de los planteles. En la sección de planes verás los precios publicados; los que dicen «Precio a cotizar» te los enviamos después de conocer tu colegio.',
        },
    ],
    fondo: 'papel',
};

export const preguntasEsquema: CampoEsquema[] = [
    { tipo: 'texto', clave: 'titulo', etiqueta: 'Título', maximo: 100 },
    { tipo: 'textoLargo', clave: 'texto', etiqueta: 'Texto', maximo: 300 },
    {
        tipo: 'lista',
        clave: 'preguntas',
        etiqueta: 'Preguntas',
        maximo: 15,
        elemento: [
            {
                tipo: 'texto',
                clave: 'pregunta',
                etiqueta: 'Pregunta',
                maximo: 140,
            },
            {
                tipo: 'textoLargo',
                clave: 'respuesta',
                etiqueta: 'Respuesta',
                maximo: 800,
            },
        ],
    },
    campoFondo,
    campoId,
];

export function BloquePreguntas({
    contenido,
    animacion,
    enEditor,
}: PropsBloque<ContenidoPreguntas>) {
    const preguntas = contenido.preguntas ?? [];
    const [abierta, setAbierta] = useState<number | null>(0);
    const base = useId();
    const oscuro = esOscuro(contenido.fondo);

    const datosEstructurados = {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: preguntas.map((p) => ({
            '@type': 'Question',
            name: p.pregunta,
            acceptedAnswer: { '@type': 'Answer', text: p.respuesta },
        })),
    };

    return (
        <Seccion
            id={contenido.ancla}
            fondo={contenido.fondo}
            animacion={animacion}
            enEditor={enEditor}
            className="py-20 sm:py-28"
        >
            <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
                <div>
                    <TituloSeccion className="lg:sticky lg:top-28">
                        {contenido.titulo}
                    </TituloSeccion>
                    <Parrafos
                        texto={contenido.texto}
                        className={cn(
                            'mt-4 text-[17px]',
                            oscuro ? 'text-[#c9ccd1]' : 'text-tinta/70',
                        )}
                    />
                </div>
                <div className="border-t border-current/12">
                    {preguntas.map((p, i) => {
                        const abiertaAhora = abierta === i;

                        return (
                            <div
                                key={`${p.pregunta}${i}`}
                                className="border-b border-current/12"
                            >
                                <h3>
                                    <button
                                        type="button"
                                        id={`${base}-p-${i}`}
                                        aria-expanded={abiertaAhora}
                                        aria-controls={`${base}-r-${i}`}
                                        onClick={() =>
                                            setAbierta(abiertaAhora ? null : i)
                                        }
                                        className="group/pregunta flex w-full items-start gap-4 py-5 text-left font-display text-[1.1rem] font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-laton-400 sm:text-[1.2rem]"
                                    >
                                        <span className="flex-1 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/pregunta:translate-x-1.5 motion-reduce:group-hover/pregunta:translate-x-0">
                                            {p.pregunta}
                                        </span>
                                        <motion.span
                                            animate={{
                                                rotate: abiertaAhora ? 45 : 0,
                                            }}
                                            transition={{ duration: 0.2 }}
                                            className={cn(
                                                'mt-0 grid size-7 shrink-0 place-items-center rounded-full transition-colors duration-200',
                                                abiertaAhora
                                                    ? 'bg-laton-400'
                                                    : oscuro
                                                      ? 'group-hover/pregunta:bg-white/10'
                                                      : 'group-hover/pregunta:bg-tinta/[0.06]',
                                            )}
                                        >
                                            <Plus
                                                aria-hidden="true"
                                                className={cn(
                                                    'size-4',
                                                    abiertaAhora
                                                        ? 'text-tinta'
                                                        : oscuro
                                                          ? 'text-laton-300'
                                                          : 'text-tinta/60',
                                                )}
                                            />
                                        </motion.span>
                                    </button>
                                </h3>
                                <AnimatePresence initial={false}>
                                    {abiertaAhora && (
                                        <motion.div
                                            id={`${base}-r-${i}`}
                                            role="region"
                                            aria-labelledby={`${base}-p-${i}`}
                                            initial={{ height: 0, opacity: 0 }}
                                            animate={{
                                                height: 'auto',
                                                opacity: 1,
                                            }}
                                            exit={{ height: 0, opacity: 0 }}
                                            transition={{
                                                duration: 0.24,
                                                ease: [0.22, 1, 0.36, 1],
                                            }}
                                            className="overflow-hidden"
                                        >
                                            <Parrafos
                                                texto={p.respuesta}
                                                className={cn(
                                                    'max-w-[62ch] pr-9 pb-6 text-[16px] leading-relaxed',
                                                    oscuro
                                                        ? 'text-[#c9ccd1]'
                                                        : 'text-tinta/70',
                                                )}
                                            />
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        );
                    })}
                </div>
            </div>
            {!enEditor && preguntas.length > 0 && (
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{
                        __html: JSON.stringify(datosEstructurados).replace(
                            /</g,
                            '\\u003c',
                        ),
                    }}
                />
            )}
        </Seccion>
    );
}

/* ---------------------------------------------------------------- Contacto */

export type ContenidoContacto = {
    ancla: string;
    titulo: string;
    texto: string;
    canales: { etiqueta: string; descripcion: string; enlace: EnlaceBloque }[];
    fondo: Fondo;
};

export const contactoPorDefecto: ContenidoContacto = {
    ancla: 'contacto',
    titulo: 'Contacto',
    texto: '',
    canales: [
        {
            etiqueta: 'Quiero conocer Aulora',
            descripcion:
                'Llena el formulario de demostración y te escribimos en un día hábil.',
            enlace: { texto: 'Ir al formulario', href: '#demo' },
        },
        {
            etiqueta: 'Ya uso Aulora',
            descripcion:
                'Entra con el correo que te dio tu institución. Si olvidaste tu contraseña, puedes recuperarla.',
            enlace: { texto: 'Iniciar sesión', href: '/login' },
        },
        {
            etiqueta: 'Escríbenos',
            descripcion: 'Para dudas comerciales o de facturación.',
            enlace: {
                texto: 'contacto@aulora.mx',
                href: 'mailto:contacto@aulora.mx',
            },
        },
    ],
    fondo: 'salvia',
};

export const contactoEsquema: CampoEsquema[] = [
    { tipo: 'texto', clave: 'titulo', etiqueta: 'Título', maximo: 100 },
    { tipo: 'textoLargo', clave: 'texto', etiqueta: 'Texto', maximo: 300 },
    {
        tipo: 'lista',
        clave: 'canales',
        etiqueta: 'Canales',
        maximo: 4,
        elemento: [
            {
                tipo: 'texto',
                clave: 'etiqueta',
                etiqueta: 'Título',
                maximo: 40,
            },
            {
                tipo: 'textoLargo',
                clave: 'descripcion',
                etiqueta: 'Descripción',
                maximo: 200,
            },
            {
                tipo: 'enlace',
                clave: 'enlace',
                etiqueta: 'Enlace',
                ayuda: 'Ruta, ancla, mailto: o tel:',
            },
        ],
    },
    campoFondo,
    campoId,
];

export function BloqueContacto({
    contenido,
    animacion,
    enEditor,
}: PropsBloque<ContenidoContacto>) {
    const oscuro = esOscuro(contenido.fondo);

    return (
        <Seccion
            id={contenido.ancla}
            fondo={contenido.fondo}
            animacion={animacion}
            enEditor={enEditor}
            className="py-20 sm:py-24"
        >
            <TituloSeccion>{contenido.titulo}</TituloSeccion>
            <Parrafos
                texto={contenido.texto}
                className={cn(
                    'mt-4 max-w-2xl text-[17px]',
                    oscuro ? 'text-[#c9ccd1]' : 'text-tinta/70',
                )}
            />
            <ul className="mt-10 grid gap-4 md:grid-cols-3">
                {(contenido.canales ?? []).map((c, i) => (
                    <li
                        key={`${c.etiqueta}${i}`}
                        data-animar
                        onPointerMove={moverFoco}
                        className={cn(
                            claseFoco,
                            'flex flex-col rounded-[24px] p-6 transition-[translate,background-color,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 motion-reduce:hover:translate-y-0',
                            oscuro
                                ? 'bg-white/5 hover:bg-white/8'
                                : 'bg-white/70 shadow-[0_0_0_1px_rgb(30_32_35/0.06)] hover:bg-white hover:shadow-[0_0_0_1px_rgb(30_32_35/0.1),0_20px_40px_-28px_rgb(30_32_35/0.45)]',
                        )}
                    >
                        <h3 className="font-display text-xl font-bold tracking-tight">
                            {c.etiqueta}
                        </h3>
                        <p
                            className={cn(
                                'mt-2 text-[15px] leading-relaxed',
                                oscuro ? 'text-[#c9ccd1]/80' : 'text-tinta/70',
                            )}
                        >
                            {c.descripcion}
                        </p>
                        <Accion
                            enlace={c.enlace}
                            variante="texto"
                            enEditor={enEditor}
                            className="mt-3 h-auto self-start font-semibold"
                        />
                    </li>
                ))}
            </ul>
        </Seccion>
    );
}
