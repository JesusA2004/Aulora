import { Link } from '@inertiajs/react';
import { CircleCheck, FileText, ScrollText } from 'lucide-react';
import { FormularioFirma } from '@/components/expedientes/formulario-firma';
import type { ResumenConsentimiento } from '@/components/expedientes/tipos';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import { formatoFechaHora } from '@/lib/formato';

type Props = {
    alumno: {
        id: number;
        nombre: string;
        matricula: string;
        grupo: string | null;
    };
    tutores: { id: number; nombre: string; parentesco: string | null }[];
    aviso: {
        id: number;
        version: string;
        titulo: string;
        contenido: string;
    } | null;
    firmado: ResumenConsentimiento | null;
};

/**
 * Firma presencial: el tutor firma en la tableta, celular o computadora de la
 * escuela. Pensada para entregarle el dispositivo.
 */
export default function FirmaPresencial({
    alumno,
    tutores,
    aviso,
    firmado,
}: Props) {
    return (
        <div className="mx-auto max-w-2xl">
            <EncabezadoPagina
                titulo="Firma de consentimiento"
                descripcion={`${alumno.nombre} · ${alumno.matricula}${alumno.grupo ? ` · ${alumno.grupo}` : ''}`}
                migas={[
                    { titulo: 'Consentimientos', href: '/consentimientos' },
                    { titulo: alumno.nombre },
                ]}
            />

            {firmado ? (
                <div className="flex flex-col items-center rounded-xl border border-border bg-surface px-6 py-12 text-center">
                    <span className="grid size-14 place-items-center rounded-full bg-success-soft text-success">
                        <CircleCheck className="size-7" aria-hidden="true" />
                    </span>
                    <h2 className="mt-4 font-display text-xl font-bold">
                        Consentimiento firmado
                    </h2>
                    <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                        Firmó {firmado.firmante} el{' '}
                        {formatoFechaHora(firmado.firmado_en)}. El PDF quedó en
                        el expediente del alumno.
                    </p>
                    <div className="mt-6 flex flex-wrap justify-center gap-2">
                        {firmado.url_pdf && (
                            <Button variant="outline" asChild>
                                <a
                                    href={firmado.url_pdf}
                                    target="_blank"
                                    rel="noopener"
                                >
                                    <FileText aria-hidden="true" />
                                    Ver PDF
                                </a>
                            </Button>
                        )}
                        <Button asChild>
                            <Link href="/consentimientos">
                                Volver a consentimientos
                            </Link>
                        </Button>
                    </div>
                </div>
            ) : !aviso ? (
                <Vacio
                    icono={ScrollText}
                    titulo="No hay un aviso de privacidad publicado"
                    descripcion="Publica la versión vigente del aviso para poder recabar firmas."
                    accion={
                        <Button asChild>
                            <Link href="/consentimientos/aviso">
                                Ir al aviso de privacidad
                            </Link>
                        </Button>
                    }
                />
            ) : (
                <FormularioFirma
                    accion={`/consentimientos/alumnos/${alumno.id}/presencial`}
                    aviso={aviso}
                    alumno={alumno.nombre.split(' ')[0]}
                    tutores={tutores}
                    nombreInicial={
                        tutores.length === 1 ? tutores[0].nombre : ''
                    }
                    parentescoInicial={
                        tutores.length === 1
                            ? (tutores[0].parentesco ?? '')
                            : ''
                    }
                />
            )}
        </div>
    );
}
