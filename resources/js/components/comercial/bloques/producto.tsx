import { usePage } from '@inertiajs/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import type {
    CampoEsquema,
    PropsBloque,
} from '@/components/comercial/bloques/tipos';
import { alumnosEjemplo } from '@/components/comercial/demo/datos-ejemplo';
import type { AlumnoEjemplo } from '@/components/comercial/demo/datos-ejemplo';
import { DemoExpedienteMovil } from '@/components/comercial/demo/demo-expediente-movil';
import {
    DemoEstructura,
    DemoReportes,
} from '@/components/comercial/demo/demo-modulos';
import {
    Ventana,
    VistaAlumnos,
    VistaCaja,
    VistaCalendario,
} from '@/components/comercial/demo/demo-producto';
import {
    ListaPuntos,
    Parrafos,
    Seccion,
    TituloSeccion,
    campoFondo,
    claseFoco,
    moverFoco,
    esOscuro,
    textos,
} from '@/components/comercial/primitivas';
import type { Fondo } from '@/components/comercial/primitivas';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ModuloCatalogo } from '@/types/auth';

const campoId: CampoEsquema = {
    tipo: 'texto',
    clave: 'ancla',
    etiqueta: 'Ancla (id para enlazar con #)',
    maximo: 40,
};
const campoPunto: CampoEsquema[] = [
    { tipo: 'texto', clave: 'texto', etiqueta: 'Punto', maximo: 160 },
];

/* ------------------------------------------------------- Catálogo módulos */

export type ContenidoModulos = {
    ancla: string;
    titulo: string;
    texto: string;
    mostrarEnPreparacion: boolean;
    fondo: Fondo;
};

export const modulosPorDefecto: ContenidoModulos = {
    ancla: 'modulos',
    titulo: 'Un módulo para cada área del colegio',
    texto: 'Contratas los módulos que tu plan incluye y el menú muestra solo esos. Los que todavía estamos construyendo aparecen marcados: nunca fingen funcionar.',
    mostrarEnPreparacion: true,
    fondo: 'blanco',
};

export const modulosEsquema: CampoEsquema[] = [
    { tipo: 'texto', clave: 'titulo', etiqueta: 'Título', maximo: 100 },
    { tipo: 'textoLargo', clave: 'texto', etiqueta: 'Texto', maximo: 400 },
    {
        tipo: 'interruptor',
        clave: 'mostrarEnPreparacion',
        etiqueta: 'Mostrar módulos en preparación',
    },
    campoFondo,
    campoId,
];

function useCatalogoModulos(): ModuloCatalogo[] {
    const props = usePage().props as {
        modulos?: ModuloCatalogo[];
        catalogoModulos?: ModuloCatalogo[];
    };

    return props.modulos ?? props.catalogoModulos ?? [];
}

export function BloqueModulos({
    contenido,
    animacion,
    enEditor,
}: PropsBloque<ContenidoModulos>) {
    const catalogo = useCatalogoModulos();
    const oscuro = esOscuro(contenido.fondo);
    const disponibles = catalogo.filter((m) => m.disponible);
    const preparacion = catalogo.filter((m) => !m.disponible);
    const tenue = oscuro ? 'text-[#c9ccd1]/75' : 'text-tinta/65';

    return (
        <Seccion
            id={contenido.ancla}
            fondo={contenido.fondo}
            animacion={animacion}
            enEditor={enEditor}
            className="py-20 sm:py-28"
        >
            <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr] lg:gap-20">
                <TituloSeccion className="max-w-lg">
                    {contenido.titulo}
                </TituloSeccion>
                <Parrafos
                    texto={contenido.texto}
                    className={cn('text-[17px] leading-relaxed lg:pt-2', tenue)}
                />
            </div>

            {catalogo.length === 0 ? (
                enEditor && (
                    <p className="mt-10 text-sm opacity-70">
                        El catálogo de módulos se muestra con los datos del
                        sistema.
                    </p>
                )
            ) : (
                <>
                    <h3 className="mt-14 font-display text-lg font-bold">
                        Disponibles hoy
                    </h3>
                    <ul
                        className={cn(
                            'mt-5 grid gap-px overflow-hidden rounded-[24px] sm:grid-cols-2 lg:grid-cols-3',
                            oscuro
                                ? 'bg-white/10 ring-1 ring-white/10'
                                : 'bg-tinta/[0.08] ring-1 ring-tinta/[0.08]',
                        )}
                    >
                        {disponibles.map((m, i) => (
                            <li
                                key={m.clave}
                                data-animar
                                onPointerMove={moverFoco}
                                className={cn(
                                    claseFoco,
                                    'group/modulo p-6 transition-colors duration-300 sm:p-7',
                                    oscuro ? 'bg-bosque-900' : 'bg-white',
                                    i === disponibles.length - 1 &&
                                        disponibles.length % 3 === 1 &&
                                        'lg:col-span-3',
                                    i === disponibles.length - 1 &&
                                        disponibles.length % 2 === 1 &&
                                        'sm:max-lg:col-span-2',
                                )}
                            >
                                <p className="flex items-center font-display text-[1.1rem] font-semibold tracking-tight">
                                    <span
                                        aria-hidden="true"
                                        className="h-2 w-0 rounded-full bg-laton-400 transition-[width,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/modulo:mr-2 group-hover/modulo:w-2"
                                    />
                                    <span className="transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]">
                                        {m.etiqueta}
                                    </span>
                                </p>
                                <p
                                    className={cn(
                                        'mt-2 max-w-[44ch] text-[15px] leading-relaxed',
                                        tenue,
                                    )}
                                >
                                    {m.descripcion}
                                </p>
                            </li>
                        ))}
                    </ul>
                    {contenido.mostrarEnPreparacion &&
                        preparacion.length > 0 && (
                            <>
                                <h3 className="mt-14 font-display text-lg font-bold">
                                    En preparación
                                </h3>
                                <p className={cn('mt-1 text-sm', tenue)}>
                                    Se activan en tu cuenta cuando estén listos,
                                    sin migraciones ni reinstalaciones.
                                </p>
                                <ul className="mt-5 flex flex-wrap gap-2">
                                    {preparacion.map((m) => (
                                        <li
                                            key={m.clave}
                                            title={m.descripcion}
                                            className={cn(
                                                'cursor-default rounded-full border px-3.5 py-1.5 text-sm transition-[border-color,background-color,translate] duration-200 hover:-translate-y-0.5',
                                                oscuro
                                                    ? 'border-papel/20 text-[#c9ccd1]'
                                                    : 'border-tinta/12 text-tinta/70 hover:border-tinta/30 hover:bg-white',
                                            )}
                                        >
                                            {m.etiqueta}
                                        </li>
                                    ))}
                                </ul>
                            </>
                        )}
                </>
            )}
        </Seccion>
    );
}

