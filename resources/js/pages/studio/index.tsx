import { Link, router, useForm } from '@inertiajs/react';
import {
    Copy,
    ExternalLink,
    Home,
    Images,
    LoaderCircle,
    MoreHorizontal,
    PencilRuler,
    Plus,
    Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Campo, claseControl } from '@/components/sistema/campo';
import { Confirmar } from '@/components/sistema/confirmar';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado } from '@/components/sistema/estado';
import { PanelLateral } from '@/components/sistema/panel-lateral';
import type { ColumnDef } from '@/components/sistema/tabla-datos';
import { TablaDatos } from '@/components/sistema/tabla-datos';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatoFechaHora, formatoRelativo } from '@/lib/formato';
import { index as medios } from '@/routes/studio/medios';
import { destroy, duplicar, editor, store } from '@/routes/studio/paginas';

type Pagina = {
    id: number;
    titulo: string;
    slug: string;
    url: string;
    es_inicio: boolean;
    estado: 'borrador' | 'publicada';
    en_menu: boolean;
    cambios_sin_publicar: boolean;
    bloques: number;
    publicada_en: string | null;
    actualizada_en: string | null;
    editor: string | null;
};

function EstadoPagina({ pagina }: { pagina: Pagina }) {
    if (pagina.estado !== 'publicada') {
        return <Estado tono="neutro">Borrador</Estado>;
    }

    return pagina.cambios_sin_publicar ? (
        <Estado tono="aviso">Cambios sin publicar</Estado>
    ) : (
        <Estado tono="exito">Publicada</Estado>
    );
}

