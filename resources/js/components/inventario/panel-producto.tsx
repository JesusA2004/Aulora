import { router, useForm } from '@inertiajs/react';
import {
    LoaderCircle,
    PackagePlus,
    Printer,
    SlidersHorizontal,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { peticion } from '@/components/caja/api';
import { Campo, claseControl } from '@/components/sistema/campo';
import { CampoCantidad, CampoMoneda } from '@/components/sistema/campo-numero';
import { Estado } from '@/components/sistema/estado';
import { ListaDatos, PanelLateral } from '@/components/sistema/panel-lateral';
import { Selector } from '@/components/sistema/selector';
import { formatoFechaHora, formatoMoneda } from '@/lib/formato';
import { cn } from '@/lib/utils';

export type ProductoInventario = {
    id: number;
    nombre: string;
    sku: string | null;
    codigo: string;
    descripcion: string | null;
    categoria_producto_id: number | null;
    categoria: string | null;
    precio: string;
    costo: string | null;
    existencia: number;
    existencia_minima: number;
    controla_inventario: boolean;
    activo: boolean;
    stock_bajo: boolean;
};

export type CategoriaInventario = {
    id: number;
    nombre: string;
    productos: number;
};

type Movimiento = {
    id: number;
    tipo: string;
    tipo_etiqueta: string;
    cantidad: number;
    existencia_resultante: number;
    costo_unitario: string | null;
    motivo: string | null;
    venta: string | null;
    usuario: string | null;
    fecha: string | null;
};

export const urlsInventario = {
    inicio: '/inventario',
    productos: '/inventario/productos',
    producto: (id: number) => `/inventario/productos/${id}`,
    kardex: (id: number) => `/inventario/productos/${id}/kardex`,
    entrada: (id: number) => `/inventario/productos/${id}/entradas`,
    ajuste: (id: number) => `/inventario/productos/${id}/ajustes`,
    etiquetas: (ids: number[], copias = 1) =>
        `/inventario/etiquetas?productos=${ids.join(',')}&copias=${copias}`,
    categorias: '/inventario/categorias',
    categoria: (id: number) => `/inventario/categorias/${id}`,
};

export function existenciaEstado(
    p: Pick<
        ProductoInventario,
        'controla_inventario' | 'existencia' | 'stock_bajo'
    >,
) {
    if (!p.controla_inventario) {
        return (
            <span className="text-[13px] text-muted-foreground">
                Sin control
            </span>
        );
    }

    return (
        <Estado
            tono={
                p.existencia <= 0
                    ? 'peligro'
                    : p.stock_bajo
                      ? 'aviso'
                      : 'neutro'
            }
        >
            {p.existencia <= 0
                ? 'Agotado'
                : p.stock_bajo
                  ? `${p.existencia} · stock bajo`
                  : p.existencia}
        </Estado>
    );
}

/** Alta y edición de un producto. */
export function FormularioProducto({
    producto,
    categorias,
    abierto,
    alCambiar,
}: {
    producto: ProductoInventario | null;
    categorias: CategoriaInventario[];
    abierto: boolean;
    alCambiar: (v: boolean) => void;
}) {
    const nuevo = producto === null;
    const form = useForm({
        nombre: '',
        categoria_producto_id: null as number | null,
        sku: '',
        codigo: '',
        descripcion: '',
        precio: null as number | null,
        costo: null as number | null,
        existencia_inicial: null as number | null,
        existencia_minima: 0 as number | null,
        controla_inventario: true,
        activo: true,
    });

    useEffect(() => {
        if (!abierto) {
            return;
        }

        form.clearErrors();
        form.setData({
            nombre: producto?.nombre ?? '',
            categoria_producto_id: producto?.categoria_producto_id ?? null,
            sku: producto?.sku ?? '',
            codigo: producto?.codigo ?? '',
            descripcion: producto?.descripcion ?? '',
            precio: producto ? Number(producto.precio) : null,
            costo: producto?.costo ? Number(producto.costo) : null,
            existencia_inicial: null,
            existencia_minima: producto?.existencia_minima ?? 0,
            controla_inventario: producto?.controla_inventario ?? true,
            activo: producto?.activo ?? true,
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [abierto, producto?.id]);

    const guardar = () => {
        form.transform((d) => {
            const { existencia_inicial, ...resto } = d;

            return {
                ...resto,
                ...(nuevo
                    ? { existencia_inicial: existencia_inicial ?? 0 }
                    : {}),
                precio: d.precio?.toFixed(2) ?? '',
                costo: d.costo === null ? null : d.costo.toFixed(2),
                existencia_minima: d.existencia_minima ?? 0,
            };
        });

        const opciones = {
            preserveScroll: true,
            onSuccess: () => alCambiar(false),
        };

        if (nuevo) {
            form.post(urlsInventario.productos, opciones);
        } else {
            form.put(urlsInventario.producto(producto.id), opciones);
        }
    };

    return (
        <PanelLateral
            abierto={abierto}
            alCambiar={alCambiar}
            titulo={nuevo ? 'Nuevo producto' : 'Editar producto'}
            subtitulo={
                nuevo
                    ? 'Uniformes, papelería, libros o cualquier artículo que se venda en caja.'
                    : producto.nombre
            }
            pie={
                <div className="flex justify-end gap-2">
                    <button
                        type="button"
                        onClick={() => alCambiar(false)}
                        className="h-10 rounded-md px-4 text-sm font-medium hover:bg-accent"
                    >
                        Cancelar
                    </button>
                    <button
                        type="button"
                        onClick={guardar}
                        disabled={form.processing}
                        className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                    >
                        {form.processing && (
                            <LoaderCircle
                                className="size-4 animate-spin"
                                aria-hidden="true"
                            />
                        )}
                        Guardar producto
                    </button>
                </div>
            }
        >
            <form
                className="grid gap-4 sm:grid-cols-2"
                onSubmit={(e) => {
                    e.preventDefault();
                    guardar();
                }}
            >
                <Campo
                    etiqueta="Nombre"
                    requerido
                    error={form.errors.nombre}
                    className="sm:col-span-2"
                    ayuda="Incluye la talla si cada talla se controla por separado: «Playera deportiva talla 8»."
                >
                    {(p) => (
                        <input
                            {...p}
                            className={claseControl}
                            value={form.data.nombre}
                            onChange={(e) =>
                                form.setData('nombre', e.target.value)
                            }
                            maxLength={140}
                        />
                    )}
                </Campo>
                <Campo
                    etiqueta="Categoría"
                    error={form.errors.categoria_producto_id}
                >
                    {(p) => (
                        <Selector
                            id={p.id}
                            opciones={categorias.map((c) => ({
                                valor: c.id,
                                etiqueta: c.nombre,
                            }))}
                            valor={form.data.categoria_producto_id}
                            alCambiar={(v) =>
                                form.setData(
                                    'categoria_producto_id',
                                    v === null ? null : Number(v),
                                )
                            }
                            marcador="Sin categoría"
                        />
                    )}
                </Campo>
                <Campo
                    etiqueta="SKU"
                    error={form.errors.sku}
                    ayuda="Clave interna (opcional)."
                >
                    {(p) => (
                        <input
                            {...p}
                            className={claseControl}
                            value={form.data.sku}
                            onChange={(e) =>
                                form.setData('sku', e.target.value)
                            }
                            maxLength={40}
                        />
                    )}
                </Campo>
                <Campo
                    etiqueta="Código para escanear"
                    error={form.errors.codigo}
                    className="sm:col-span-2"
                    ayuda="Escanea aquí el código de barras del proveedor. Si lo dejas vacío, se genera uno y su QR se imprime en las etiquetas."
                >
                    {(p) => (
                        <input
                            {...p}
                            className={cn(claseControl, 'font-mono')}
                            value={form.data.codigo}
                            onChange={(e) =>
                                form.setData('codigo', e.target.value)
                            }
                            maxLength={70}
                            autoComplete="off"
                        />
                    )}
                </Campo>
                <Campo
                    etiqueta="Precio de venta"
                    requerido
                    error={form.errors.precio}
                >
                    {(p) => (
                        <CampoMoneda
                            id={p.id}
                            valor={form.data.precio}
                            alCambiar={(v) => form.setData('precio', v)}
                            invalido={!!form.errors.precio}
                        />
                    )}
                </Campo>
                <Campo
                    etiqueta="Costo"
                    error={form.errors.costo}
                    ayuda="Opcional; sirve para valuar el inventario."
                >
                    {(p) => (
                        <CampoMoneda
                            id={p.id}
                            valor={form.data.costo}
                            alCambiar={(v) => form.setData('costo', v)}
                        />
                    )}
                </Campo>
                <label className="flex items-start gap-3 sm:col-span-2">
                    <input
                        type="checkbox"
                        className="mt-1 size-4 accent-[var(--primary)]"
                        checked={form.data.controla_inventario}
                        onChange={(e) =>
                            form.setData(
                                'controla_inventario',
                                e.target.checked,
                            )
                        }
                    />
                    <span className="text-sm">
                        Controlar existencias
                        <span className="block text-[13px] text-muted-foreground">
                            Desactívalo para servicios (credenciales, copias)
                            que no se agotan.
                        </span>
                    </span>
                </label>
                {form.data.controla_inventario && (
                    <>
                        {nuevo && (
                            <Campo
                                etiqueta="Existencia inicial"
                                error={form.errors.existencia_inicial}
                            >
                                {(p) => (
                                    <CampoCantidad
                                        id={p.id}
                                        valor={form.data.existencia_inicial}
                                        alCambiar={(v) =>
                                            form.setData(
                                                'existencia_inicial',
                                                v,
                                            )
                                        }
                                    />
                                )}
                            </Campo>
                        )}
                        <Campo
                            etiqueta="Existencia mínima"
                            error={form.errors.existencia_minima}
                            ayuda="Al llegar a este número se marca stock bajo."
                        >
                            {(p) => (
                                <CampoCantidad
                                    id={p.id}
                                    valor={form.data.existencia_minima}
                                    alCambiar={(v) =>
                                        form.setData('existencia_minima', v)
                                    }
                                />
                            )}
                        </Campo>
                    </>
                )}
                <Campo
                    etiqueta="Descripción"
                    error={form.errors.descripcion}
                    className="sm:col-span-2"
                >
                    {(p) => (
                        <textarea
                            {...p}
                            rows={2}
                            className={cn(claseControl, 'h-auto py-2')}
                            value={form.data.descripcion}
                            onChange={(e) =>
                                form.setData('descripcion', e.target.value)
                            }
                            maxLength={500}
                        />
                    )}
                </Campo>
                {!nuevo && (
                    <label className="flex items-center gap-3 sm:col-span-2">
                        <input
                            type="checkbox"
                            className="size-4 accent-[var(--primary)]"
                            checked={form.data.activo}
                            onChange={(e) =>
                                form.setData('activo', e.target.checked)
                            }
                        />
                        <span className="text-sm">Disponible para venta</span>
                    </label>
                )}
                <button type="submit" className="hidden" />
            </form>
        </PanelLateral>
    );
}

/** Detalle con kardex, entrada de mercancía y ajuste por conteo. */
export function DetalleProducto({
    producto,
    alCambiar,
    puedeGestionar,
    alEditar,
}: {
    producto: ProductoInventario | null;
    alCambiar: (v: boolean) => void;
    puedeGestionar: boolean;
    alEditar: (p: ProductoInventario) => void;
}) {
    const [movimientos, setMovimientos] = useState<Movimiento[] | null>(null);
    const [accion, setAccion] = useState<'entrada' | 'ajuste' | null>(null);
    const [cantidad, setCantidad] = useState<number | null>(null);
    const [costo, setCosto] = useState<number | null>(null);
    const [motivo, setMotivo] = useState('');
    const [errores, setErrores] = useState<Record<string, string>>({});
    const [procesando, setProcesando] = useState(false);

    const cargar = (id: number) => {
        setMovimientos(null);
        peticion<{ movimientos: Movimiento[] }>(urlsInventario.kardex(id))
            .then((r) => setMovimientos(r.movimientos))
            .catch(() => setMovimientos([]));
    };

    useEffect(() => {
        setAccion(null);

        if (producto) {
            cargar(producto.id);
        }
    }, [producto?.id]); // eslint-disable-line react-hooks/exhaustive-deps

    const empezar = (tipo: 'entrada' | 'ajuste') => {
        setAccion(tipo);
        setCantidad(tipo === 'ajuste' ? (producto?.existencia ?? 0) : null);
        setCosto(producto?.costo ? Number(producto.costo) : null);
        setMotivo('');
        setErrores({});
    };

    const registrar = () => {
        if (!producto || !accion) {
            return;
        }

        const url =
            accion === 'entrada'
                ? urlsInventario.entrada(producto.id)
                : urlsInventario.ajuste(producto.id);
        const datos =
            accion === 'entrada'
                ? {
                      cantidad,
                      costo: costo === null ? null : costo.toFixed(2),
                      motivo: motivo.trim() || null,
                  }
                : { existencia: cantidad, motivo: motivo.trim() };

        router.post(url, datos, {
            preserveScroll: true,
            only: ['productos', 'resumen'],
            onStart: () => setProcesando(true),
            onFinish: () => setProcesando(false),
            onError: (e) => setErrores(e as Record<string, string>),
            onSuccess: () => {
                setAccion(null);
                cargar(producto.id);
            },
        });
    };

    return (
        <PanelLateral
            abierto={producto !== null}
            alCambiar={alCambiar}
            ancho="lg"
            titulo={producto?.nombre ?? ''}
            subtitulo={
                producto
                    ? [
                          producto.categoria ?? 'Sin categoría',
                          producto.sku ? `SKU ${producto.sku}` : null,
                      ]
                          .filter(Boolean)
                          .join(' · ')
                    : undefined
            }
            encabezado={producto && existenciaEstado(producto)}
            pie={
                producto && (
                    <div className="flex flex-wrap gap-2">
                        <a
                            href={urlsInventario.etiquetas([producto.id], 3)}
                            target="_blank"
                            rel="noopener"
                            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border px-3 text-sm font-medium hover:bg-accent"
                        >
                            <Printer className="size-4" aria-hidden="true" />{' '}
                            Etiquetas
                        </a>
                        {puedeGestionar && (
                            <>
                                <div className="flex-1" />
                                <button
                                    type="button"
                                    onClick={() => alEditar(producto)}
                                    className="h-10 rounded-md px-3 text-sm font-medium hover:bg-accent"
                                >
                                    Editar
                                </button>
                                {producto.controla_inventario && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => empezar('ajuste')}
                                            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border px-3 text-sm font-medium hover:bg-accent"
                                        >
                                            <SlidersHorizontal
                                                className="size-4"
                                                aria-hidden="true"
                                            />{' '}
                                            Ajustar
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => empezar('entrada')}
                                            className="inline-flex h-10 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                                        >
                                            <PackagePlus
                                                className="size-4"
                                                aria-hidden="true"
                                            />{' '}
                                            Registrar entrada
                                        </button>
                                    </>
                                )}
                            </>
                        )}
                    </div>
                )
            }
        >
            {producto && (
                <div className="grid gap-6">
                    <ListaDatos
                        columnas={3}
                        datos={[
                            {
                                etiqueta: 'Precio',
                                valor: (
                                    <span className="cifras font-semibold">
                                        {formatoMoneda(producto.precio)}
                                    </span>
                                ),
                            },
                            {
                                etiqueta: 'Costo',
                                valor: (
                                    <span className="cifras">
                                        {formatoMoneda(producto.costo)}
                                    </span>
                                ),
                            },
                            {
                                etiqueta: 'Existencia mínima',
                                valor: producto.controla_inventario
                                    ? producto.existencia_minima
                                    : '—',
                            },
                            {
                                etiqueta: 'Código',
                                valor: (
                                    <span className="font-mono text-[13px]">
                                        {producto.codigo}
                                    </span>
                                ),
                            },
                            {
                                etiqueta: 'Estado',
                                valor: producto.activo
                                    ? 'Disponible'
                                    : 'No disponible',
                            },
                        ]}
                    />

                    {accion && (
                        <form
                            className="grid gap-4 rounded-xl border border-primary/30 bg-secondary/40 p-4 sm:grid-cols-2"
                            onSubmit={(e) => {
                                e.preventDefault();
                                registrar();
                            }}
                        >
                            <p className="font-display font-semibold sm:col-span-2">
                                {accion === 'entrada'
                                    ? 'Entrada de mercancía'
                                    : 'Ajuste por conteo físico'}
                            </p>
                            <Campo
                                etiqueta={
                                    accion === 'entrada'
                                        ? 'Piezas que entran'
                                        : 'Existencia real contada'
                                }
                                requerido
                                error={errores.cantidad ?? errores.existencia}
                            >
                                {(p) => (
                                    <CampoCantidad
                                        id={p.id}
                                        valor={cantidad}
                                        alCambiar={setCantidad}
                                        minimo={accion === 'entrada' ? 1 : 0}
                                    />
                                )}
                            </Campo>
                            {accion === 'entrada' ? (
                                <Campo
                                    etiqueta="Costo unitario"
                                    error={errores.costo}
                                >
                                    {(p) => (
                                        <CampoMoneda
                                            id={p.id}
                                            valor={costo}
                                            alCambiar={setCosto}
                                        />
                                    )}
                                </Campo>
                            ) : (
                                <p className="self-end pb-2 text-sm text-muted-foreground">
                                    Diferencia:{' '}
                                    <span className="cifras font-semibold text-foreground">
                                        {cantidad === null
                                            ? '—'
                                            : (cantidad - producto.existencia >
                                              0
                                                  ? '+'
                                                  : '') +
                                              (cantidad - producto.existencia)}
                                    </span>
                                </p>
                            )}
                            <Campo
                                etiqueta={
                                    accion === 'entrada'
                                        ? 'Nota (proveedor, factura…)'
                                        : 'Motivo'
                                }
                                requerido={accion === 'ajuste'}
                                error={errores.motivo}
                                className="sm:col-span-2"
                            >
                                {(p) => (
                                    <input
                                        {...p}
                                        className={claseControl}
                                        value={motivo}
                                        onChange={(e) =>
                                            setMotivo(e.target.value)
                                        }
                                        maxLength={300}
                                        placeholder={
                                            accion === 'ajuste'
                                                ? 'Conteo físico, merma, error de captura…'
                                                : ''
                                        }
                                    />
                                )}
                            </Campo>
                            <div className="flex justify-end gap-2 sm:col-span-2">
                                <button
                                    type="button"
                                    onClick={() => setAccion(null)}
                                    className="h-10 rounded-md px-4 text-sm font-medium hover:bg-accent"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={procesando}
                                    className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
                                >
                                    {procesando && (
                                        <LoaderCircle
                                            className="size-4 animate-spin"
                                            aria-hidden="true"
                                        />
                                    )}
                                    {accion === 'entrada'
                                        ? 'Registrar entrada'
                                        : 'Ajustar existencia'}
                                </button>
                            </div>
                        </form>
                    )}

                    <div>
                        <h3 className="mb-2 text-[13px] font-semibold">
                            Kardex
                        </h3>
                        {movimientos === null ? (
                            <div className="grid place-items-center py-10">
                                <LoaderCircle
                                    className="size-5 animate-spin text-muted-foreground"
                                    aria-label="Cargando"
                                />
                            </div>
                        ) : movimientos.length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                                Sin movimientos todavía.
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[520px] text-sm">
                                    <thead>
                                        <tr className="border-b border-border text-[12.5px] text-muted-foreground">
                                            <th className="py-1.5 text-left font-medium">
                                                Fecha
                                            </th>
                                            <th className="py-1.5 text-left font-medium">
                                                Movimiento
                                            </th>
                                            <th className="py-1.5 text-right font-medium">
                                                Cantidad
                                            </th>
                                            <th className="py-1.5 text-right font-medium">
                                                Existencia
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {movimientos.map((m) => (
                                            <tr
                                                key={m.id}
                                                className="border-b border-border/60 align-top"
                                            >
                                                <td className="py-2 pr-3 text-[13px] whitespace-nowrap">
                                                    {formatoFechaHora(m.fecha)}
                                                </td>
                                                <td className="py-2 pr-3">
                                                    <span className="block">
                                                        {m.tipo_etiqueta}
                                                        {m.venta
                                                            ? ` ${m.venta}`
                                                            : ''}
                                                    </span>
                                                    <span className="block text-[12.5px] text-muted-foreground">
                                                        {[m.motivo, m.usuario]
                                                            .filter(Boolean)
                                                            .join(' · ')}
                                                    </span>
                                                </td>
                                                <td
                                                    className={cn(
                                                        'cifras py-2 text-right font-medium',
                                                        m.cantidad > 0
                                                            ? 'text-success'
                                                            : 'text-danger',
                                                    )}
                                                >
                                                    {m.cantidad > 0
                                                        ? `+${m.cantidad}`
                                                        : m.cantidad}
                                                </td>
                                                <td className="cifras py-2 text-right">
                                                    {m.existencia_resultante}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </PanelLateral>
    );
}