/* -------------------------------------------- Demostraciones por módulo */

export type DemoDisponible =
    | 'alumnos'
    | 'caja'
    | 'calendario'
    | 'reportes'
    | 'estructura'
    | 'expediente';

export const opcionesDemo: { valor: DemoDisponible; etiqueta: string }[] = [
    { valor: 'alumnos', etiqueta: 'Alumnos y expediente' },
    { valor: 'caja', etiqueta: 'Caja: registrar pago' },
    { valor: 'calendario', etiqueta: 'Calendario escolar' },
    { valor: 'reportes', etiqueta: 'Constructor de reportes' },
    { valor: 'estructura', etiqueta: 'Planteles, niveles y grupos' },
    { valor: 'expediente', etiqueta: 'Foto y firma desde el celular' },
];

export type ContenidoDemostraciones = {
    ancla: string;
    titulo: string;
    texto: string;
    escenas: {
        titulo: string;
        texto: string;
        puntos: { texto: string }[];
        demo: DemoDisponible;
    }[];
    fondo: Fondo;
};

export const demostracionesPorDefecto: ContenidoDemostraciones = {
    ancla: 'producto',
    titulo: 'Así se trabaja con Aulora',
    texto: 'Cada pantalla de esta sección es una versión pequeña del sistema. Puedes usarlas.',
    escenas: [
        {
            titulo: 'Inscripciones y control escolar',
            texto: 'Alumnos, tutores y grupos en un solo registro. Altas, bajas y reinscripciones quedan en el historial, con quién y cuándo.',
            puntos: [
                { texto: 'Búsqueda por nombre, matrícula o grupo' },
                { texto: 'Expediente con documentos y consentimientos' },
            ],
            demo: 'alumnos',
        },
        {
            titulo: 'Colegiaturas y caja',
            texto: 'Generas los cargos del mes para todo el colegio y en caja eliges qué paga cada familia. El recibo sale con folio y el saldo se actualiza al instante.',
            puntos: [
                { texto: 'Becas, descuentos y recargos por concepto' },
                { texto: 'Un doble clic no duplica el pago' },
                { texto: 'Pagos cancelados con motivo, nunca borrados' },
            ],
            demo: 'caja',
        },
        {
            titulo: 'Planteles, ciclos y grupos',
            texto: 'Organiza tu institución como realmente es: planteles con sus niveles, grados y grupos, y un ciclo escolar activo a la vez.',
            puntos: [
                { texto: 'Preescolar, primaria, secundaria y bachillerato' },
                { texto: 'Cambio de ciclo sin perder el historial' },
            ],
            demo: 'estructura',
        },
        {
            titulo: 'Reportes que tú armas',
            texto: 'Eliges los campos y Aulora arma la tabla. La descargas en PDF con el logo de tu colegio o en Excel para seguir trabajando.',
            puntos: [
                { texto: 'Cada campo respeta los permisos de quien consulta' },
                { texto: 'Guarda tus reportes frecuentes' },
            ],
            demo: 'reportes',
        },
        {
            titulo: 'Calendario escolar',
            texto: 'Suspensiones, evaluaciones, eventos y fechas de pago en un mismo calendario para todo el personal.',
            puntos: [],
            demo: 'calendario',
        },
    ],
    fondo: 'papel',
};

