import { useForm } from '@inertiajs/react';
import { ImageIcon, LoaderCircle, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Campo, claseControl } from '@/components/sistema/campo';
import { PanelLateral } from '@/components/sistema/panel-lateral';
import { Button } from '@/components/ui/button';
import { Interruptor } from '@/components/studio/campos-esquema';
import { SelectorMedios } from '@/components/studio/selector-medios';
import type { PaginaEditor } from '@/components/studio/tipos';
import { cn } from '@/lib/utils';
import { update } from '@/routes/studio/paginas';

/**
 * Título, dirección, SEO, imagen para redes y presencia en el menú.
 */
export function PanelConfiguracion({
    pagina,
    abierto,
    alCambiar,
}: {
    pagina: PaginaEditor;
    abierto: boolean;
    alCambiar: (abierto: boolean) => void;
}) {
    const form = useForm({
        titulo: pagina.titulo,
        slug: pagina.slug,
        descripcion_seo: pagina.descripcion_seo ?? '',
        imagen_social: pagina.imagen_social ?? '',
        en_menu: pagina.en_menu,
    });
    const [medios, setMedios] = useState(false);

    useEffect(() => {
        if (abierto) {
            form.setDefaults({
                titulo: pagina.titulo,
                slug: pagina.slug,
                descripcion_seo: pagina.descripcion_seo ?? '',
                imagen_social: pagina.imagen_social ?? '',
                en_menu: pagina.en_menu,
            });
            form.reset();
            form.clearErrors();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [abierto]);

    const guardar = () => {
        form.put(update.url(pagina.id), {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => alCambiar(false),
        });
    };

    const direccion = pagina.es_inicio
        ? '/'
        : `/p/${form.data.slug || 'direccion'}`;
    const descripcion = form.data.descripcion_seo.trim();

    return (
        <PanelLateral
            abierto={abierto}
            alCambiar={alCambiar}
            titulo="Configuración de la página"
            subtitulo="Cómo se llama, dónde vive y cómo se ve al compartirla."
            ancho="sm"
            pie={
                <>
                    <Button variant="ghost" onClick={() => alCambiar(false)}>
                        Cancelar
                    </Button>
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
                        Guardar configuración
                    </Button>
                </>
            }
        >
            <form
                className="grid gap-5"
                onSubmit={(e) => {
                    e.preventDefault();
                    guardar();
                }}
            >
                <Campo etiqueta="Título" error={form.errors.titulo} requerido>
                    {(props) => (
                        <input
                            {...props}
                            value={form.data.titulo}
                            maxLength={120}
                            onChange={(e) =>
                                form.setData('titulo', e.target.value)
                            }
                            className={claseControl}
                        />
                    )}
                </Campo>

                {!pagina.es_inicio && (
                    <Campo
                        etiqueta="Dirección"
                        ayuda="Minúsculas, números y guiones."
                        error={form.errors.slug}
                        requerido
                    >
                        {(props) => (
                            <div className="flex items-center rounded-md border border-input bg-muted/40 shadow-xs focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/20">
                                <span className="pl-3 font-mono text-[13px] text-muted-foreground">
                                    /p/
                                </span>
                                <input
                                    {...props}
                                    value={form.data.slug}
                                    maxLength={80}
                                    onChange={(e) =>
                                        form.setData(
                                            'slug',
                                            e.target.value
                                                .toLowerCase()
                                                .replace(/[^a-z0-9-]/g, '-'),
                                        )
                                    }
                                    className="h-9 min-w-0 flex-1 bg-transparent px-1 font-mono text-[13px] outline-none"
                                />
                            </div>
                        )}
                    </Campo>
                )}

                <Campo
                    etiqueta="Descripción para buscadores"
                    ayuda={`${descripcion.length}/160 recomendados.`}
                    error={form.errors.descripcion_seo}
                >
                    {(props) => (
                        <textarea
                            {...props}
                            rows={3}
                            maxLength={300}
                            value={form.data.descripcion_seo}
                            onChange={(e) =>
                                form.setData('descripcion_seo', e.target.value)
                            }
                            className={cn(claseControl, 'h-auto py-2')}
                        />
                    )}
                </Campo>

                <div className="grid gap-1.5">
                    <span className="text-[13px] font-medium">
                        Así se verá en Google
                    </span>
                    <div className="rounded-xl border border-border bg-surface p-4">
                        <p className="truncate text-xs text-muted-foreground">
                            aulora.mx{direccion}
                        </p>
                        <p className="mt-0.5 truncate text-[17px] text-lago-500">
                            {form.data.titulo || 'Título de la página'} · Aulora
                        </p>
                        <p className="mt-1 line-clamp-2 text-[13px] text-muted-foreground">
                            {descripcion ||
                                'Escribe una descripción breve: qué encuentra aquí un director o administrador escolar.'}
                        </p>
                    </div>
                </div>

                <div className="grid gap-1.5">
                    <span className="text-[13px] font-medium">
                        Imagen al compartir
                    </span>
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setMedios(true)}
                            className="grid aspect-[1200/630] w-40 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-muted text-muted-foreground hover:border-border-strong"
                            aria-label="Elegir imagen al compartir"
                        >
                            {form.data.imagen_social ? (
                                <img
                                    src={form.data.imagen_social}
                                    alt=""
                                    className="size-full object-cover"
                                />
                            ) : (
                                <ImageIcon
                                    className="size-5"
                                    aria-hidden="true"
                                />
                            )}
                        </button>
                        <div className="grid gap-1 text-xs text-muted-foreground">
                            <span>1200 × 630 px recomendados.</span>
                            {form.data.imagen_social && (
                                <button
                                    type="button"
                                    className="flex items-center gap-1 justify-self-start font-medium text-foreground hover:underline"
                                    onClick={() =>
                                        form.setData('imagen_social', '')
                                    }
                                >
                                    <X
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />{' '}
                                    Quitar
                                </button>
                            )}
                        </div>
                    </div>
                    {form.errors.imagen_social && (
                        <p className="text-xs font-medium text-danger">
                            {form.errors.imagen_social}
                        </p>
                    )}
                </div>

                <Interruptor
                    etiqueta="Mostrar en el menú del sitio"
                    ayuda="Solo aparece cuando la página está publicada."
                    valor={form.data.en_menu}
                    alCambiar={(v) => form.setData('en_menu', v)}
                />
            </form>

            <SelectorMedios
                abierto={medios}
                alCambiar={setMedios}
                actual={form.data.imagen_social}
                alElegir={(m) => form.setData('imagen_social', m.url)}
            />
        </PanelLateral>
    );
}
