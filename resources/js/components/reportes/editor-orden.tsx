import { ArrowDownAZ, ArrowUpZA, Plus, X } from 'lucide-react';
import type { Opcion } from '@/components/sistema/selector';
import { Selector } from '@/components/sistema/selector';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { CampoCatalogo, OrdenDefinicion } from './tipos';
import { nuevoId } from './tipos';

/**
 * Orden multi-criterio (hasta tres), agrupación con subtotales y fila de totales.
 */
export function EditorOrden({
    campos,
    orden,
    agrupar,
    totales,
    maximo,
    alCambiarOrden,
    alCambiarAgrupar,
    alCambiarTotales,
}: {
    campos: CampoCatalogo[];
    orden: OrdenDefinicion[];
    agrupar: string | null;
    totales: boolean;
    maximo: number;
    alCambiarOrden: (orden: OrdenDefinicion[]) => void;
    alCambiarAgrupar: (campo: string | null) => void;
    alCambiarTotales: (valor: boolean) => void;
}) {
    const opciones: Opcion[] = campos.map((c) => ({
        valor: c.clave,
        etiqueta: c.etiqueta,
        grupo: c.grupo,
    }));
    const agrupables: Opcion[] = [
        { valor: '', etiqueta: 'Sin agrupar' },
        ...campos
            .filter((c) =>
                ['catalogo', 'texto', 'mes', 'fecha'].includes(c.tipo),
            )
            .map((c) => ({
                valor: c.clave,
                etiqueta: c.etiqueta,
                grupo: c.grupo,
            })),
    ];
    const cambiar = (id: string, cambios: Partial<OrdenDefinicion>) =>
        alCambiarOrden(
            orden.map((o) => (o.id === id ? { ...o, ...cambios } : o)),
        );

    return (
        <div className="space-y-5">
            <div className="space-y-2">
                <p className="text-sm font-medium">Ordenar por</p>
                {orden.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                        En el orden en que se registraron.
                    </p>
                )}
                <ol className="space-y-2">
                    {orden.map((criterio, i) => (
                        <li
                            key={criterio.id}
                            className="flex items-center gap-2"
                        >
                            <span className="w-14 shrink-0 text-xs text-muted-foreground">
                                {i === 0 ? 'Primero' : 'Luego'}
                            </span>
                            <Selector
                                aria-label={`Criterio de orden ${i + 1}`}
                                className="min-w-0 flex-1"
                                opciones={opciones}
                                valor={criterio.campo}
                                alCambiar={(v) =>
                                    v &&
                                    cambiar(criterio.id, { campo: String(v) })
                                }
                            />
                            <div
                                role="group"
                                aria-label="Dirección"
                                className="flex shrink-0 rounded-md border border-input p-0.5"
                            >
                                {(['asc', 'desc'] as const).map((direccion) => {
                                    const Icono =
                                        direccion === 'asc'
                                            ? ArrowDownAZ
                                            : ArrowUpZA;

                                    return (
                                        <button
                                            key={direccion}
                                            type="button"
                                            aria-pressed={
                                                criterio.direccion === direccion
                                            }
                                            aria-label={
                                                direccion === 'asc'
                                                    ? 'Ascendente'
                                                    : 'Descendente'
                                            }
                                            title={
                                                direccion === 'asc'
                                                    ? 'Ascendente (A→Z, menor a mayor)'
                                                    : 'Descendente (Z→A, mayor a menor)'
                                            }
                                            onClick={() =>
                                                cambiar(criterio.id, {
                                                    direccion,
                                                })
                                            }
                                            className={cn(
                                                'grid size-8 place-items-center rounded-[5px] text-muted-foreground transition-colors',
                                                criterio.direccion ===
                                                    direccion &&
                                                    'bg-secondary text-secondary-foreground',
                                            )}
                                        >
                                            <Icono
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        </button>
                                    );
                                })}
                            </div>
                            <button
                                type="button"
                                onClick={() =>
                                    alCambiarOrden(
                                        orden.filter(
                                            (o) => o.id !== criterio.id,
                                        ),
                                    )
                                }
                                aria-label="Quitar criterio"
                                className="grid size-9 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-danger-soft hover:text-danger"
                            >
                                <X className="size-4" aria-hidden="true" />
                            </button>
                        </li>
                    ))}
                </ol>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={orden.length >= maximo || campos.length === 0}
                    onClick={() =>
                        alCambiarOrden([
                            ...orden,
                            {
                                id: nuevoId(),
                                campo: campos[0].clave,
                                direccion: 'asc',
                            },
                        ])
                    }
                >
                    <Plus aria-hidden="true" />
                    Agregar criterio
                </Button>
            </div>

            <div className="space-y-1.5">
                <label
                    className="text-sm font-medium"
                    htmlFor="reporte-agrupar"
                >
                    Agrupar por
                </label>
                <Selector
                    id="reporte-agrupar"
                    opciones={agrupables}
                    valor={agrupar ?? ''}
                    alCambiar={(v) => alCambiarAgrupar(v ? String(v) : null)}
                />
                <p className="text-xs text-muted-foreground">
                    Cada grupo lleva su encabezado, conteo y subtotales de las
                    columnas numéricas.
                </p>
            </div>

            <label className="flex cursor-pointer items-start gap-3">
                <input
                    type="checkbox"
                    checked={totales}
                    onChange={(e) => alCambiarTotales(e.target.checked)}
                    className="mt-0.5 size-4 accent-primary"
                />
                <span>
                    <span className="block text-sm font-medium">
                        Fila de totales
                    </span>
                    <span className="block text-xs text-muted-foreground">
                        Suma dinero y números; promedia porcentajes.
                    </span>
                </span>
            </label>
        </div>
    );
}
