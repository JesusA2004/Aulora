import { Package, Plus, Printer, Tags } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CategoriasPanel } from '@/components/inventario/categorias-panel';
import { cambiarFiltros } from '@/components/inventario/filtros';
import {
    DetalleProducto,
    existenciaEstado,
    FormularioProducto,
    urlsInventario,
} from '@/components/inventario/panel-producto';
import type {
    CategoriaInventario,
    ProductoInventario,
} from '@/components/inventario/panel-producto';
import {
    BusquedaServidor,
    FiltroSegmentado,
} from '@/components/sistema/busqueda';
import { Indicador } from '@/components/sistema/cifra';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Paginacion } from '@/components/sistema/paginacion';
import { Selector } from '@/components/sistema/selector';
import type { ColumnDef } from '@/components/sistema/tabla-datos';
import { TablaDatos } from '@/components/sistema/tabla-datos';
import { Vacio } from '@/components/sistema/vacio';
import { formatoMoneda } from '@/lib/formato';
import { usePermisos } from '@/lib/permisos';
import type { Paginado } from '@/types/ui';

type Props = {
    productos: Paginado<ProductoInventario>;
    filtros: {
        buscar: string;
        categoria: string;
        stock: string;
        estado: 'activos' | 'inactivos';
    };
    categorias: CategoriaInventario[];
    resumen: {
        productos: number;
        stock_bajo: number;
        agotados: number;
        valor: number;
    };
};