export default function StudioIndex({
    paginas,
    total_medios,
}: {
    paginas: Pagina[];
    total_medios: number;
}) {
    const [nueva, setNueva] = useState(false);
    const [eliminar, setEliminar] = useState<Pagina | null>(null);
    const [eliminando, setEliminando] = useState(false);
    const form = useForm({ titulo: '', slug: '' });

    const columnas = useMemo<ColumnDef<Pagina>[]>(
        () => [
            {
                id: 'titulo',
                header: 'Página',
                accessorKey: 'titulo',
                meta: { etiqueta: 'Página' },
                cell: ({ row: { original: p } }) => (
                    <div className="flex min-w-0 items-center gap-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-secondary text-secondary-foreground">
                            {p.es_inicio ? (
                                <Home className="size-4" aria-hidden="true" />
                            ) : (
                                <PencilRuler
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            )}
                        </span>
                        <div className="min-w-0">
                            <Link
                                href={editor.url(p.id)}
                                className="block truncate font-medium hover:underline"
                            >
                                {p.titulo}
                            </Link>
                            <span className="block truncate font-mono text-xs text-muted-foreground">
                                {p.url}
                            </span>
                        </div>
                    </div>
                ),
            },
            {
                id: 'estado',
                header: 'Estado',
                accessorFn: (p) =>
                    p.estado === 'publicada'
                        ? p.cambios_sin_publicar
                            ? 1
                            : 2
                        : 0,
                meta: { etiqueta: 'Estado' },
                cell: ({ row: { original: p } }) => <EstadoPagina pagina={p} />,
            },
            {
                id: 'menu',
                header: 'En menú',
                accessorFn: (p) => (p.en_menu ? 1 : 0),
                meta: { etiqueta: 'En el menú' },
                cell: ({ row: { original: p } }) => (
                    <span className="text-[13px] text-muted-foreground">
                        {p.en_menu ? 'Sí' : 'No'}
                    </span>
                ),
            },
            {
                id: 'bloques',
                header: 'Bloques',
                accessorKey: 'bloques',
                meta: { etiqueta: 'Bloques', numerica: true },
                cell: ({ row: { original: p } }) => (
                    <span className="cifras text-[13px]">
                        {p.bloques === 0 && p.es_inicio
                            ? 'Predeterminado'
                            : p.bloques}
                    </span>
                ),
            },
            {
                id: 'actualizada',
                header: 'Última edición',
                accessorFn: (p) => p.actualizada_en ?? '',
                meta: { etiqueta: 'Última edición' },
                cell: ({ row: { original: p } }) => (
                    <span
                        className="text-[13px] text-muted-foreground"
                        title={
                            p.actualizada_en
                                ? formatoFechaHora(p.actualizada_en)
                                : undefined
                        }
                    >
                        {p.actualizada_en
                            ? formatoRelativo(p.actualizada_en)
                            : 'Nunca'}
                        {p.editor ? `, ${p.editor}` : ''}
                    </span>
                ),
            },
            {
                id: 'acciones',
                header: () => <span className="sr-only">Acciones</span>,
                enableSorting: false,
                enableHiding: false,
                meta: { className: 'w-40', fija: true },
                cell: ({ row: { original: p } }) => (
                    <div
                        className="flex items-center justify-end gap-1"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <Button asChild size="sm" variant="outline">
                            <Link href={editor.url(p.id)}>Editar</Link>
                        </Button>
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                                aria-label={`Acciones para ${p.titulo}`}
                            >
                                <MoreHorizontal
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52">
                                {p.estado === 'publicada' && (
                                    <DropdownMenuItem asChild>
                                        <a
                                            href={p.url}
                                            target="_blank"
                                            rel="noopener"
                                        >
                                            <ExternalLink aria-hidden="true" />{' '}
                                            Ver en el sitio
                                        </a>
                                    </DropdownMenuItem>
                                )}
                                <DropdownMenuItem
                                    onSelect={() =>
                                        router.post(duplicar.url(p.id))
                                    }
                                >
                                    <Copy aria-hidden="true" /> Duplicar
                                </DropdownMenuItem>
                                {!p.es_inicio && (
                                    <>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                            variant="destructive"
                                            onSelect={() => setEliminar(p)}
                                        >
                                            <Trash2 aria-hidden="true" />{' '}
                                            Eliminar
                                        </DropdownMenuItem>
                                    </>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                ),
            },
        ],
        [],
    );

    const crear = () => {
        form.post(store.url(), { onSuccess: () => form.reset() });
    };

    return (
        <>
            <EncabezadoPagina
                titulo="Studio del sitio"
                descripcion="Edita la página comercial de Aulora con bloques, imágenes y animaciones. Los cambios se ven en el sitio al publicar."
                migas={[
                    { titulo: 'Plataforma', href: '/plataforma' },
                    { titulo: 'Studio del sitio' },
                ]}
                acciones={
                    <>
                        <Button asChild variant="outline">
                            <Link href={medios.url()}>
                                <Images aria-hidden="true" />
                                Imágenes
                                <span className="cifras text-muted-foreground">
                                    {total_medios}
                                </span>
                            </Link>
                        </Button>
                        <Button onClick={() => setNueva(true)}>
                            <Plus aria-hidden="true" />
                            Nueva página
                        </Button>
                    </>
                }
            />

            <TablaDatos
                className="mt-6"
                columnas={columnas}
                datos={paginas}
                idFila={(p) => String(p.id)}
                alSeleccionarFila={(p) => router.visit(editor.url(p.id))}
                columnasConfigurables={false}
                visibilidadInicial={{ menu: false, bloques: false }}
            />

            <PanelLateral
                abierto={nueva}
                alCambiar={setNueva}
                titulo="Nueva página"
                subtitulo="Se crea como borrador. Podrás agregar bloques en el editor."
                ancho="sm"
                pie={
                    <>
                        <Button variant="ghost" onClick={() => setNueva(false)}>
                            Cancelar
                        </Button>
                        <Button onClick={crear} disabled={form.processing}>
                            {form.processing && (
                                <LoaderCircle
                                    className="animate-spin"
                                    aria-hidden="true"
                                />
                            )}
                            Crear página
                        </Button>
                    </>
                }
            >
                <form
                    className="grid gap-4"
                    onSubmit={(e) => {
                        e.preventDefault();
                        crear();
                    }}
                >
                    <Campo
                        etiqueta="Título"
                        error={form.errors.titulo}
                        requerido
                    >
                        {(props) => (
                            <input
                                {...props}
                                autoFocus
                                value={form.data.titulo}
                                maxLength={120}
                                onChange={(e) =>
                                    form.setData('titulo', e.target.value)
                                }
                                placeholder="Ej. Precios"
                                className={claseControl}
                            />
                        )}
                    </Campo>
                    <Campo
                        etiqueta="Dirección"
                        ayuda="Si la dejas vacía, se genera a partir del título."
                        error={form.errors.slug}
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
                                    placeholder="precios"
                                    className="h-9 min-w-0 flex-1 bg-transparent px-1 font-mono text-[13px] outline-none"
                                />
                            </div>
                        )}
                    </Campo>
                </form>
            </PanelLateral>

            <Confirmar
                abierto={eliminar !== null}
                alCambiar={(v) => !v && setEliminar(null)}
                titulo={`Eliminar «${eliminar?.titulo ?? ''}»`}
                descripcion="La página y su historial se eliminan. Si está publicada, dejará de verse en el sitio."
                accion="Eliminar página"
                peligro
                procesando={eliminando}
                alConfirmar={() =>
                    eliminar &&
                    router.delete(destroy.url(eliminar.id), {
                        onStart: () => setEliminando(true),
                        onFinish: () => setEliminando(false),
                        onSuccess: () => setEliminar(null),
                    })
                }
            />
        </>
    );
}
