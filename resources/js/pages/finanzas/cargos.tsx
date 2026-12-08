import { Link, router, useForm } from '@inertiajs/react';
import {
    Ban,
    FileText,
    MoreHorizontal,
    Plus,
    Printer,
    QrCode,
    Receipt,
    Sparkles,
    TimerReset,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { FichasDialogo } from '@/components/caja/fichas-dialogo';
import { imprimirFichas } from '@/components/finanzas/fichas';
import { cambiarFiltros } from '@/components/finanzas/filtros';
import {
    CargoIndividual,
    GenerarColegiaturas,
} from '@/components/finanzas/formularios-cargos';
import type { ConceptoOpcion } from '@/components/finanzas/formularios-cargos';
import type { CargoFila, EstadoCargo } from '@/components/finanzas/tipos';
import { urlFichaPago } from '@/components/finanzas/tipos';
import {
    BusquedaServidor,
    FiltroSegmentado,
} from '@/components/sistema/busqueda';
import { Campo, claseControl } from '@/components/sistema/campo';
import { Confirmar } from '@/components/sistema/confirmar';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado, tonoPorEstado } from '@/components/sistema/estado';
import { Paginacion } from '@/components/sistema/paginacion';
import { Selector } from '@/components/sistema/selector';
import type { Opcion } from '@/components/sistema/selector';
import { TablaDatos } from '@/components/sistema/tabla-datos';
import type { ColumnDef } from '@/components/sistema/tabla-datos';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatoFecha, formatoMoneda, formatoNumero } from '@/lib/formato';
import { usePermisos } from '@/lib/permisos';
import { cobranza } from '@/routes/finanzas';
import { cancelar, recargos as rutaRecargos } from '@/routes/finanzas/cargos';
import { show as estadoCuenta } from '@/routes/finanzas/estado-cuenta';
import type { OpcionCatalogo, Paginado } from '@/types/ui';

type Props = {
    cargos: Paginado<CargoFila>;
    filtros: {
        buscar: string;
        estado: string;
        concepto: number | null;
        periodo: string | null;
    };
    conteos: Record<EstadoCargo, number>;
    estados: OpcionCatalogo[];
    conceptos: ConceptoOpcion[];
    niveles: OpcionCatalogo[];
    grupos: Opcion[];
    recargos?: { cargos: number; total: string };
};