export const demostracionesEsquema: CampoEsquema[] = [
    { tipo: 'texto', clave: 'titulo', etiqueta: 'Título', maximo: 100 },
    { tipo: 'textoLargo', clave: 'texto', etiqueta: 'Texto', maximo: 300 },
    {
        tipo: 'lista',
        clave: 'escenas',
        etiqueta: 'Escenas',
        maximo: 8,
        elemento: [
            { tipo: 'texto', clave: 'titulo', etiqueta: 'Título', maximo: 80 },
            {
                tipo: 'textoLargo',
                clave: 'texto',
                etiqueta: 'Texto',
                maximo: 400,
            },
            {
                tipo: 'lista',
                clave: 'puntos',
                etiqueta: 'Puntos',
                elemento: campoPunto,
                maximo: 5,
            },
            {
                tipo: 'seleccion',
                clave: 'demo',
                etiqueta: 'Demostración',
                opciones: opcionesDemo,
            },
        ],
    },
    campoFondo,
    campoId,
];

function DemoAlumnosSuelta() {
    const [alumnos] = useState<AlumnoEjemplo[]>(alumnosEjemplo);

    return <VistaAlumnos alumnos={alumnos} />;
}

function DemoCajaSuelta() {
    const [alumnos, setAlumnos] = useState<AlumnoEjemplo[]>(alumnosEjemplo);
    const [id, setId] = useState(alumnosEjemplo[0].id);

    return (
        <VistaCaja
            alumnos={alumnos}
            alumnoId={id}
            onCambiarAlumno={setId}
            onPagar={(alumnoId, cargos) =>
                setAlumnos((l) =>
                    l.map((a) =>
                        a.id === alumnoId
                            ? {
                                  ...a,
                                  cargos: a.cargos.map((c) =>
                                      cargos.includes(c.id)
                                          ? { ...c, pagado: true }
                                          : c,
                                  ),
                              }
                            : a,
                    ),
                )
            }
        />
    );
}

export function DemoPorClave({ demo }: { demo: DemoDisponible }) {
    if (demo === 'expediente') {
        return <DemoExpedienteMovil />;
    }

    const vistas: Record<Exclude<DemoDisponible, 'expediente'>, ReactNode> = {
        alumnos: <DemoAlumnosSuelta />,
        caja: <DemoCajaSuelta />,
        calendario: <VistaCalendario />,
        reportes: <DemoReportes />,
        estructura: <DemoEstructura />,
    };

    return <Ventana className="h-[440px] w-full">{vistas[demo]}</Ventana>;
}

