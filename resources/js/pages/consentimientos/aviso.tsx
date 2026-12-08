import { router, useForm } from '@inertiajs/react';
import { Eye, LoaderCircle, PenLine, Plus, Send } from 'lucide-react';
import { useState } from 'react';
import { NavExpedientes } from '@/components/expedientes/nav-expedientes';
import { TextoAviso } from '@/components/expedientes/texto-aviso';
import { Campo, claseControl } from '@/components/sistema/campo';
import { Confirmar } from '@/components/sistema/confirmar';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado } from '@/components/sistema/estado';
import { Button } from '@/components/ui/button';
import { formatoFecha, formatoNumero } from '@/lib/formato';
import { cn } from '@/lib/utils';

type Version = {
    id: number;
    version: string;
    titulo: string;
    contenido: string;
    vigente: boolean;
    borrador: boolean;
    publicado_en: string | null;
    actualizado_en: string | null;
    firmas: number;
};

function siguienteVersion(v: string | undefined): string {
    if (!v) {
        return '1.0';
    }

    const partes = v.split('.').map((p) => Number.parseInt(p, 10));

    return Number.isNaN(partes[1])
        ? `${v}.1`
        : `${partes[0]}.${(partes[1] ?? 0) + 1}`;
}

/**
 * Aviso de privacidad versionado. Lo publicado no se edita: cada firma queda
 * ligada al texto exacto que se aceptó.
 */
