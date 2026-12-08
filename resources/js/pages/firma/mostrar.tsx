import { Head } from '@inertiajs/react';
import { CircleCheck, Clock, LinkIcon, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { FormularioFirma } from '@/components/expedientes/formulario-firma';
import { SimboloAulora } from '@/components/sistema/marca';
import { formatoFecha, formatoFechaHora } from '@/lib/formato';

type Institucion = {
    nombre: string;
    logo_url: string | null;
    color_primario: string;
    color_acento: string;
    telefono: string | null;
};

type Props = {
    estado: 'pendiente' | 'firmado' | 'vencido' | 'invalido';
    institucion: Institucion | null;
    alumno?: string;
    tutor?: string | null;
    parentesco?: string | null;
    aviso?: { version: string; titulo: string; contenido: string };
    expira_en?: string | null;
    accion?: string;
    firmado_en?: string | null;
};

/**
 * Página pública de firma (sin sesión): el tutor lee el aviso y firma desde
 * su teléfono. Lleva la identidad de la institución, no la del sistema.
 */
export default function FirmaPublica(props: Props) {
    const { estado, institucion } = props;
    const primario = institucion?.color_primario ?? '#193F35';

    return (
        <div className="min-h-svh bg-background">
            <Head
                title={
                    estado === 'pendiente'
                        ? 'Firma de consentimiento'
                        : 'Consentimiento'
                }
            >
                <meta name="robots" content="noindex, nofollow" />
                <meta name="referrer" content="no-referrer" />
            </Head>

            <header
                className="relative overflow-hidden text-white"
                style={{ backgroundColor: primario }}
            >
                <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 pt-5 pb-6 sm:px-6">
                    {institucion?.logo_url ? (
                        <img
                            src={institucion.logo_url}
                            alt=""
                            className="size-11 rounded-lg bg-white object-contain p-1"
                        />
                    ) : (
                        <span
                            className="grid size-11 place-items-center rounded-lg font-display text-lg font-extrabold text-tinta"
                            style={{
                                backgroundColor:
                                    institucion?.color_acento ?? '#D7A76B',
                            }}
                        >
                            {(institucion?.nombre ?? 'A').charAt(0)}
                        </span>
                    )}
                    <div className="min-w-0">
                        <p className="truncate font-display text-base leading-tight font-bold">
                            {institucion?.nombre ?? 'Firma de consentimiento'}
                        </p>
                        <p className="text-xs text-white/75">
                            Aviso de privacidad y consentimiento
                        </p>
                    </div>
                </div>
                <div
                    aria-hidden="true"
                    className="h-1"
                    style={{
                        backgroundColor: institucion?.color_acento ?? '#D7A76B',
                    }}
                />
            </header>

            <main className="mx-auto max-w-2xl px-4 pt-6 pb-10 sm:px-6 sm:pt-8">
                {estado === 'pendiente' && props.aviso && props.accion ? (
                    <>
                        <div className="mb-8">
                            <h1 className="font-display text-[1.6rem] leading-tight font-bold text-foreground">
                                {props.tutor
                                    ? `Hola, ${props.tutor.split(' ')[0]}`
                                    : 'Hola'}
                            </h1>
                            <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                                {institucion?.nombre} te pide leer su aviso de
                                privacidad y autorizar el tratamiento de los
                                datos personales de{' '}
                                <strong className="font-semibold text-foreground">
                                    {props.alumno}
                                </strong>
                                . Toma un par de minutos y no necesitas crear
                                cuenta.
                            </p>
                            {props.expira_en && (
                                <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                                    <Clock
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                    Este enlace es personal y vence el{' '}
                                    {formatoFecha(props.expira_en)}.
                                </p>
                            )}
                        </div>
                        <FormularioFirma
                            accion={props.accion}
                            aviso={props.aviso}
                            alumno={props.alumno ?? 'el alumno'}
                            nombreInicial={props.tutor ?? ''}
                            parentescoInicial={props.parentesco ?? ''}
                            acento={primario}
                        />
                    </>
                ) : (
                    <Resultado {...props} />
                )}

                <footer className="mt-12 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                    <ShieldCheck className="size-3.5" aria-hidden="true" />
                    Conexión cifrada · Firma con registro de fecha, hora y
                    huella digital
                    <span className="mx-1 opacity-40">|</span>
                    <SimboloAulora className="size-3.5" />
                    Aulora
                </footer>
            </main>
        </div>
    );
}

function Resultado({ estado, institucion, firmado_en }: Props) {
    const contenido = {
        firmado: {
            Icono: CircleCheck,
            tono: 'bg-success-soft text-success',
            titulo: 'Listo, tu firma quedó registrada',
            texto: `Firmaste el ${formatoFechaHora(firmado_en)}; ${institucion?.nombre ?? 'La escuela'} conserva el documento firmado en el expediente. Ya puedes cerrar esta página.`,
        },
        vencido: {
            Icono: Clock,
            tono: 'bg-warning-soft text-warning',
            titulo: 'Este enlace ya venció',
            texto: `Por seguridad los enlaces de firma duran 7 días. Pide a ${institucion?.nombre ?? 'la escuela'} que te envíe uno nuevo${institucion?.telefono ? ` (tel. ${institucion.telefono})` : ''}.`,
        },
        invalido: {
            Icono: LinkIcon,
            tono: 'bg-muted text-muted-foreground',
            titulo: 'Este enlace no es válido',
            texto: 'Puede que esté incompleto o que la escuela haya generado uno más reciente. Revisa el último mensaje que recibiste o pide uno nuevo.',
        },
        pendiente: { Icono: LinkIcon, tono: '', titulo: '', texto: '' },
    }[estado];

    return (
        <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-center py-10 text-center"
        >
            <span
                className={`grid size-16 place-items-center rounded-full ${contenido.tono}`}
            >
                <contenido.Icono className="size-8" aria-hidden="true" />
            </span>
            <h1 className="mt-5 font-display text-[1.5rem] leading-tight font-bold">
                {contenido.titulo}
            </h1>
            <p className="mt-2 max-w-md text-[15px] leading-relaxed text-muted-foreground">
                {contenido.texto}
            </p>
        </motion.div>
    );
}