export function BloqueDemostraciones({
    contenido,
    animacion,
    enEditor,
}: PropsBloque<ContenidoDemostraciones>) {
    const escenas = contenido.escenas ?? [];
    const [activa, setActiva] = useState(0);
    const refs = useRef<(HTMLButtonElement | null)[]>([]);
    const idBase = useId();
    const oscuro = esOscuro(contenido.fondo);
    const tenue = oscuro ? 'text-[#c9ccd1]/80' : 'text-tinta/65';
    const indice = Math.min(activa, Math.max(escenas.length - 1, 0));
    const actual = escenas[indice];

    function alTeclado(e: KeyboardEvent<HTMLButtonElement>) {
        const delta =
            e.key === 'ArrowDown' || e.key === 'ArrowRight'
                ? 1
                : e.key === 'ArrowUp' || e.key === 'ArrowLeft'
                  ? -1
                  : 0;

        if (!delta) {
            return;
        }

        e.preventDefault();
        const siguiente = (indice + delta + escenas.length) % escenas.length;
        setActiva(siguiente);
        refs.current[siguiente]?.focus();
    }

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

            <div className="mt-12 grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-14">
                <div
                    role="tablist"
                    aria-orientation="vertical"
                    aria-label={contenido.titulo}
                    className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0"
                >
                    {escenas.map((e, i) => {
                        const seleccionada = i === indice;

                        return (
                            <button
                                key={`${e.titulo}${i}`}
                                ref={(el) => {
                                    refs.current[i] = el;
                                }}
                                type="button"
                                role="tab"
                                id={`${idBase}-tab-${i}`}
                                aria-selected={seleccionada}
                                aria-controls={`${idBase}-panel`}
                                tabIndex={seleccionada ? 0 : -1}
                                onClick={() => setActiva(i)}
                                onKeyDown={alTeclado}
                                className={cn(
                                    'group relative shrink-0 rounded-2xl text-left transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-laton-400',
                                    'px-4 py-3 lg:px-5 lg:py-4',
                                    seleccionada
                                        ? oscuro
                                            ? 'bg-white/8'
                                            : 'bg-white shadow-[0_0_0_1px_rgb(30_32_35/0.08),0_8px_24px_-16px_rgb(30_32_35/0.35)]'
                                        : oscuro
                                          ? 'hover:bg-white/5'
                                          : 'hover:bg-tinta/[0.035]',
                                )}
                            >
                                <span className="flex items-center gap-3">
                                    <span
                                        aria-hidden="true"
                                        className={cn(
                                            'size-2 shrink-0 rounded-full transition-colors',
                                            seleccionada
                                                ? 'bg-laton-400'
                                                : 'bg-current/20',
                                        )}
                                    />
                                    <span className="font-display text-[15px] font-semibold whitespace-nowrap lg:text-[1.15rem] lg:whitespace-normal">
                                        {e.titulo}
                                    </span>
                                </span>
                                <AnimatePresence initial={false}>
                                    {seleccionada && (
                                        <motion.div
                                            initial={{ height: 0, opacity: 0 }}
                                            animate={{
                                                height: 'auto',
                                                opacity: 1,
                                            }}
                                            exit={{ height: 0, opacity: 0 }}
                                            transition={{
                                                duration: 0.28,
                                                ease: [0.22, 1, 0.36, 1],
                                            }}
                                            className="hidden overflow-hidden pl-5 lg:block"
                                        >
                                            <Parrafos
                                                texto={e.texto}
                                                className={cn(
                                                    'mt-2 max-w-[46ch] text-[15px] leading-relaxed',
                                                    tenue,
                                                )}
                                            />
                                            <ListaPuntos
                                                puntos={textos(e.puntos)}
                                                oscuro={oscuro}
                                                className="mt-3 text-[14px]"
                                            />
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </button>
                        );
                    })}
                </div>

                <div
                    role="tabpanel"
                    id={`${idBase}-panel`}
                    aria-labelledby={`${idBase}-tab-${indice}`}
                    className={cn(
                        'rounded-[28px] p-2.5 sm:p-5',
                        oscuro ? 'bg-white/6' : 'bg-salvia-200',
                    )}
                >
                    {actual && (
                        <div className="mb-4 px-2 pt-1 lg:hidden">
                            <Parrafos
                                texto={actual.texto}
                                className={cn(
                                    'text-[15px] leading-relaxed',
                                    tenue,
                                )}
                            />
                        </div>
                    )}
                    <AnimatePresence mode="wait" initial={false}>
                        {actual && (
                            <motion.div
                                key={`${indice}-${actual.demo}`}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -6 }}
                                transition={{
                                    duration: 0.24,
                                    ease: [0.22, 1, 0.36, 1],
                                }}
                            >
                                <DemoPorClave demo={actual.demo} />
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </Seccion>
    );
}

/* ------------------------------------------------------------- Beneficios */

export type ContenidoBeneficios = {
    ancla: string;
    titulo: string;
    texto: string;
    perfiles: { nombre: string; titulo: string; puntos: { texto: string }[] }[];
    fondo: Fondo;
};

export const beneficiosPorDefecto: ContenidoBeneficios = {
    ancla: 'beneficios',
    titulo: 'Cada área trabaja en lo suyo, con la misma información',
    texto: '',
    perfiles: [
        {
            nombre: 'Dirección',
            titulo: 'Sabes cómo está tu colegio sin pedir reportes por correo.',
            puntos: [
                {
                    texto: 'Tablero con inscripción, cobranza y adeudos del ciclo actual',
                },
                { texto: 'Todos los planteles en una vista, o uno por uno' },
                { texto: 'Bitácora de quién hizo cada cambio' },
                {
                    texto: 'Roles y permisos por persona: cada quien ve lo que le toca',
                },
            ],
        },
        {
            nombre: 'Administración',
            titulo: 'Cobras, concilias y cierras el mes en menos pasos.',
            puntos: [
                {
                    texto: 'Colegiaturas del mes generadas para todos los alumnos a la vez',
                },
                { texto: 'Recibos con folio consecutivo por institución' },
                { texto: 'Estados de cuenta por familia, listos para enviar' },
                { texto: 'Reportes de ingresos y adeudos en PDF y Excel' },
            ],
        },
        {
            nombre: 'Control escolar',
            titulo: 'Expedientes completos, sin carpetas ni copias.',
            puntos: [
                { texto: 'Documentos fotografiados desde el celular' },
                { texto: 'Consentimientos firmados por tutores a distancia' },
                { texto: 'Avisos de documentos pendientes por alumno' },
                { texto: 'Altas, bajas y cambios de grupo con historial' },
            ],
        },
        {
            nombre: 'Docentes',
            titulo: 'Consultan a sus grupos desde cualquier dispositivo.',
            puntos: [
                { texto: 'Lista de alumnos y datos de contacto de tutores' },
                { texto: 'Calendario escolar con evaluaciones y suspensiones' },
                { texto: 'Su propio expediente de personal en orden' },
            ],
        },
    ],
    fondo: 'salvia',
};

export const beneficiosEsquema: CampoEsquema[] = [
    { tipo: 'texto', clave: 'titulo', etiqueta: 'Título', maximo: 100 },
    { tipo: 'textoLargo', clave: 'texto', etiqueta: 'Texto', maximo: 300 },
    {
        tipo: 'lista',
        clave: 'perfiles',
        etiqueta: 'Perfiles',
        maximo: 5,
        elemento: [
            {
                tipo: 'texto',
                clave: 'nombre',
                etiqueta: 'Perfil (pestaña)',
                maximo: 24,
            },
            {
                tipo: 'texto',
                clave: 'titulo',
                etiqueta: 'Frase principal',
                maximo: 100,
            },
            {
                tipo: 'lista',
                clave: 'puntos',
                etiqueta: 'Beneficios',
                elemento: campoPunto,
                maximo: 6,
            },
        ],
    },
    campoFondo,
    campoId,
];

export function BloqueBeneficios({
    contenido,
    animacion,
    enEditor,
}: PropsBloque<ContenidoBeneficios>) {
    const perfiles = contenido.perfiles ?? [];
    const [activo, setActivo] = useState(0);
    const base = useId();
    const botones = useRef<(HTMLButtonElement | null)[]>([]);
    const oscuro = esOscuro(contenido.fondo);
    const perfil = perfiles[Math.min(activo, perfiles.length - 1)];

    const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
        const delta =
            e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;

        if (e.key === 'Home' || e.key === 'End' || delta !== 0) {
            e.preventDefault();
            const siguiente =
                e.key === 'Home'
                    ? 0
                    : e.key === 'End'
                      ? perfiles.length - 1
                      : (activo + delta + perfiles.length) % perfiles.length;
            setActivo(siguiente);
            botones.current[siguiente]?.focus();
        }
    };

    return (
        <Seccion
            id={contenido.ancla}
            fondo={contenido.fondo}
            animacion={animacion}
            enEditor={enEditor}
            className="py-20 sm:py-28"
        >
            <TituloSeccion className="max-w-2xl">
                {contenido.titulo}
            </TituloSeccion>
            <Parrafos
                texto={contenido.texto}
                className={cn(
                    'mt-4 max-w-2xl text-[17px]',
                    oscuro ? 'text-[#c9ccd1]' : 'text-tinta/70',
                )}
            />

            <div
                role="tablist"
                aria-label="Beneficios por área"
                onKeyDown={alTeclear}
                className={cn(
                    'mt-10 flex gap-1 overflow-x-auto rounded-full p-1 sm:inline-flex',
                    oscuro
                        ? 'bg-bosque-950'
                        : 'bg-white shadow-[0_0_0_1px_rgb(30_32_35/0.08)]',
                )}
            >
                {perfiles.map((p, i) => (
                    <button
                        key={`${p.nombre}${i}`}
                        ref={(el) => {
                            botones.current[i] = el;
                        }}
                        id={`${base}-tab-${i}`}
                        role="tab"
                        type="button"
                        aria-selected={i === activo}
                        aria-controls={`${base}-panel`}
                        tabIndex={i === activo ? 0 : -1}
                        onClick={() => setActivo(i)}
                        className={cn(
                            'relative h-10 shrink-0 rounded-full px-5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-laton-400',
                            i === activo
                                ? oscuro
                                    ? 'text-tinta'
                                    : 'text-papel'
                                : oscuro
                                  ? 'text-[#c9ccd1]'
                                  : 'text-tinta/65 hover:text-tinta',
                        )}
                    >
                        {i === activo && (
                            <motion.span
                                layoutId={`${base}-pestana`}
                                transition={{
                                    type: 'spring',
                                    stiffness: 420,
                                    damping: 36,
                                }}
                                className={cn(
                                    'absolute inset-0 rounded-full',
                                    oscuro ? 'bg-laton-400' : 'bg-tinta',
                                )}
                            />
                        )}
                        <span className="relative">{p.nombre}</span>
                    </button>
                ))}
            </div>

            {perfil && (
                <div
                    id={`${base}-panel`}
                    role="tabpanel"
                    aria-labelledby={`${base}-tab-${activo}`}
                    className="mt-10 min-h-[260px]"
                >
                    <AnimatePresence mode="wait" initial={false}>
                        <motion.div
                            key={activo}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.2 }}
                            className="grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:gap-20"
                        >
                            <p className="font-display text-[1.75rem] leading-[1.15] font-bold tracking-[-0.03em] text-balance sm:text-[2.1rem]">
                                {perfil.titulo}
                            </p>
                            <ul className="divide-y divide-current/10 border-y border-current/10">
                                {textos(perfil.puntos).map((p, i) => (
                                    <motion.li
                                        key={p}
                                        initial={{ opacity: 0, x: -10 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{
                                            duration: 0.35,
                                            delay: 0.08 + i * 0.06,
                                            ease: [0.22, 1, 0.36, 1],
                                        }}
                                        className="group/punto flex gap-3 py-3.5 text-[16px]"
                                    >
                                        <Check
                                            aria-hidden="true"
                                            strokeWidth={2.5}
                                            className={cn(
                                                'mt-0.5 size-[18px] shrink-0 transition-[color,scale] duration-300 group-hover/punto:scale-125',
                                                oscuro
                                                    ? 'text-laton-400'
                                                    : 'text-tinta/45 group-hover/punto:text-laton-600',
                                            )}
                                        />
                                        <span className="transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/punto:translate-x-1">
                                            {p}
                                        </span>
                                    </motion.li>
                                ))}
                            </ul>
                        </motion.div>
                    </AnimatePresence>
                </div>
            )}
        </Seccion>
    );
}