export default function AvisoPrivacidad({
    versiones,
}: {
    versiones: Version[];
}) {
    const vigente = versiones.find((v) => v.vigente);
    const inicial = versiones.find((v) => v.borrador) ?? vigente;
    const [seleccion, setSeleccion] = useState<number | 'nueva'>(
        inicial?.id ?? 'nueva',
    );
    const [vista, setVista] = useState<'editar' | 'previa'>(
        !inicial || inicial.borrador ? 'editar' : 'previa',
    );
    const [publicar, setPublicar] = useState<Version | null>(null);
    const [publicando, setPublicando] = useState(false);
    const actual =
        seleccion === 'nueva'
            ? null
            : (versiones.find((v) => v.id === seleccion) ?? null);
    const editable = seleccion === 'nueva' || Boolean(actual?.borrador);

    const formulario = useForm({
        version: inicial?.version ?? '1.0',
        titulo: inicial?.titulo ?? 'Aviso de privacidad integral',
        contenido: inicial?.contenido ?? '',
    });

    const elegir = (v: Version | 'nueva') => {
        formulario.clearErrors();

        if (v === 'nueva') {
            const base = vigente ?? versiones[0];
            formulario.setData({
                version: siguienteVersion(versiones[0]?.version),
                titulo: base?.titulo ?? 'Aviso de privacidad integral',
                contenido: base?.contenido ?? '',
            });
            setSeleccion('nueva');
            setVista('editar');
        } else {
            formulario.setDefaults({
                version: v.version,
                titulo: v.titulo,
                contenido: v.contenido,
            });
            formulario.setData({
                version: v.version,
                titulo: v.titulo,
                contenido: v.contenido,
            });
            setSeleccion(v.id);
            setVista(v.borrador ? 'editar' : 'previa');
        }
    };

    const guardar = () => {
        if (seleccion === 'nueva') {
            formulario.post('/consentimientos/aviso', {
                preserveScroll: true,
                onSuccess: (pagina) => {
                    const creada = (pagina.props.versiones as Version[]).find(
                        (v) => v.version === formulario.data.version,
                    );

                    if (creada) {
                        setSeleccion(creada.id);
                        formulario.setDefaults();
                    }
                },
            });
        } else if (actual) {
            formulario.put(`/consentimientos/aviso/${actual.id}`, {
                preserveScroll: true,
                onSuccess: () => formulario.setDefaults(),
            });
        }
    };

    const confirmarPublicar = () => {
        if (!publicar) {
            return;
        }

        router.post(
            `/consentimientos/aviso/${publicar.id}/publicar`,
            {},
            {
                preserveScroll: true,
                onStart: () => setPublicando(true),
                onFinish: () => {
                    setPublicando(false);
                    setPublicar(null);
                },
            },
        );
    };

    return (
        <>
            <EncabezadoPagina
                titulo="Aviso de privacidad"
                descripcion="El texto que leen y firman los tutores. Cada versión publicada queda fija; los consentimientos firmados conservan la suya."
                migas={[
                    { titulo: 'Expedientes', href: '/expedientes' },
                    { titulo: 'Aviso de privacidad' },
                ]}
                acciones={
                    <Button
                        onClick={() => elegir('nueva')}
                        variant={
                            seleccion === 'nueva' ? 'secondary' : 'default'
                        }
                    >
                        <Plus aria-hidden="true" />
                        Nueva versión
                    </Button>
                }
                debajo={<NavExpedientes />}
            />

            <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
                <aside aria-label="Versiones">
                    <ol className="flex gap-2 overflow-x-auto pb-1 lg:grid lg:overflow-visible">
                        {seleccion === 'nueva' && (
                            <li className="min-w-48 rounded-lg border border-primary/50 bg-accent px-3 py-2.5 text-sm font-medium lg:min-w-0">
                                Nueva versión (sin guardar)
                            </li>
                        )}
                        {versiones.map((v) => (
                            <li key={v.id} className="min-w-48 lg:min-w-0">
                                <button
                                    type="button"
                                    onClick={() => elegir(v)}
                                    aria-current={
                                        seleccion === v.id ? 'true' : undefined
                                    }
                                    className={cn(
                                        'w-full rounded-lg border px-3 py-2.5 text-left transition-colors',
                                        seleccion === v.id
                                            ? 'border-primary/50 bg-accent'
                                            : 'border-border bg-surface hover:border-border-strong',
                                    )}
                                >
                                    <span className="flex items-center justify-between gap-2">
                                        <span className="font-display text-sm font-bold">
                                            Versión {v.version}
                                        </span>
                                        {v.vigente ? (
                                            <Estado tono="exito">
                                                Vigente
                                            </Estado>
                                        ) : v.borrador ? (
                                            <Estado tono="info">
                                                Borrador
                                            </Estado>
                                        ) : (
                                            <Estado>Anterior</Estado>
                                        )}
                                    </span>
                                    <span className="mt-1 block text-xs text-muted-foreground">
                                        {v.publicado_en
                                            ? `Publicada ${formatoFecha(v.publicado_en)}`
                                            : `Editada ${formatoFecha(v.actualizado_en)}`}{' '}
                                        · {formatoNumero(v.firmas)} firma
                                        {v.firmas === 1 ? '' : 's'}
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ol>
                </aside>

                <section className="min-w-0 rounded-xl border border-border bg-surface shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-6">
                        <div
                            role="tablist"
                            aria-label="Modo"
                            className="inline-flex rounded-lg bg-muted/70 p-0.5"
                        >
                            {editable && (
                                <button
                                    role="tab"
                                    aria-selected={vista === 'editar'}
                                    onClick={() => setVista('editar')}
                                    className={cn(
                                        'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[13px] font-medium',
                                        vista === 'editar'
                                            ? 'bg-surface shadow-sm'
                                            : 'text-muted-foreground',
                                    )}
                                >
                                    <PenLine
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                    Editar
                                </button>
                            )}
                            <button
                                role="tab"
                                aria-selected={vista === 'previa'}
                                onClick={() => setVista('previa')}
                                className={cn(
                                    'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[13px] font-medium',
                                    vista === 'previa'
                                        ? 'bg-surface shadow-sm'
                                        : 'text-muted-foreground',
                                )}
                            >
                                <Eye className="size-3.5" aria-hidden="true" />
                                Como lo ve el tutor
                            </button>
                        </div>
                        {editable && (
                            <div className="flex gap-2">
                                <Button
                                    variant="outline"
                                    onClick={guardar}
                                    disabled={formulario.processing}
                                >
                                    {formulario.processing && (
                                        <LoaderCircle
                                            className="animate-spin"
                                            aria-hidden="true"
                                        />
                                    )}
                                    Guardar borrador
                                </Button>
                                {actual?.borrador && (
                                    <Button
                                        onClick={() => setPublicar(actual)}
                                        disabled={
                                            formulario.processing ||
                                            formulario.isDirty
                                        }
                                    >
                                        <Send aria-hidden="true" />
                                        Publicar
                                    </Button>
                                )}
                            </div>
                        )}
                        {actual && !actual.borrador && !actual.vigente && (
                            <Button
                                variant="outline"
                                onClick={() => setPublicar(actual)}
                            >
                                Volver a publicar esta versión
                            </Button>
                        )}
                    </div>

                    <div className="px-4 py-5 sm:px-6">
                        {vista === 'editar' && editable ? (
                            <div className="grid gap-4">
                                <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
                                    <Campo
                                        etiqueta="Versión"
                                        requerido
                                        error={formulario.errors.version}
                                    >
                                        {(p) => (
                                            <input
                                                {...p}
                                                value={formulario.data.version}
                                                onChange={(e) =>
                                                    formulario.setData(
                                                        'version',
                                                        e.target.value,
                                                    )
                                                }
                                                className={claseControl}
                                            />
                                        )}
                                    </Campo>
                                    <Campo
                                        etiqueta="Título"
                                        requerido
                                        error={formulario.errors.titulo}
                                    >
                                        {(p) => (
                                            <input
                                                {...p}
                                                value={formulario.data.titulo}
                                                onChange={(e) =>
                                                    formulario.setData(
                                                        'titulo',
                                                        e.target.value,
                                                    )
                                                }
                                                className={claseControl}
                                            />
                                        )}
                                    </Campo>
                                </div>
                                <Campo
                                    etiqueta="Texto del aviso"
                                    requerido
                                    error={formulario.errors.contenido}
                                    ayuda="Separa párrafos con una línea en blanco. Empieza una línea con «## » para un subtítulo. Pide a tu área legal que lo revise antes de publicar."
                                >
                                    {(p) => (
                                        <textarea
                                            {...p}
                                            rows={22}
                                            value={formulario.data.contenido}
                                            onChange={(e) =>
                                                formulario.setData(
                                                    'contenido',
                                                    e.target.value,
                                                )
                                            }
                                            className={cn(
                                                claseControl,
                                                'h-auto min-h-[24rem] py-3 leading-relaxed',
                                            )}
                                        />
                                    )}
                                </Campo>
                            </div>
                        ) : (
                            <article className="mx-auto max-w-[68ch]">
                                <h2 className="mb-4 font-display text-xl font-bold">
                                    {formulario.data.titulo}
                                </h2>
                                <TextoAviso
                                    contenido={formulario.data.contenido}
                                />
                            </article>
                        )}
                    </div>
                </section>
            </div>

            <Confirmar
                abierto={publicar !== null}
                alCambiar={(v) => !v && setPublicar(null)}
                titulo={`¿Publicar la versión ${publicar?.version}?`}
                descripcion="Desde ahora los tutores leerán y firmarán esta versión. Los consentimientos ya firmados conservan la versión que aceptaron y el texto publicado ya no se puede editar."
                accion="Publicar versión"
                procesando={publicando}
                alConfirmar={confirmarPublicar}
            />
        </>
    );
}
