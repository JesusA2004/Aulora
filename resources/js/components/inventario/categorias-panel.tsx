import { router } from '@inertiajs/react';
import { Check, Pencil, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { claseControl } from '@/components/sistema/campo';
import { Confirmar } from '@/components/sistema/confirmar';
import { PanelLateral } from '@/components/sistema/panel-lateral';
import { cn } from '@/lib/utils';
import { urlsInventario } from './panel-producto';
import type { CategoriaInventario } from './panel-producto';

/** Alta, renombre y baja de categorías de productos. */
export function CategoriasPanel({
    abierto,
    alCambiar,
    categorias,
}: {
    abierto: boolean;
    alCambiar: (v: boolean) => void;
    categorias: CategoriaInventario[];
}) {
    const [nueva, setNueva] = useState('');
    const [editando, setEditando] = useState<{
        id: number;
        nombre: string;
    } | null>(null);
    const [eliminar, setEliminar] = useState<CategoriaInventario | null>(null);
    const [error, setError] = useState<string>();

    const crear = () => {
        router.post(
            urlsInventario.categorias,
            { nombre: nueva.trim() },
            {
                preserveScroll: true,
                onSuccess: () => setNueva(''),
                onError: (e) => setError(e.nombre),
            },
        );
    };

    return (
        <PanelLateral
            abierto={abierto}
            alCambiar={alCambiar}
            titulo="Categorías"
            subtitulo="Agrupan los productos en el catálogo de caja."
            ancho="sm"
        >
            <form
                className="flex gap-2"
                onSubmit={(e) => {
                    e.preventDefault();
                    crear();
                }}
            >
                <input
                    aria-label="Nueva categoría"
                    placeholder="Nueva categoría"
                    className={claseControl}
                    value={nueva}
                    onChange={(e) => setNueva(e.target.value)}
                    maxLength={80}
                />
                <button
                    type="submit"
                    disabled={nueva.trim() === ''}
                    className="h-9 shrink-0 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                >
                    Agregar
                </button>
            </form>
            {error && <p className="mt-1.5 text-[13px] text-danger">{error}</p>}

            <ul className="mt-4 divide-y divide-border">
                {categorias.map((c) => (
                    <li
                        key={c.id}
                        className="flex min-h-12 items-center gap-2 py-1.5"
                    >
                        {editando?.id === c.id ? (
                            <form
                                className="flex flex-1 gap-1"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    router.put(
                                        urlsInventario.categoria(c.id),
                                        { nombre: editando.nombre.trim() },
                                        {
                                            preserveScroll: true,
                                            onSuccess: () => setEditando(null),
                                        },
                                    );
                                }}
                            >
                                <input
                                    aria-label="Nombre"
                                    autoFocus
                                    className={claseControl}
                                    value={editando.nombre}
                                    onChange={(e) =>
                                        setEditando({
                                            ...editando,
                                            nombre: e.target.value,
                                        })
                                    }
                                    maxLength={80}
                                />
                                <button
                                    type="submit"
                                    className="grid size-9 place-items-center rounded-md hover:bg-accent"
                                    aria-label="Guardar"
                                >
                                    <Check
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setEditando(null)}
                                    className="grid size-9 place-items-center rounded-md hover:bg-accent"
                                    aria-label="Cancelar"
                                >
                                    <X className="size-4" aria-hidden="true" />
                                </button>
                            </form>
                        ) : (
                            <>
                                <span className="flex-1 text-sm">
                                    {c.nombre}{' '}
                                    <span className="text-muted-foreground">
                                        · {c.productos}
                                    </span>
                                </span>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setEditando({
                                            id: c.id,
                                            nombre: c.nombre,
                                        })
                                    }
                                    className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-accent"
                                    aria-label={`Renombrar ${c.nombre}`}
                                >
                                    <Pencil
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setEliminar(c)}
                                    className={cn(
                                        'grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-danger',
                                    )}
                                    aria-label={`Eliminar ${c.nombre}`}
                                >
                                    <Trash2
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                </button>
                            </>
                        )}
                    </li>
                ))}
            </ul>

            <Confirmar
                abierto={eliminar !== null}
                alCambiar={(v) => !v && setEliminar(null)}
                titulo={`¿Eliminar la categoría «${eliminar?.nombre ?? ''}»?`}
                descripcion={
                    eliminar && eliminar.productos > 0
                        ? `Sus ${eliminar.productos} productos quedarán sin categoría.`
                        : 'No tiene productos.'
                }
                accion="Eliminar categoría"
                peligro
                alConfirmar={() =>
                    eliminar &&
                    router.delete(urlsInventario.categoria(eliminar.id), {
                        preserveScroll: true,
                        onSuccess: () => setEliminar(null),
                    })
                }
            />
        </PanelLateral>
    );
}