/* ------------------------------------------------------ Multi-institución */

export type ContenidoMultiInstitucion = {
    ancla: string;
    titulo: string;
    texto: string;
    puntos: { texto: string }[];
    colegios: { nombre: string; color: string; planteles: string }[];
    fondo: Fondo;
};

export const multiInstitucionPorDefecto: ContenidoMultiInstitucion = {
    ancla: 'instituciones',
    titulo: 'Cada colegio con su nombre, su logo y sus colores',
    texto: 'Aulora atiende a muchas instituciones, pero cada una vive en su propio espacio: sus datos, sus archivos y su imagen. Dentro de una institución puedes tener varios planteles y moverte entre ellos sin cerrar sesión.',
    puntos: [
        {
            texto: 'Información separada por institución; nadie ve datos de otro colegio',
        },
        {
            texto: 'Logo y colores en el sistema, los recibos y los reportes en PDF',
        },
        { texto: 'Varios planteles con su propia caja, grupos y personal' },
        {
            texto: 'Permisos por rol: dirección, control escolar, caja, contabilidad',
        },
    ],
    colegios: [
        {
            nombre: 'Colegio Valle Alto',
            color: '#193F35',
            planteles: 'Plantel Centro, Plantel Norte',
        },
        {
            nombre: 'Instituto Bosque Norte',
            color: '#3D6B8C',
            planteles: 'Plantel único',
        },
        {
            nombre: 'Escuela Las Jacarandas',
            color: '#7D3C5A',
            planteles: 'Preescolar, Primaria',
        },
    ],
    fondo: 'bosque',
};

