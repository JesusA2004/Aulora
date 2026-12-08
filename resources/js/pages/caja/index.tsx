import NumberFlow from '@number-flow/react';
import { Link, router } from '@inertiajs/react';
import {
    Calculator,
    GraduationCap,
    History,
    LoaderCircle,
    Minus,
    Package,
    Plus,
    QrCode,
    ReceiptText,
    ScanLine,
    Search,
    Trash2,
    X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Drawer } from 'vaul';
import {
    aCentavos,
    dePesos,
    ErrorCaja,
    peticion,
    urlsCaja,
} from '@/components/caja/api';
import type {
    CargoCaja,
    ComprobanteCaja,
    ProductoCaja,
    ResultadoEscaneo,
    ResumenTurno,
} from '@/components/caja/api';
import { CobroDialogo } from '@/components/caja/cobro-dialogo';
import type { PagoCaptura } from '@/components/caja/cobro-dialogo';
import { ComprobanteDialogo } from '@/components/caja/comprobante-dialogo';
import { CortePanel } from '@/components/caja/corte-dialogo';
import { avisoLectura, Escaner } from '@/components/caja/escaner';
import { FichasDialogo } from '@/components/caja/fichas-dialogo';
import type { GrupoFicha } from '@/components/caja/fichas-dialogo';
import {
    guardarTicket,
    leerTicket,
    ticketNuevo,
    totales,
} from '@/components/caja/ticket';
import type { Ticket } from '@/components/caja/ticket';
import { Campo } from '@/components/sistema/campo';
import { CampoMoneda } from '@/components/sistema/campo-numero';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Vacio } from '@/components/sistema/vacio';
import { formatoFecha, formatoFechaHora, formatoMoneda } from '@/lib/formato';
import { usePermisos } from '@/lib/permisos';
import { cn } from '@/lib/utils';

type Props = {
    turno: {
        id: number;
        abierto_en: string;
        fondo_inicial: string;
        resumen: ResumenTurno;
    } | null;
    productos: ProductoCaja[];
    recientes: {
        id: number;
        folio: string;
        total: string;
        estado: string;
        clave: string;
        vendida_en: string;
    }[];
    metodos: { valor: string; etiqueta: string }[];
    grupos: GrupoFicha[];
    periodoActual: string;
};

const formatoPesos = {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
} as const;

export default function Caja({
    turno,
    productos,
    grupos,
    periodoActual,
}: Props) {
    const [fichas, setFichas] = useState(false);
    const { puede } = usePermisos();

    return (
        <>
            <EncabezadoPagina
                titulo="Caja"
                descripcion={
                    turno
                        ? `Turno abierto ${formatoFechaHora(turno.abierto_en)} · fondo ${formatoMoneda(turno.fondo_inicial)}`
                        : 'Abre tu turno para empezar a vender y cobrar colegiaturas.'
                }
                acciones={
                    <>
                        <button
                            type="button"
                            onClick={() => setFichas(true)}
                            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-sm font-medium hover:bg-accent"
                        >
                            <QrCode className="size-4" aria-hidden="true" />{' '}
                            Fichas de pago
                        </button>
                        <Link
                            href={urlsCaja.ventas}
                            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-sm font-medium hover:bg-accent"
                        >
                            <ReceiptText
                                className="size-4"
                                aria-hidden="true"
                            />{' '}
                            Ventas
                        </Link>
                        <Link
                            href={urlsCaja.turnos}
                            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-sm font-medium hover:bg-accent"
                        >
                            <History className="size-4" aria-hidden="true" />{' '}
                            Turnos
                        </Link>
                        {(puede('caja.supervisar') ||
                            puede('finanzas.ver')) && (
                            <Link
                                href={urlsCaja.ingresos}
                                className="hidden h-10 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-sm font-medium hover:bg-accent sm:inline-flex"
                            >
                                Ingresos
                            </Link>
                        )}
                    </>
                }
            />

            {turno ? (
                <PuntoDeVenta turno={turno} productos={productos} />
            ) : (
                <AbrirTurno />
            )}

            <FichasDialogo
                abierto={fichas}
                alCambiar={setFichas}
                grupos={grupos}
                periodo={periodoActual}
            />
        </>
    );
}