export default function Inventario({
    productos,
    filtros,
    categorias,
    resumen,
}: Props) {
    const { puede } = usePermisos();
    const gestionar = puede('inventario.gestionar');
    const [detalleId, setDetalleId] = useState<number | null>(null);
    const [formulario, setFormulario] = useState<{
        abierto: boolean;
        producto: ProductoInventario | null;
    }>({ abierto: false, producto: null });
    const [categoriasAbierto, setCategoriasAbierto] = useState(false);
    const detalle = productos.data.find((p) => p.id === detalleId) ?? null;
    const hayFiltros =
        filtros.buscar !== '' ||
        filtros.categoria !== '' ||
        filtros.stock !== '' ||
        filtros.estado !== 'activos';

    const columnas = useMemo<ColumnDef<ProductoInventario>[]>(
        () => [
            {
                id: 'nombre',
                header: 'Producto',
                enableSorting: false,
                meta: { fija: true },
                cell: ({ row: { original: p } }) => (
                    <span className="block min-w-0">
                        <span className="block font-medium">{p.nombre}</span>
                        <span className="block font-mono text-[12px] text-muted-foreground">
                            {p.sku ?? p.codigo}
                        </span>
                    </span>
                ),
            },
            {
                id: 'categoria',
                header: 'Categoría',
                enableSorting: false,
                meta: { etiqueta: 'Categoría' },
                cell: ({ row: { original: p } }) => (
                    <span className="text-[13px]">{p.categoria ?? '—'}</span>
                ),
            },
            {
                id: 'precio',
                header: 'Precio',
                enableSorting: false,
                meta: { numerica: true, etiqueta: 'Precio' },
                cell: ({ row: { original: p } }) => formatoMoneda(p.precio),
            },
            {
                id: 'costo',
                header: 'Costo',
                enableSorting: false,
                meta: { numerica: true, etiqueta: 'Costo' },
                cell: ({ row: { original: p } }) => formatoMoneda(p.costo),
            },
            {
                id: 'existencia',
                header: 'Existencia',
                enableSorting: false,
                meta: { etiqueta: 'Existencia' },
                cell: ({ row: { original: p } }) => existenciaEstado(p),
            },
            {
                id: 'minimo',
                header: 'Mínimo',
                enableSorting: false,
                meta: { numerica: true, etiqueta: 'Existencia mínima' },
                cell: ({ row: { original: p } }) =>
                    p.controla_inventario ? p.existencia_minima : '—',
            },
        ],
        [],
    );

    return (
        <>
            <EncabezadoPagina
                titulo="Inventario"
                descripcion="Uniformes, papelería y libros que se venden en caja. Cada entrada, venta y ajuste queda en el kardex."
                acciones={
                    <>
                        <a
                            href={`/inventario/etiquetas${window.location.search}`}
                            target="_blank"
                            rel="noopener"
                            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-sm font-medium hover:bg-accent"
                        >
                            <Printer className="size-4" aria-hidden="true" />{' '}
                            Etiquetas QR
                        </a>
                        {gestionar && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => setCategoriasAbierto(true)}
                                    className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-sm font-medium hover:bg-accent"
                                >
                                    <Tags
                                        className="size-4"
                                        aria-hidden="true"
                                    />{' '}
                                    Categorías
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setFormulario({
                                            abierto: true,
                                            producto: null,
                                        })
                                    }
                                    className="inline-flex h-10 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                                >
                                    <Plus
                                        className="size-4"
                                        aria-hidden="true"
                                    />{' '}
                                    Nuevo producto
                                </button>
                            </>
                        )}
                    </>
                }
            />

            <div className="mb-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
                <Indicador
                    etiqueta="Productos a la venta"
                    valor={resumen.productos}
                />
                <button
                    type="button"
                    className="self-start text-left"
                    onClick={() => cambiarFiltros({ stock: 'bajo' })}
                >
                    <Indicador
                        etiqueta="Con stock bajo"
                        valor={resumen.stock_bajo}
                        contexto={
                            resumen.stock_bajo > 0
                                ? 'Ver cuáles'
                                : 'Todo en orden'
                        }
                    />
                </button>
                <button
                    type="button"
                    className="self-start text-left"
                    onClick={() => cambiarFiltros({ stock: 'agotado' })}
                >
                    <Indicador
                        etiqueta="Agotados"
                        valor={resumen.agotados}
                        contexto={
                            resumen.agotados > 0 ? 'Ver cuáles' : 'Ninguno'
                        }
                    />
                </button>
                <Indicador
                    etiqueta="Valor del inventario"
                    valor={resumen.valor}
                    formato="moneda"
                    contexto="A costo (o precio si no hay costo)"
                />
            </div>

            <TablaDatos
                columnas={columnas}
                datos={productos.data}
                idFila={(p) => String(p.id)}
                alSeleccionarFila={(p) => setDetalleId(p.id)}
                filaActiva={detalleId ? String(detalleId) : null}
                claveAlmacen="inventario-productos"
                visibilidadInicial={{ costo: false }}
                seleccionable
                accionesMasivas={(filas, limpiar) => (
                    <a
                        href={urlsInventario.etiquetas(filas.map((f) => f.id))}
                        target="_blank"
                        rel="noopener"
                        onClick={() => window.setTimeout(limpiar, 300)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-medium hover:bg-white/10"
                    >
                        <Printer className="size-4" aria-hidden="true" />{' '}
                        Imprimir etiquetas
                    </a>
                )}
                herramientas={
                    <>
                        <BusquedaServidor
                            valorInicial={filtros.buscar}
                            marcador="Nombre, SKU o código…"
                        />
                        <Selector
                            aria-label="Filtrar por categoría"
                            className="w-48"
                            marcador="Todas las categorías"
                            opciones={[
                                { valor: '', etiqueta: 'Todas las categorías' },
                                ...categorias.map((c) => ({
                                    valor: String(c.id),
                                    etiqueta: c.nombre,
                                })),
                                { valor: 'sin', etiqueta: 'Sin categoría' },
                            ]}
                            valor={filtros.categoria}
                            alCambiar={(v) =>
                                cambiarFiltros({
                                    categoria: v ? String(v) : null,
                                })
                            }
                        />
                        <FiltroSegmentado
                            parametro="stock"
                            valor={filtros.stock}
                            opciones={[
                                { valor: '', etiqueta: 'Todo' },
                                { valor: 'bajo', etiqueta: 'Stock bajo' },
                                { valor: 'agotado', etiqueta: 'Agotados' },
                            ]}
                        />
                        <FiltroSegmentado
                            parametro="estado"
                            valor={
                                filtros.estado === 'activos' ? '' : 'inactivos'
                            }
                            opciones={[
                                { valor: '', etiqueta: 'Disponibles' },
                                {
                                    valor: 'inactivos',
                                    etiqueta: 'No disponibles',
                                },
                            ]}
                        />
                    </>
                }
                vacio={
                    <Vacio
                        icono={Package}
                        titulo={
                            hayFiltros
                                ? 'Ningún producto coincide'
                                : 'Todavía no hay productos'
                        }
                        descripcion={
                            hayFiltros
                                ? 'Quita filtros o busca con otro nombre.'
                                : 'Da de alta uniformes, papelería y libros para venderlos en caja.'
                        }
                        accion={
                            !hayFiltros && gestionar ? (
                                <button
                                    type="button"
                                    onClick={() =>
                                        setFormulario({
                                            abierto: true,
                                            producto: null,
                                        })
                                    }
                                    className="inline-flex h-10 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground"
                                >
                                    <Plus
                                        className="size-4"
                                        aria-hidden="true"
                                    />{' '}
                                    Nuevo producto
                                </button>
                            ) : undefined
                        }
                    />
                }
            />
            <Paginacion pagina={productos} />

            <DetalleProducto
                producto={detalle}
                alCambiar={(v) => !v && setDetalleId(null)}
                puedeGestionar={gestionar}
                alEditar={(p) => {
                    setDetalleId(null);
                    setFormulario({ abierto: true, producto: p });
                }}
            />
            <FormularioProducto
                producto={formulario.producto}
                categorias={categorias}
                abierto={formulario.abierto}
                alCambiar={(v) => setFormulario((f) => ({ ...f, abierto: v }))}
            />
            {gestionar && (
                <CategoriasPanel
                    abierto={categoriasAbierto}
                    alCambiar={setCategoriasAbierto}
                    categorias={categorias}
                />
            )}
        </>
    );
}