export const multiInstitucionEsquema: CampoEsquema[] = [
    { tipo: 'texto', clave: 'titulo', etiqueta: 'Título', maximo: 100 },
    { tipo: 'textoLargo', clave: 'texto', etiqueta: 'Texto', maximo: 500 },
    {
        tipo: 'lista',
        clave: 'puntos',
        etiqueta: 'Puntos',
        elemento: campoPunto,
        maximo: 6,
    },
    {
        tipo: 'lista',
        clave: 'colegios',
        etiqueta: 'Colegios de ejemplo',
        maximo: 4,
        elemento: [
            {
                tipo: 'texto',
                clave: 'nombre',
                etiqueta: 'Nombre (ficticio)',
                maximo: 40,
            },
            {
                tipo: 'color',
                clave: 'color',
                etiqueta: 'Color',
                opciones: [
                    '#193F35',
                    '#3D6B8C',
                    '#7D3C5A',
                    '#A8763A',
                    '#2E6A52',
                    '#B4442F',
                ],
            },
            {
                tipo: 'texto',
                clave: 'planteles',
                etiqueta: 'Planteles (separados por coma)',
                maximo: 80,
            },
        ],
    },
    campoFondo,
    campoId,
];

function inicialesColegio(nombre: string): string {
    return nombre
        .split(/\s+/)
        .filter((p) => p.length > 2)
        .slice(-2)
        .map((p) => p[0])
        .join('')
        .toUpperCase();
}