function AbrirTurno() {
    const [fondo, setFondo] = useState<number | null>(null);
    const [error, setError] = useState<string>();
    const [procesando, setProcesando] = useState(false);

    return (
        <form
            className="mx-auto mt-6 grid max-w-sm gap-5 rounded-xl border border-border bg-surface p-6 shadow-xs"
            onSubmit={(e) => {
                e.preventDefault();
                router.post(
                    urlsCaja.turnos,
                    { fondo_inicial: (fondo ?? 0).toFixed(2) },
                    {
                        preserveScroll: true,
                        onStart: () => setProcesando(true),
                        onFinish: () => setProcesando(false),
                        onError: (errores) => setError(errores.fondo_inicial),
                    },
                );
            }}
        >
            <span className="grid size-12 place-items-center rounded-xl bg-secondary text-secondary-foreground">
                <Calculator className="size-6" aria-hidden="true" />
            </span>
            <div>
                <h2 className="font-display text-lg font-bold">Abrir turno</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                    Cuenta el efectivo con el que empiezas. Al cerrar, el corte
                    compara lo esperado contra lo contado.
                </p>
            </div>
            <Campo etiqueta="Fondo inicial en efectivo" error={error}>
                {(p) => (
                    <CampoMoneda
                        id={p.id}
                        valor={fondo}
                        alCambiar={setFondo}
                        invalido={!!error}
                        className="[&_input]:h-12 [&_input]:text-lg"
                    />
                )}
            </Campo>
            <button
                type="submit"
                disabled={procesando}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-primary font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
            >
                {procesando && (
                    <LoaderCircle
                        className="size-4 animate-spin"
                        aria-hidden="true"
                    />
                )}
                Abrir turno
            </button>
        </form>
    );
}