export default function Cargos({
    cargos,
    filtros,
    conteos,
    estados,
    conceptos,
    niveles,
    grupos,
    recargos,
}: Props) {
    const { puede } = usePermisos();
    const gestiona = puede('finanzas.cargos');
    const [generando, setGenerando] = useState(false);
    const [fichas, setFichas] = useState(false);
    const [creando, setCreando] = useState(false);
    const [porCancelar, setPorCancelar] = useState<CargoFila | null>(null);
    const [confirmarRecargos, setConfirmarRecargos] = useState(false);
    const [aplicandoRecargos, setAplicandoRecargos] = useState(false);
    const formCancelar = useForm({ motivo: '' });

    const totalConteos = Object.values(conteos).reduce((s, n) => s + n, 0);

    const abrirRecargos = () => {
        setConfirmarRecargos(true);
        router.reload({ only: ['recargos'] });
    };

    const aplicarRecargos = () => {
        router.post(
            rutaRecargos.url(),
            {},
            {
                preserveScroll: true,
                onStart: () => setAplicandoRecargos(true),
                onFinish: () => setAplicandoRecargos(false),
                onSuccess: () => setConfirmarRecargos(false),
            },
        );
    };

    const cancelarCargo = () => {
        if (!porCancelar) {
            return;
        }

        formCancelar.submit(cancelar(porCancelar.id), {
            preserveScroll: true,
            onSuccess: () => {
                setPorCancelar(null);
                formCancelar.reset();
            },
        });
    };

    const columnas = useMemo<ColumnDef<CargoFila>[]>(
        () => [
            {
                id: 'alumno',
                header: 'Alumno',
                meta: { etiqueta: 'Alumno', fija: true },
                cell: ({ row }) =>
                    row.original.alumno && (
                        <div className="max-w-[15rem] min-w-0">
                            <Link
                                href={estadoCuenta.url(row.original.alumno.id)}
                                className="block truncate font-medium hover:underline"
                            >
                                {row.original.alumno.nombre}
                            </Link>
                            <span className="block truncate text-xs text-muted-foreground">
                                {row.original.alumno.matricula}
                            </span>
                        </div>
                    ),
            },
            {
                accessorKey: 'descripcion',
                header: 'Concepto',
                meta: { etiqueta: 'Concepto' },
                cell: ({ row }) => (
                    <span className="block max-w-[16rem] truncate">
                        {row.original.descripcion}
                    </span>
                ),
            },
            {
                accessorKey: 'vence_en',
                header: 'Vence',
                meta: { etiqueta: 'Vence' },
                cell: ({ row }) => (
                    <span className="whitespace-nowrap text-muted-foreground">
                        {formatoFecha(row.original.vence_en)}
                    </span>
                ),
            },
            {
                accessorKey: 'total',
                header: 'Total',
                meta: { numerica: true, etiqueta: 'Total' },
                cell: ({ row }) => (
                    <span
                        title={`Monto ${formatoMoneda(row.original.monto)} − descuento ${formatoMoneda(row.original.descuento)} + recargo ${formatoMoneda(row.original.recargo)}`}
                    >
                        {formatoMoneda(row.original.total)}
                    </span>
                ),
            },
            {
                accessorKey: 'descuento',
                header: 'Descuento',
                meta: { numerica: true, etiqueta: 'Descuento' },
                cell: ({ row }) =>
                    Number(row.original.descuento) > 0 ? (
                        <span className="text-success">
                            −{formatoMoneda(row.original.descuento)}
                        </span>
                    ) : (
                        '—'
                    ),
            },
            {
                accessorKey: 'recargo',
                header: 'Recargo',
                meta: { numerica: true, etiqueta: 'Recargo' },
                cell: ({ row }) =>
                    Number(row.original.recargo) > 0
                        ? formatoMoneda(row.original.recargo)
                        : '—',
            },
            {
                accessorKey: 'saldo',
                header: 'Saldo',
                meta: { numerica: true, etiqueta: 'Saldo', fija: true },
                cell: ({ row }) => (
                    <span className="font-semibold">
                        {formatoMoneda(row.original.saldo)}
                    </span>
                ),
            },
            {
                accessorKey: 'estado',
                header: 'Estado',
                meta: { etiqueta: 'Estado' },
                cell: ({ row }) => (
                    <Estado
                        tono={tonoPorEstado[row.original.estado]}
                        className="cursor-default"
                    >
                        <span
                            title={row.original.motivo_cancelacion ?? undefined}
                        >
                            {row.original.estado_etiqueta}
                        </span>
                    </Estado>
                ),
            },
            {
                id: 'acciones',
                enableSorting: false,
                header: () => <span className="sr-only">Acciones</span>,
                meta: { fija: true, className: 'w-px' },
                cell: ({ row }) => {
                    const c = row.original;
                    const conSaldo =
                        Number(c.saldo) > 0 && c.estado !== 'cancelado';
                    const cancelable =
                        gestiona &&
                        c.estado !== 'cancelado' &&
                        Number(c.pagado) === 0;

                    return (
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                aria-label={`Acciones de ${c.descripcion}`}
                                className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                            >
                                <MoreHorizontal
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52">
                                {c.alumno && (
                                    <DropdownMenuItem asChild>
                                        <Link
                                            href={estadoCuenta.url(c.alumno.id)}
                                        >
                                            <FileText aria-hidden="true" />{' '}
                                            Estado de cuenta
                                        </Link>
                                    </DropdownMenuItem>
                                )}
                                {conSaldo && (
                                    <DropdownMenuItem asChild>
                                        <a
                                            href={urlFichaPago(c.id)}
                                            target="_blank"
                                            rel="noopener"
                                        >
                                            <Receipt aria-hidden="true" /> Ficha
                                            de pago
                                        </a>
                                    </DropdownMenuItem>
                                )}
                                {cancelable && (
                                    <>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                            variant="destructive"
                                            onSelect={() => setPorCancelar(c)}
                                        >
                                            <Ban aria-hidden="true" /> Cancelar
                                            cargo
                                        </DropdownMenuItem>
                                    </>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    );
                },
            },
        ],
        [gestiona],
    );

    const opcionesEstado = [
        { valor: '', etiqueta: 'Todos', total: totalConteos },
        ...estados.map((e) => ({
            valor: e.valor,
            etiqueta: e.etiqueta,
            total: conteos[e.valor as EstadoCargo] ?? 0,
        })),
    ];

    return (
        <>
            <EncabezadoPagina
                titulo="Cargos"
                migas={[
                    { titulo: 'Finanzas', href: cobranza.url() },
                    { titulo: 'Cargos' },
                ]}
                descripcion="Colegiaturas y demás adeudos de los alumnos, con descuentos por beca y recargos por vencimiento."
                acciones={
                    <>
                        {gestiona && (
                            <>
                                <Button
                                    variant="outline"
                                    onClick={abrirRecargos}
                                >
                                    <TimerReset aria-hidden="true" />
                                    Aplicar recargos
                                </Button>
                                <Button
                                    variant="outline"
                                    onClick={() => setCreando(true)}
                                >
                                    <Plus aria-hidden="true" />
                                    Nuevo cargo
                                </Button>
                                <Button
                                    variant="outline"
                                    onClick={() => setGenerando(true)}
                                >
                                    <Sparkles aria-hidden="true" />
                                    Generar colegiaturas
                                </Button>
                            </>
                        )}
                        <Button size="lg" onClick={() => setFichas(true)}>
                            <QrCode aria-hidden="true" />
                            Fichas del próximo mes
                        </Button>
                    </>
                }
            />
            <FichasDialogo abierto={fichas} alCambiar={setFichas} />

            <div className="scroll-fino mb-3 overflow-x-auto pb-1">
                <FiltroSegmentado
                    parametro="estado"
                    valor={filtros.estado}
                    opciones={opcionesEstado}
                />
            </div>

            <TablaDatos
                columnas={columnas}
                datos={cargos.data}
                idFila={(c) => String(c.id)}
                seleccionable
                claveAlmacen="finanzas-cargos"
                visibilidadInicial={{ descuento: false, recargo: false }}
                accionesMasivas={(filas, limpiar) => (
                    <button
                        type="button"
                        className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium hover:bg-primary-foreground/10"
                        onClick={() => {
                            const conSaldo = filas
                                .filter(
                                    (f) =>
                                        Number(f.saldo) > 0 &&
                                        f.estado !== 'cancelado',
                                )
                                .map((f) => f.id);

                            if (conSaldo.length === 0) {
                                toast.info(
                                    'Los cargos elegidos no tienen saldo pendiente',
                                );

                                return;
                            }

                            if (imprimirFichas(conSaldo)) {
                                limpiar();
                            } else {
                                toast.error(
                                    'Permite las ventanas emergentes para imprimir las fichas.',
                                );
                            }
                        }}
                    >
                        <Printer className="size-4" aria-hidden="true" />
                        Imprimir fichas
                    </button>
                )}
                herramientas={
                    <>
                        <BusquedaServidor
                            valorInicial={filtros.buscar}
                            marcador="Alumno o concepto"
                            className="sm:max-w-60"
                        />
                        <Selector
                            aria-label="Concepto"
                            opciones={[
                                { valor: '', etiqueta: 'Todos los conceptos' },
                                ...conceptos.map((c) => ({
                                    valor: c.id,
                                    etiqueta: c.nombre,
                                })),
                            ]}
                            valor={filtros.concepto ?? ''}
                            alCambiar={(v) =>
                                cambiarFiltros({ concepto: v || null })
                            }
                            className="w-full sm:w-52 [&_input]:h-8"
                        />
                        <input
                            type="month"
                            aria-label="Mes de la colegiatura"
                            value={filtros.periodo ?? ''}
                            onChange={(e) =>
                                cambiarFiltros({
                                    periodo: e.target.value || null,
                                })
                            }
                            className={`${claseControl} h-8 w-full sm:w-40`}
                        />
                    </>
                }
                vacio={
                    <Vacio
                        icono={Receipt}
                        titulo="No hay cargos con estos filtros"
                        descripcion={
                            gestiona
                                ? 'Genera las colegiaturas del mes o crea un cargo individual.'
                                : 'Cambia los filtros para ver otros cargos.'
                        }
                        accion={
                            gestiona && (
                                <Button
                                    size="sm"
                                    onClick={() => setGenerando(true)}
                                >
                                    Generar colegiaturas
                                </Button>
                            )
                        }
                    />
                }
            />
            <Paginacion pagina={cargos} />

            {gestiona && (
                <>
                    <GenerarColegiaturas
                        abierto={generando}
                        alCambiar={setGenerando}
                        conceptos={conceptos}
                        niveles={niveles}
                        grupos={grupos}
                    />
                    <CargoIndividual
                        abierto={creando}
                        alCambiar={setCreando}
                        conceptos={conceptos}
                    />
                </>
            )}

            <Confirmar
                abierto={confirmarRecargos}
                alCambiar={setConfirmarRecargos}
                titulo="Aplicar recargos por vencimiento"
                descripcion={
                    recargos === undefined
                        ? 'Calculando los cargos vencidos…'
                        : recargos.cargos === 0
                          ? 'No hay cargos vencidos sin recargo. Los recargos se aplican una sola vez por cargo.'
                          : `Se agregará el recargo de su concepto a ${formatoNumero(recargos.cargos)} cargos vencidos, por ${formatoMoneda(recargos.total)} en total. Se aplica una sola vez por cargo.`
                }
                accion="Aplicar recargos"
                procesando={aplicandoRecargos}
                alConfirmar={aplicarRecargos}
            />

            <Confirmar
                abierto={porCancelar !== null}
                alCambiar={(a) => !a && setPorCancelar(null)}
                titulo="Cancelar cargo"
                descripcion={
                    porCancelar
                        ? `«${porCancelar.descripcion}» de ${porCancelar.alumno?.nombre ?? 'el alumno'} por ${formatoMoneda(porCancelar.total)}. El cargo queda en el historial como cancelado.`
                        : undefined
                }
                accion="Cancelar cargo"
                peligro
                procesando={formCancelar.processing}
                alConfirmar={cancelarCargo}
            >
                <Campo
                    etiqueta="Motivo"
                    requerido
                    error={formCancelar.errors.motivo}
                >
                    {(p) => (
                        <textarea
                            {...p}
                            rows={3}
                            maxLength={300}
                            value={formCancelar.data.motivo}
                            onChange={(e) =>
                                formCancelar.setData('motivo', e.target.value)
                            }
                            className={`${claseControl} h-auto py-2`}
                        />
                    )}
                </Campo>
            </Confirmar>
        </>
    );
}