export function BloqueMultiInstitucion({
    contenido,
    animacion,
    enEditor,
}: PropsBloque<ContenidoMultiInstitucion>) {
    const colegios = contenido.colegios ?? [];
    const [activo, setActivo] = useState(0);
    const [plantel, setPlantel] = useState(0);
    const oscuro = esOscuro(contenido.fondo);
    const colegio = colegios[Math.min(activo, colegios.length - 1)];
    const planteles = (colegio?.planteles ?? '')
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);

    return (
        <Seccion
            id={contenido.ancla}
            fondo={contenido.fondo}
            animacion={animacion}
            enEditor={enEditor}
            className="py-20 sm:py-28"
        >
            <div className="relative grid items-center gap-14 lg:grid-cols-2 lg:gap-20">
                <div>
                    <TituloSeccion>{contenido.titulo}</TituloSeccion>
                    <Parrafos
                        texto={contenido.texto}
                        className={cn(
                            'mt-5 max-w-[58ch] text-[17px] leading-relaxed',
                            oscuro ? 'text-[#c9ccd1]' : 'text-tinta/70',
                        )}
                    />
                    <ListaPuntos
                        puntos={textos(contenido.puntos)}
                        oscuro={oscuro}
                        className="mt-7 text-[16px]"
                    />
                </div>

                {colegio && (
                    <div data-parallax="0.05" className="relative">
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -inset-10 -z-0 rounded-full opacity-40 blur-3xl transition-[background-color] duration-700"
                            style={{ backgroundColor: colegio.color }}
                        />
                        <div
                            role="radiogroup"
                            aria-label="Ver el sistema como"
                            className="relative mb-4 flex flex-wrap gap-2"
                        >
                            {colegios.map((c, i) => (
                                <button
                                    key={`${c.nombre}${i}`}
                                    type="button"
                                    role="radio"
                                    aria-checked={i === activo}
                                    onClick={() => {
                                        setActivo(i);
                                        setPlantel(0);
                                    }}
                                    className={cn(
                                        'group/colegio relative inline-flex h-10 items-center gap-2 rounded-full border pr-4 pl-1.5 text-sm font-medium transition-[background-color,border-color,color,translate] duration-300 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-laton-400 active:scale-[0.97]',
                                        i === activo
                                            ? oscuro
                                                ? 'border-papel bg-papel text-tinta'
                                                : 'border-bosque-800 bg-bosque-800 text-papel'
                                            : oscuro
                                              ? 'border-papel/20 text-[#c9ccd1] hover:border-papel/50'
                                              : 'border-tinta/15 hover:border-tinta/35',
                                    )}
                                >
                                    <span
                                        className="grid size-7 place-items-center rounded-full text-[11px] font-bold text-white transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/colegio:rotate-[360deg]"
                                        style={{ backgroundColor: c.color }}
                                    >
                                        {inicialesColegio(c.nombre)}
                                    </span>
                                    {c.nombre}
                                </button>
                            ))}
                        </div>
                        <Ventana
                            titulo={colegio.nombre}
                            color={colegio.color}
                            logo={
                                <span className="text-[10px] font-bold text-white">
                                    {inicialesColegio(colegio.nombre)}
                                </span>
                            }
                            className="h-[340px]"
                        >
                            <div className="flex min-h-0 flex-1">
                                <div
                                    className="w-28 shrink-0 p-2 transition-colors duration-500 sm:w-36"
                                    style={{ backgroundColor: colegio.color }}
                                >
                                    {[
                                        'Inicio',
                                        'Alumnos',
                                        'Caja',
                                        'Reportes',
                                    ].map((n, i) => (
                                        <div
                                            key={n}
                                            className={cn(
                                                'relative mb-0.5 rounded-md px-2.5 py-2 text-[13px] font-medium text-white/80',
                                                i === 0 &&
                                                    'bg-white/12 text-white',
                                            )}
                                        >
                                            {i === 0 && (
                                                <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-laton-400" />
                                            )}
                                            {n}
                                        </div>
                                    ))}
                                </div>
                                <div className="min-w-0 flex-1 p-4">
                                    <p
                                        className="text-xs font-medium text-tinta/60"
                                        id="plantel-ejemplo"
                                    >
                                        Plantel
                                    </p>
                                    <div
                                        className="mt-1 flex flex-wrap gap-1.5"
                                        role="group"
                                        aria-labelledby="plantel-ejemplo"
                                    >
                                        {planteles.map((p, i) => (
                                            <button
                                                key={p}
                                                type="button"
                                                aria-pressed={i === plantel}
                                                onClick={() => setPlantel(i)}
                                                className={cn(
                                                    'h-8 rounded-md border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-laton-400',
                                                    i === plantel
                                                        ? 'border-transparent text-white'
                                                        : 'border-tinta/12 text-tinta/70 hover:border-tinta/30 hover:bg-white',
                                                )}
                                                style={
                                                    i === plantel
                                                        ? {
                                                              backgroundColor:
                                                                  colegio.color,
                                                          }
                                                        : undefined
                                                }
                                            >
                                                {p}
                                            </button>
                                        ))}
                                    </div>
                                    <AnimatePresence
                                        mode="wait"
                                        initial={false}
                                    >
                                        <motion.div
                                            key={`${activo}-${plantel}`}
                                            initial={{ opacity: 0, y: 6 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0 }}
                                            transition={{ duration: 0.2 }}
                                            className="mt-5"
                                        >
                                            <p className="font-display text-lg leading-tight font-bold">
                                                Buenos días, Dirección
                                            </p>
                                            <p className="text-xs text-tinta/55">
                                                {colegio.nombre} ·{' '}
                                                {planteles[plantel] ??
                                                    'Plantel'}
                                            </p>
                                            <div
                                                className="mt-4 space-y-2"
                                                aria-hidden="true"
                                            >
                                                {[78, 54, 66].map((w, i) => (
                                                    <div
                                                        key={i}
                                                        className="flex items-center gap-2"
                                                    >
                                                        <span className="h-2 w-16 rounded bg-tinta/8" />
                                                        <span
                                                            className="h-2 rounded transition-[background-color] duration-500"
                                                            style={{
                                                                width: `${w - plantel * 9}%`,
                                                                backgroundColor:
                                                                    colegio.color,
                                                                opacity:
                                                                    1 -
                                                                    i * 0.25,
                                                            }}
                                                        />
                                                    </div>
                                                ))}
                                            </div>
                                            <div
                                                className="mt-5 inline-flex h-8 items-center rounded-md px-3 text-xs font-semibold text-white transition-colors duration-500"
                                                style={{
                                                    backgroundColor:
                                                        colegio.color,
                                                }}
                                            >
                                                Registrar pago
                                            </div>
                                        </motion.div>
                                    </AnimatePresence>
                                </div>
                            </div>
                        </Ventana>
                        <p
                            className={cn(
                                'mt-3 text-xs',
                                oscuro ? 'text-[#c9ccd1]/70' : 'text-tinta/55',
                            )}
                        >
                            Colegios ficticios para ilustrar la personalización.
                        </p>
                    </div>
                )}
            </div>
        </Seccion>
    );
}