function PuntoDeVenta({
    turno,
    productos,
}: {
    turno: NonNullable<Props['turno']>;
    productos: ProductoCaja[];
}) {
    const [ticket, setTicket] = useState<Ticket>(() => leerTicket(turno.id));
    const [resumen, setResumen] = useState(turno.resumen);
    const [vista, setVista] = useState<'productos' | 'colegiaturas'>(
        'productos',
    );
    const [categoria, setCategoria] = useState<string>('');
    const [busqueda, setBusqueda] = useState('');
    const [escaner, setEscaner] = useState(false);
    const [cobro, setCobro] = useState(false);
    const [comprobante, setComprobante] = useState<ComprobanteCaja | null>(
        null,
    );
    const [corte, setCorte] = useState<number | null>(null);
    const [ticketMovil, setTicketMovil] = useState(false);
    const [resaltado, setResaltado] = useState<string | null>(null);
    const [cobros, setCobros] = useState(0);
    const entrada = useRef<HTMLInputElement>(null);

    useEffect(() => guardarTicket(turno.id, ticket), [turno.id, ticket]);
    useEffect(() => setResumen(turno.resumen), [turno.resumen]);

    const t = totales(ticket);
    const categorias = useMemo(
        () => [
            ...new Set(productos.map((p) => p.categoria ?? 'Sin categoría')),
        ],
        [productos],
    );
    const existencias = useMemo(
        () => new Map(productos.map((p) => [p.id, p])),
        [productos],
    );

    const marcar = (clave: string) => {
        setResaltado(clave);
        window.setTimeout(
            () => setResaltado((r) => (r === clave ? null : r)),
            900,
        );
    };

    // Lectura síncrona del ticket actual (escaneos seguidos antes del siguiente render).
    const ticketRef = useRef(ticket);
    ticketRef.current = ticket;

    const agregarProducto = useCallback(
        (producto: ProductoCaja, cantidad = 1) => {
            const actual = existencias.get(producto.id) ?? producto;
            const tk = ticketRef.current;
            const linea = tk.productos.find(
                (l) => l.producto.id === producto.id,
            );
            const nueva = (linea?.cantidad ?? 0) + cantidad;

            if (actual.controla_inventario && nueva > actual.existencia) {
                avisoLectura(false);
                toast.error(
                    actual.existencia <= 0
                        ? `«${actual.nombre}» está agotado.`
                        : `Solo hay ${actual.existencia} de «${actual.nombre}».`,
                );

                return;
            }

            const siguiente: Ticket = {
                ...tk,
                productos: linea
                    ? tk.productos.map((l) =>
                          l.producto.id === producto.id
                              ? { ...l, cantidad: nueva, producto: actual }
                              : l,
                      )
                    : [
                          ...tk.productos,
                          { producto: actual, cantidad, descuento: 0 },
                      ],
            };
            ticketRef.current = siguiente;
            setTicket(siguiente);
            marcar(`p-${producto.id}`);
        },
        [existencias],
    );

    const agregarCargo = useCallback((cargo: CargoCaja) => {
        if (!cargo.cobrable) {
            avisoLectura(false);
            toast.warning(
                `${cargo.descripcion} de ${cargo.alumno.nombre} ${cargo.estado === 'cancelado' ? 'está cancelada' : 'ya está pagada'}.`,
            );

            return;
        }

        const tk = ticketRef.current;

        if (tk.cargos.some((c) => c.id === cargo.id)) {
            toast.info('Esa colegiatura ya está en el ticket.');

            return;
        }

        const siguiente: Ticket = { ...tk, cargos: [...tk.cargos, cargo] };
        ticketRef.current = siguiente;
        setTicket(siguiente);
        marcar(`c-${cargo.id}`);
    }, []);

    const procesarCodigo = useCallback(
        async (leido: string) => {
            const codigo = leido.trim();

            if (codigo === '') {
                return;
            }

            const sinPrefijo = codigo.toUpperCase().startsWith('AUL:P:')
                ? codigo.slice(6)
                : codigo;
            const local = productos.find(
                (p) =>
                    p.codigo === sinPrefijo ||
                    (p.sku !== null && p.sku === sinPrefijo),
            );

            if (local) {
                avisoLectura();
                agregarProducto(local);

                return true;
            }

            try {
                const r = await peticion<ResultadoEscaneo>(
                    urlsCaja.escanear(codigo),
                );
                avisoLectura(r.tipo === 'producto' || r.cargo.cobrable);

                if (r.tipo === 'producto') {
                    agregarProducto(r.producto);
                } else {
                    agregarCargo(r.cargo);
                }

                return true;
            } catch (e) {
                if (e instanceof ErrorCaja && e.estado === 404) {
                    return false;
                }

                avisoLectura(false);
                toast.error((e as Error).message);

                return true;
            }
        },
        [productos, agregarProducto, agregarCargo],
    );

    // Lector USB (emula teclado): ráfaga de caracteres + Enter fuera de un campo.
    useEffect(() => {
        let bufer = '';
        let ultimo = 0;

        const alTeclear = (e: KeyboardEvent) => {
            const destino = e.target as HTMLElement;

            if (
                destino.closest(
                    'input, textarea, select, [contenteditable], [role="dialog"]',
                )
            ) {
                return;
            }

            const ahora = Date.now();

            if (ahora - ultimo > 60) {
                bufer = '';
            }

            ultimo = ahora;

            if (e.key === 'Enter' && bufer.length >= 3) {
                e.preventDefault();
                const codigo = bufer;
                bufer = '';
                void procesarCodigo(codigo).then(
                    (ok) =>
                        ok === false &&
                        toast.error(`No encontramos «${codigo}».`),
                );
            } else if (e.key.length === 1) {
                bufer += e.key;
            }
        };

        window.addEventListener('keydown', alTeclear);

        return () => window.removeEventListener('keydown', alTeclear);
    }, [procesarCodigo]);

    const filtrados = useMemo(() => {
        const texto = busqueda.trim().toLowerCase();

        return productos.filter(
            (p) =>
                (categoria === '' ||
                    (p.categoria ?? 'Sin categoría') === categoria) &&
                (texto === '' ||
                    p.nombre.toLowerCase().includes(texto) ||
                    p.codigo.toLowerCase() === texto ||
                    (p.sku ?? '').toLowerCase().includes(texto)),
        );
    }, [productos, categoria, busqueda]);

    const cambiarCantidad = (id: number, delta: number) => {
        const p = existencias.get(id);
        setTicket((tk) => ({
            ...tk,
            productos: tk.productos
                .map((l) => {
                    if (l.producto.id !== id) {
                        return l;
                    }

                    const nueva = l.cantidad + delta;

                    if (
                        delta > 0 &&
                        p?.controla_inventario &&
                        nueva > p.existencia
                    ) {
                        toast.error(
                            `Solo hay ${p.existencia} de «${p.nombre}».`,
                        );

                        return l;
                    }

                    return { ...l, cantidad: nueva };
                })
                .filter((l) => l.cantidad > 0),
        }));
    };

    const cobrar = async (pagos: PagoCaptura[], cliente: string | null) => {
        const datos = {
            clave: ticket.clave,
            productos: ticket.productos.map((l) => ({
                producto_id: l.producto.id,
                cantidad: l.cantidad,
                descuento: dePesos(l.descuento),
            })),
            descuento: dePesos(Math.min(ticket.descuento, t.subtotal)),
            cargos: ticket.cargos.map((c) => c.id),
            alumno_id:
                ticket.productos.length > 0 && ticket.cargos.length > 0
                    ? ticket.cargos[0].alumno.id
                    : null,
            cliente_nombre: cliente,
            pagos,
        };

        const r = await peticion<{
            comprobante: ComprobanteCaja;
            resumen: ResumenTurno | null;
        }>(urlsCaja.cobrar, { metodo: 'POST', cuerpo: datos });
        setCobro(false);
        setTicketMovil(false);
        setComprobante(r.comprobante);
        setTicket(ticketNuevo());
        setCobros((n) => n + 1);

        if (r.resumen) {
            setResumen(r.resumen);
        }

        router.reload({ only: ['productos', 'recientes'] });
    };

    const vacio = t.renglones === 0;

    const panelTicket = (
        <PanelTicket
            ticket={ticket}
            t={t}
            resaltado={resaltado}
            alCambiarCantidad={cambiarCantidad}
            alQuitarCargo={(id) =>
                setTicket((tk) => ({
                    ...tk,
                    cargos: tk.cargos.filter((c) => c.id !== id),
                }))
            }
            alQuitarProducto={(id) =>
                setTicket((tk) => ({
                    ...tk,
                    productos: tk.productos.filter((l) => l.producto.id !== id),
                }))
            }
            alCambiarDescuento={(c) =>
                setTicket((tk) => ({ ...tk, descuento: c }))
            }
            alVaciar={() => setTicket(ticketNuevo())}
            alCobrar={() => setCobro(true)}
        />
    );

    return (
        <div className="grid gap-6 pb-24 lg:grid-cols-[minmax(0,1fr)_400px] lg:pb-0">
            <section aria-label="Agregar al ticket" className="min-w-0">
                <form
                    className="flex gap-2"
                    onSubmit={(e) => {
                        e.preventDefault();
                        const valor = busqueda.trim();

                        if (valor === '') {
                            return;
                        }

                        // Enter (lector USB con foco aquí o código tecleado): si es un código, se agrega; si no, queda como filtro.
                        void procesarCodigo(valor).then((ok) => {
                            if (ok) {
                                setBusqueda('');
                            } else if (filtrados.length === 1) {
                                agregarProducto(filtrados[0]);
                                setBusqueda('');
                            } else if (filtrados.length === 0) {
                                toast.error(`No encontramos «${valor}».`);
                            }
                        });
                    }}
                >
                    <label className="relative flex-1">
                        <span className="sr-only">
                            Escanear o buscar producto
                        </span>
                        <Search
                            className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground"
                            aria-hidden="true"
                        />
                        <input
                            ref={entrada}
                            value={busqueda}
                            onChange={(e) => {
                                setBusqueda(e.target.value);
                                setVista('productos');
                            }}
                            placeholder="Escanea o busca un producto"
                            autoComplete="off"
                            autoCapitalize="off"
                            spellCheck={false}
                            enterKeyHint="search"
                            className="h-14 w-full rounded-xl border border-input bg-surface pr-10 pl-11 text-base shadow-xs outline-none placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20"
                        />
                        {busqueda && (
                            <button
                                type="button"
                                onClick={() => {
                                    setBusqueda('');
                                    entrada.current?.focus();
                                }}
                                className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-accent"
                                aria-label="Limpiar búsqueda"
                            >
                                <X className="size-4" aria-hidden="true" />
                            </button>
                        )}
                    </label>
                    <button
                        type="button"
                        onClick={() => setEscaner(true)}
                        className="inline-flex h-14 shrink-0 items-center gap-2 rounded-xl bg-primary px-4 font-semibold text-primary-foreground shadow-xs hover:bg-primary/90 sm:px-5"
                    >
                        <ScanLine className="size-5" aria-hidden="true" />
                        <span className="hidden sm:inline">Escanear</span>
                        <span className="sr-only sm:hidden">
                            Escanear con la cámara
                        </span>
                    </button>
                </form>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                    <div
                        role="tablist"
                        aria-label="Qué agregar"
                        className="inline-flex gap-0.5 rounded-lg bg-muted/70 p-0.5"
                    >
                        {(
                            [
                                ['productos', 'Productos', Package],
                                ['colegiaturas', 'Colegiaturas', GraduationCap],
                            ] as const
                        ).map(([valor, etiqueta, Icono]) => (
                            <button
                                key={valor}
                                type="button"
                                role="tab"
                                aria-selected={vista === valor}
                                onClick={() => setVista(valor)}
                                className={cn(
                                    'inline-flex h-10 items-center gap-1.5 rounded-md px-3.5 text-sm font-medium',
                                    vista === valor
                                        ? 'bg-surface text-foreground shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground',
                                )}
                            >
                                <Icono className="size-4" aria-hidden="true" />{' '}
                                {etiqueta}
                            </button>
                        ))}
                    </div>
                </div>

                {vista === 'productos' ? (
                    <>
                        {categorias.length > 1 && (
                            <div className="scroll-fino -mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1">
                                {['', ...categorias].map((c) => (
                                    <button
                                        key={c || 'todas'}
                                        type="button"
                                        onClick={() => setCategoria(c)}
                                        aria-pressed={categoria === c}
                                        className={cn(
                                            'h-9 shrink-0 rounded-full border px-3.5 text-[13px] font-medium',
                                            categoria === c
                                                ? 'border-primary bg-secondary text-secondary-foreground'
                                                : 'border-border bg-surface text-muted-foreground hover:text-foreground',
                                        )}
                                    >
                                        {c || 'Todo'}
                                    </button>
                                ))}
                            </div>
                        )}
                        {filtrados.length === 0 ? (
                            <Vacio
                                icono={Package}
                                titulo={
                                    productos.length === 0
                                        ? 'Todavía no hay productos'
                                        : 'Sin coincidencias'
                                }
                                descripcion={
                                    productos.length === 0
                                        ? 'Da de alta uniformes, papelería y libros en Inventario para venderlos aquí.'
                                        : 'Prueba con otro nombre, o escanea el código.'
                                }
                                accion={
                                    productos.length === 0 ? (
                                        <Link
                                            href="/inventario"
                                            className="text-sm font-medium text-primary hover:underline"
                                        >
                                            Ir a Inventario
                                        </Link>
                                    ) : undefined
                                }
                            />
                        ) : (
                            <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
                                {filtrados.map((p) => {
                                    const agotado =
                                        p.controla_inventario &&
                                        p.existencia <= 0;
                                    const enTicket =
                                        ticket.productos.find(
                                            (l) => l.producto.id === p.id,
                                        )?.cantidad ?? 0;

                                    return (
                                        <li key={p.id}>
                                            <button
                                                type="button"
                                                disabled={agotado}
                                                onClick={() =>
                                                    agregarProducto(p)
                                                }
                                                className={cn(
                                                    'relative flex h-full min-h-[104px] w-full flex-col justify-between gap-2 rounded-xl border bg-surface p-3 text-left shadow-xs transition-colors hover:border-border-strong active:bg-accent disabled:opacity-50',
                                                    enTicket > 0
                                                        ? 'border-primary/60'
                                                        : 'border-border',
                                                )}
                                            >
                                                <span className="line-clamp-2 text-[13.5px] leading-snug font-medium">
                                                    {p.nombre}
                                                </span>
                                                <span className="flex items-end justify-between gap-2">
                                                    <span className="cifras font-display text-[15px] font-bold">
                                                        {formatoMoneda(
                                                            p.precio,
                                                        )}
                                                    </span>
                                                    {p.controla_inventario && (
                                                        <span
                                                            className={cn(
                                                                'text-[12px] tabular-nums',
                                                                agotado
                                                                    ? 'font-medium text-danger'
                                                                    : p.existencia <=
                                                                        3
                                                                      ? 'text-warning'
                                                                      : 'text-muted-foreground',
                                                            )}
                                                        >
                                                            {agotado
                                                                ? 'Agotado'
                                                                : `${p.existencia} disp.`}
                                                        </span>
                                                    )}
                                                </span>
                                                {enTicket > 0 && (
                                                    <span className="absolute -top-2 -right-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-primary px-1.5 text-[12px] font-semibold text-primary-foreground tabular-nums">
                                                        {enTicket}
                                                    </span>
                                                )}
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </>
                ) : (
                    <BuscarColegiaturas
                        key={cobros}
                        enTicket={ticket.cargos.map((c) => c.id)}
                        alAgregar={agregarCargo}
                    />
                )}
            </section>

            <aside aria-label="Ticket" className="hidden lg:block">
                <div className="sticky top-6 flex h-[calc(100svh-3rem)] max-h-[860px] flex-col">
                    {panelTicket}
                    <ResumenTurnoLinea
                        resumen={resumen}
                        alCorte={() => setCorte(turno.id)}
                    />
                </div>
            </aside>

            {/* Teléfono y tableta vertical: barra fija con el total y el ticket en un cajón. */}
            <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur lg:hidden">
                <div className="mx-auto flex max-w-3xl items-center gap-3">
                    <button
                        type="button"
                        onClick={() => setTicketMovil(true)}
                        className="flex min-w-0 flex-1 flex-col items-start rounded-lg px-1 text-left"
                    >
                        <span className="text-[12.5px] text-muted-foreground">
                            {vacio
                                ? 'Ticket vacío'
                                : `${t.renglones} ${t.renglones === 1 ? 'concepto' : 'conceptos'} · ver ticket`}
                        </span>
                        <NumberFlow
                            value={t.total / 100}
                            locales="es-MX"
                            format={formatoPesos}
                            className="cifras font-display text-2xl leading-tight font-extrabold"
                        />
                    </button>
                    <button
                        type="button"
                        onClick={() => setCorte(turno.id)}
                        className="grid size-12 place-items-center rounded-lg border border-border"
                        aria-label="Corte de caja"
                    >
                        <Calculator className="size-5" aria-hidden="true" />
                    </button>
                    <button
                        type="button"
                        disabled={vacio}
                        onClick={() => setCobro(true)}
                        className="h-12 rounded-lg bg-primary px-6 font-semibold text-primary-foreground disabled:opacity-50"
                    >
                        Cobrar
                    </button>
                </div>
            </div>
            <Drawer.Root open={ticketMovil} onOpenChange={setTicketMovil}>
                <Drawer.Portal>
                    <Drawer.Overlay className="fixed inset-0 z-40 bg-tinta/30" />
                    <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 flex h-[88svh] flex-col rounded-t-2xl bg-background p-3 outline-none">
                        <Drawer.Title className="sr-only">Ticket</Drawer.Title>
                        <Drawer.Description className="sr-only">
                            Conceptos por cobrar
                        </Drawer.Description>
                        <div
                            aria-hidden="true"
                            className="mx-auto mb-2 h-1.5 w-12 shrink-0 rounded-full bg-border-strong"
                        />
                        <div className="flex min-h-0 flex-1 flex-col">
                            {panelTicket}
                        </div>
                    </Drawer.Content>
                </Drawer.Portal>
            </Drawer.Root>

            <Escaner
                abierto={escaner}
                alCambiar={setEscaner}
                alLeer={(c) =>
                    void procesarCodigo(c).then(
                        (ok) =>
                            ok === false &&
                            (avisoLectura(false),
                            toast.error(
                                'Código no registrado en tu institución.',
                            )),
                    )
                }
            />
            <CobroDialogo
                abierto={cobro}
                alCambiar={setCobro}
                total={t.total}
                tieneProductos={ticket.productos.length > 0}
                alCobrar={cobrar}
            />
            <ComprobanteDialogo
                comprobante={comprobante}
                alCerrar={() => {
                    setComprobante(null);
                    window.setTimeout(() => entrada.current?.focus(), 50);
                }}
            />
            <CortePanel
                turnoId={corte}
                alCambiar={(v) => !v && setCorte(null)}
                alCerrado={() => {
                    guardarTicket(turno.id, ticketNuevo());
                }}
            />
        </div>
    );
}

function PanelTicket({
    ticket,
    t,
    resaltado,
    alCambiarCantidad,
    alQuitarCargo,
    alQuitarProducto,
    alCambiarDescuento,
    alVaciar,
    alCobrar,
}: {
    ticket: Ticket;
    t: ReturnType<typeof totales>;
    resaltado: string | null;
    alCambiarCantidad: (id: number, delta: number) => void;
    alQuitarCargo: (id: number) => void;
    alQuitarProducto: (id: number) => void;
    alCambiarDescuento: (centavos: number) => void;
    alVaciar: () => void;
    alCobrar: () => void;
}) {
    const [conDescuento, setConDescuento] = useState(ticket.descuento > 0);
    const vacio = t.renglones === 0;

    return (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
                <h2 className="font-display text-[15px] font-bold">Ticket</h2>
                {!vacio && (
                    <button
                        type="button"
                        onClick={alVaciar}
                        className="h-8 rounded-md px-2 text-[13px] text-muted-foreground hover:bg-accent hover:text-danger"
                    >
                        Vaciar
                    </button>
                )}
            </div>

            <div className="scroll-fino min-h-0 flex-1 overflow-y-auto">
                {vacio ? (
                    <Vacio
                        compacto
                        icono={ScanLine}
                        titulo="Escanea para empezar"
                        descripcion="El QR de una ficha de pago carga la colegiatura; el de un producto lo agrega al ticket."
                    />
                ) : (
                    <ul className="divide-y divide-border">
                        {ticket.cargos.map((c) => (
                            <li
                                key={`c-${c.id}`}
                                className={cn(
                                    'px-4 py-3 transition-colors duration-700',
                                    resaltado === `c-${c.id}` && 'bg-secondary',
                                )}
                            >
                                <div className="flex items-start gap-3">
                                    <GraduationCap
                                        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                                        aria-hidden="true"
                                    />
                                    <div className="min-w-0 flex-1">
                                        <p className="text-[13.5px] leading-snug font-medium">
                                            {c.descripcion}
                                        </p>
                                        <p className="text-[12.5px] text-muted-foreground">
                                            {c.alumno.nombre}
                                            {c.grado
                                                ? ` · ${c.grado} ${c.grupo}`
                                                : ''}
                                            {c.nivel ? ` · ${c.nivel}` : ''}
                                        </p>
                                        <dl className="mt-1.5 grid grid-cols-[1fr_auto] gap-x-3 text-[12.5px] text-muted-foreground tabular-nums">
                                            <dt>Importe</dt>
                                            <dd className="text-right">
                                                {formatoMoneda(c.monto)}
                                            </dd>
                                            {aCentavos(c.descuento) > 0 && (
                                                <>
                                                    <dt>Beca o descuento</dt>
                                                    <dd className="text-right">
                                                        −
                                                        {formatoMoneda(
                                                            c.descuento,
                                                        )}
                                                    </dd>
                                                </>
                                            )}
                                            {aCentavos(c.recargo) > 0 && (
                                                <>
                                                    <dt>Recargo</dt>
                                                    <dd className="text-right">
                                                        +
                                                        {formatoMoneda(
                                                            c.recargo,
                                                        )}
                                                    </dd>
                                                </>
                                            )}
                                            {aCentavos(c.pagado) > 0 && (
                                                <>
                                                    <dt>Abonado</dt>
                                                    <dd className="text-right">
                                                        −
                                                        {formatoMoneda(
                                                            c.pagado,
                                                        )}
                                                    </dd>
                                                </>
                                            )}
                                        </dl>
                                        {c.vencido && (
                                            <p className="mt-1 text-[12px] font-medium text-danger">
                                                Vencida el{' '}
                                                {formatoFecha(c.vence_en)}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex flex-col items-end gap-1">
                                        <span className="cifras text-[14px] font-semibold">
                                            {formatoMoneda(c.saldo)}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => alQuitarCargo(c.id)}
                                            className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-danger"
                                            aria-label={`Quitar ${c.descripcion}`}
                                        >
                                            <Trash2
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        </button>
                                    </div>
                                </div>
                            </li>
                        ))}
                        {ticket.productos.map((l) => (
                            <li
                                key={`p-${l.producto.id}`}
                                className={cn(
                                    'px-4 py-3 transition-colors duration-700',
                                    resaltado === `p-${l.producto.id}` &&
                                        'bg-secondary',
                                )}
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-[13.5px] leading-snug font-medium">
                                            {l.producto.nombre}
                                        </p>
                                        <p className="text-[12.5px] text-muted-foreground tabular-nums">
                                            {formatoMoneda(l.producto.precio)}{' '}
                                            c/u
                                        </p>
                                    </div>
                                    <span className="cifras shrink-0 text-[14px] font-semibold">
                                        {formatoMoneda(
                                            (aCentavos(l.producto.precio) *
                                                l.cantidad -
                                                l.descuento) /
                                                100,
                                        )}
                                    </span>
                                </div>
                                <div className="mt-2 flex items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            alCambiarCantidad(l.producto.id, -1)
                                        }
                                        className="grid size-10 place-items-center rounded-md border border-border hover:bg-accent"
                                        aria-label="Uno menos"
                                    >
                                        <Minus
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </button>
                                    <span
                                        className="w-10 text-center font-semibold tabular-nums"
                                        aria-label="Cantidad"
                                    >
                                        {l.cantidad}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            alCambiarCantidad(l.producto.id, 1)
                                        }
                                        className="grid size-10 place-items-center rounded-md border border-border hover:bg-accent"
                                        aria-label="Uno más"
                                    >
                                        <Plus
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </button>
                                    <div className="flex-1" />
                                    <button
                                        type="button"
                                        onClick={() =>
                                            alQuitarProducto(l.producto.id)
                                        }
                                        className="grid size-10 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-danger"
                                        aria-label={`Quitar ${l.producto.nombre}`}
                                    >
                                        <Trash2
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            {/* Total: borde perforado como un ticket impreso. */}
            <div className="border-t border-dashed border-border-strong bg-papel/60 px-4 pt-3 pb-4 dark:bg-transparent">
                <dl className="grid gap-1 text-[13px] tabular-nums">
                    {t.colegiaturas > 0 && (
                        <div className="flex justify-between">
                            <dt className="text-muted-foreground">
                                Colegiaturas
                            </dt>
                            <dd>{formatoMoneda(t.colegiaturas / 100)}</dd>
                        </div>
                    )}
                    {ticket.productos.length > 0 && (
                        <div className="flex justify-between">
                            <dt className="text-muted-foreground">
                                Artículos ({t.articulos})
                            </dt>
                            <dd>{formatoMoneda(t.subtotal / 100)}</dd>
                        </div>
                    )}
                    {ticket.productos.length > 0 &&
                        (conDescuento ? (
                            <div className="flex items-center justify-between gap-3">
                                <dt className="text-muted-foreground">
                                    Descuento
                                </dt>
                                <dd className="w-32">
                                    <CampoMoneda
                                        aria-label="Descuento a los artículos"
                                        valor={ticket.descuento / 100 || null}
                                        maximo={t.subtotal / 100}
                                        alCambiar={(v) =>
                                            alCambiarDescuento(
                                                Math.round((v ?? 0) * 100),
                                            )
                                        }
                                        className="[&_input]:h-9"
                                    />
                                </dd>
                            </div>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setConDescuento(true)}
                                className="justify-self-start text-[13px] font-medium text-primary hover:underline"
                            >
                                Aplicar descuento
                            </button>
                        ))}
                </dl>
                <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-sm font-medium">Total</span>
                    <NumberFlow
                        value={t.total / 100}
                        locales="es-MX"
                        format={formatoPesos}
                        className="cifras font-display text-[2rem] leading-none font-extrabold tracking-tight"
                    />
                </div>
                <button
                    type="button"
                    onClick={alCobrar}
                    disabled={vacio}
                    className="mt-3 h-14 w-full rounded-lg bg-primary text-base font-semibold text-primary-foreground shadow-xs hover:bg-primary/90 disabled:opacity-50"
                >
                    Cobrar
                </button>
            </div>
        </div>
    );
}

function ResumenTurnoLinea({
    resumen,
    alCorte,
}: {
    resumen: ResumenTurno;
    alCorte: () => void;
}) {
    return (
        <button
            type="button"
            onClick={alCorte}
            className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3 text-left text-[13px] shadow-xs hover:border-border-strong"
        >
            <span>
                <span className="block text-muted-foreground">En el turno</span>
                <span className="cifras">
                    Ventas {formatoMoneda(resumen.total_ventas)} · Colegiaturas{' '}
                    {formatoMoneda(resumen.total_colegiaturas)}
                </span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1.5 font-medium text-primary">
                <Calculator className="size-4" aria-hidden="true" /> Corte
            </span>
        </button>
    );
}

type AlumnoBusqueda = {
    id: number;
    nombre: string;
    matricula: string;
    grupo: string | null;
};

/** Cobro sin ficha impresa: busca al alumno y elige sus colegiaturas pendientes. */
function BuscarColegiaturas({
    enTicket,
    alAgregar,
}: {
    enTicket: number[];
    alAgregar: (c: CargoCaja) => void;
}) {
    const [texto, setTexto] = useState('');
    const [alumnos, setAlumnos] = useState<AlumnoBusqueda[]>([]);
    const [elegido, setElegido] = useState<AlumnoBusqueda | null>(null);
    const [cargos, setCargos] = useState<CargoCaja[] | null>(null);
    const [cargando, setCargando] = useState(false);

    useEffect(() => {
        if (texto.trim().length < 2) {
            setAlumnos([]);

            return;
        }

        const control = new AbortController();
        const id = window.setTimeout(() => {
            setCargando(true);
            peticion<AlumnoBusqueda[]>(urlsCaja.buscarAlumnos(texto.trim()), {
                senal: control.signal,
            })
                .then(setAlumnos)
                .catch(() => undefined)
                .finally(() => setCargando(false));
        }, 250);

        return () => {
            window.clearTimeout(id);
            control.abort();
        };
    }, [texto]);

    const elegir = (a: AlumnoBusqueda) => {
        setElegido(a);
        setCargos(null);
        peticion<CargoCaja[]>(urlsCaja.pendientes(a.id))
            .then(setCargos)
            .catch((e) => toast.error((e as Error).message));
    };

    if (elegido) {
        return (
            <div className="mt-4 rounded-xl border border-border bg-surface shadow-xs">
                <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
                    <div className="min-w-0">
                        <p className="font-medium">{elegido.nombre}</p>
                        <p className="text-[13px] text-muted-foreground">
                            {elegido.matricula}
                            {elegido.grupo ? ` · ${elegido.grupo}` : ''}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setElegido(null)}
                        className="h-9 rounded-md px-3 text-sm font-medium text-primary hover:bg-accent"
                    >
                        Otro alumno
                    </button>
                </div>
                {cargos === null ? (
                    <div className="grid place-items-center py-10">
                        <LoaderCircle
                            className="size-5 animate-spin text-muted-foreground"
                            aria-label="Cargando"
                        />
                    </div>
                ) : cargos.length === 0 ? (
                    <Vacio
                        compacto
                        titulo="Sin adeudos"
                        descripcion="Este alumno no tiene colegiaturas ni cuotas pendientes."
                    />
                ) : (
                    <ul className="divide-y divide-border">
                        {cargos.map((c) => {
                            const agregado = enTicket.includes(c.id);

                            return (
                                <li
                                    key={c.id}
                                    className="flex items-center gap-3 px-4 py-3"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="text-[13.5px] font-medium">
                                            {c.descripcion}
                                        </p>
                                        <p
                                            className={cn(
                                                'text-[12.5px]',
                                                c.vencido
                                                    ? 'text-danger'
                                                    : 'text-muted-foreground',
                                            )}
                                        >
                                            {c.vencido ? 'Vencida' : 'Vence'} el{' '}
                                            {formatoFecha(c.vence_en)}
                                        </p>
                                    </div>
                                    <span className="cifras text-sm font-semibold">
                                        {formatoMoneda(c.saldo)}
                                    </span>
                                    <a
                                        href={urlsCaja.ficha(c.id)}
                                        target="_blank"
                                        rel="noopener"
                                        className="grid size-10 place-items-center rounded-md text-muted-foreground hover:bg-accent"
                                        aria-label={`Imprimir ficha de ${c.descripcion}`}
                                    >
                                        <QrCode
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </a>
                                    <button
                                        type="button"
                                        disabled={agregado}
                                        onClick={() => alAgregar(c)}
                                        className="h-10 rounded-md bg-secondary px-3 text-sm font-medium text-secondary-foreground hover:bg-secondary/80 disabled:opacity-50"
                                    >
                                        {agregado ? 'En el ticket' : 'Agregar'}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        );
    }

    return (
        <div className="mt-4">
            <label className="relative block">
                <span className="sr-only">Buscar alumno</span>
                <Search
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                />
                <input
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    placeholder="Nombre o matrícula del alumno"
                    autoComplete="off"
                    className="h-12 w-full rounded-lg border border-input bg-surface pr-10 pl-9 text-[15px] shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20"
                />
                {cargando && (
                    <LoaderCircle
                        className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
                        aria-hidden="true"
                    />
                )}
            </label>
            <p className="mt-2 text-[13px] text-muted-foreground">
                Si el tutor trae su ficha impresa, solo escanea el QR.
            </p>
            {alumnos.length > 0 && (
                <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-surface shadow-xs">
                    {alumnos.map((a) => (
                        <li key={a.id}>
                            <button
                                type="button"
                                onClick={() => elegir(a)}
                                className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-2 text-left hover:bg-accent"
                            >
                                <span className="min-w-0">
                                    <span className="block truncate font-medium">
                                        {a.nombre}
                                    </span>
                                    <span className="text-[13px] text-muted-foreground">
                                        {a.matricula}
                                        {a.grupo ? ` · ${a.grupo}` : ''}
                                    </span>
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            {texto.trim().length >= 2 && !cargando && alumnos.length === 0 && (
                <Vacio
                    compacto
                    titulo="Sin coincidencias"
                    descripcion="Revisa el nombre o la matrícula."
                />
            )}
        </div>
    );
}