/* ------------------------------------------------- Expedientes digitales */

export type ContenidoExpedientes = {
    ancla: string;
    titulo: string;
    texto: string;
    pasos: { titulo: string; texto: string }[];
    nota: string;
    fondo: Fondo;
};

export const expedientesPorDefecto: ContenidoExpedientes = {
    ancla: 'expedientes',
    titulo: 'Expedientes digitales, desde el celular',
    texto: 'Se acabaron las copias y las carpetas. Control escolar toma la foto del documento con el celular y el tutor firma el consentimiento desde el suyo.',
    pasos: [
        {
            titulo: 'Fotografía el documento',
            texto: 'Acta, CURP, certificados o cartilla: la cámara del celular basta. El archivo queda en el expediente del alumno.',
        },
        {
            titulo: 'Envía el consentimiento',
            texto: 'El tutor recibe un enlace seguro y firma con el dedo, sin crear cuenta ni descargar nada.',
        },
        {
            titulo: 'Queda registrado',
            texto: 'Se guarda quién firmó, cuándo y desde qué dispositivo. Puedes consultarlo o descargarlo cuando lo necesites.',
        },
    ],
    nota: 'Los archivos se guardan en almacenamiento privado de tu institución y solo se abren con permiso.',
    fondo: 'papel',
};

export const expedientesEsquema: CampoEsquema[] = [
    { tipo: 'texto', clave: 'titulo', etiqueta: 'Título', maximo: 100 },
    { tipo: 'textoLargo', clave: 'texto', etiqueta: 'Texto', maximo: 400 },
    {
        tipo: 'lista',
        clave: 'pasos',
        etiqueta: 'Pasos',
        maximo: 5,
        elemento: [
            { tipo: 'texto', clave: 'titulo', etiqueta: 'Paso', maximo: 60 },
            {
                tipo: 'textoLargo',
                clave: 'texto',
                etiqueta: 'Descripción',
                maximo: 240,
            },
        ],
    },
    { tipo: 'texto', clave: 'nota', etiqueta: 'Nota', maximo: 200 },
    campoFondo,
    campoId,
];

export function BloqueExpedientes({
    contenido,
    animacion,
    enEditor,
}: PropsBloque<ContenidoExpedientes>) {
    const oscuro = esOscuro(contenido.fondo);
    const tenue = oscuro ? 'text-[#c9ccd1]/80' : 'text-tinta/70';

    const reducido = useReducedMotion();
    return (
        <Seccion
            id={contenido.ancla}
            fondo={contenido.fondo}
            animacion={animacion}
            enEditor={enEditor}
            className="py-20 sm:py-28"
        >
            <div className="grid items-center gap-16 lg:grid-cols-[0.9fr_1.1fr] lg:gap-24">
                <motion.div
                    className="order-2 pb-10 lg:order-1"
                    animate={reducido ? undefined : { y: [0, -10, 0] }}
                    transition={{
                        duration: 6,
                        repeat: Infinity,
                        ease: 'easeInOut',
                    }}
                >
                    <DemoExpedienteMovil />
                </motion.div>
                <div className="order-1 lg:order-2">
                    <TituloSeccion>{contenido.titulo}</TituloSeccion>
                    <Parrafos
                        texto={contenido.texto}
                        className={cn(
                            'mt-5 max-w-[56ch] text-[17px] leading-relaxed',
                            tenue,
                        )}
                    />
                    <ol className="mt-10 space-y-7">
                        {(contenido.pasos ?? []).map((p, i) => (
                            <li
                                key={`${p.titulo}${i}`}
                                data-animar
                                className="group/paso grid grid-cols-[2.5rem_1fr] gap-4"
                            >
                                <span
                                    aria-hidden="true"
                                    className={cn(
                                        'grid size-10 place-items-center rounded-full font-display text-base font-bold transition-[background-color,color,scale,rotate] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/paso:scale-110 group-hover/paso:-rotate-6',
                                        oscuro
                                            ? 'bg-laton-400 text-tinta'
                                            : 'bg-tinta text-papel group-hover/paso:bg-laton-400 group-hover/paso:text-tinta',
                                    )}
                                >
                                    {i + 1}
                                </span>
                                <div>
                                    <h3 className="font-display text-lg font-bold tracking-tight">
                                        {p.titulo}
                                    </h3>
                                    <p
                                        className={cn(
                                            'mt-1 text-[15px] leading-relaxed',
                                            tenue,
                                        )}
                                    >
                                        {p.texto}
                                    </p>
                                </div>
                            </li>
                        ))}
                    </ol>
                    {contenido.nota && (
                        <p
                            className={cn(
                                'mt-8 rounded-[18px] bg-laton-200/60 px-4 py-3 text-sm text-tinta/75',
                                tenue,
                            )}
                        >
                            {contenido.nota}
                        </p>
                    )}
                </div>
            </div>
        </Seccion>
    );
}
