import { Link, router } from '@inertiajs/react';
import {
    BarChart3,
    Copy,
    FileSpreadsheet,
    FileText,
    LineChart,
    MoreHorizontal,
    PieChart,
    Plus,
    Share2,
    Trash2,
    Users,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { descargar } from '@/components/reportes/http';
import { IconoReporte } from '@/components/reportes/icono';
import type {
    PredefinidoResumen,
    ReporteGuardadoResumen,
    TipoGrafica,
} from '@/components/reportes/tipos';
import { Confirmar } from '@/components/sistema/confirmar';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado } from '@/components/sistema/estado';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { formatoRelativo } from '@/lib/formato';
import {
    constructor as rutaConstructor,
    destroy,
    duplicar,
} from '@/routes/reportes';
import { exportar as exportarGuardado } from '@/routes/reportes/guardados';
import { exportar as exportarPredefinido } from '@/routes/reportes/predefinidos';

type Props = {
    predefinidos: PredefinidoResumen[];
    mios: ReporteGuardadoResumen[];
    compartidos: ReporteGuardadoResumen[];
    fuentes: { clave: string; etiqueta: string }[];
    puedeExportar: boolean;
};

const ICONO_GRAFICA: Partial<Record<TipoGrafica, typeof BarChart3>> = {
    barras: BarChart3,
    pastel: PieChart,
    lineas: LineChart,
};

export default function Reportes({
    predefinidos,
    mios,
    compartidos,
    fuentes,
    puedeExportar,
}: Props) {
    const [eliminar, setEliminar] = useState<ReporteGuardadoResumen | null>(
        null,
    );
    const [procesando, setProcesando] = useState(false);

    return (
        <>
            <EncabezadoPagina
                titulo="Reportes"
                descripcion="Reportes listos para usar y los que armas a tu medida, en PDF y Excel con la identidad de tu institución."
                acciones={
                    fuentes.length > 0 && (
                        <Button asChild>
                            <Link href={rutaConstructor.url()}>
                                <Plus aria-hidden="true" />
                                Crear reporte
                            </Link>
                        </Button>
                    )
                }
            />

            <div className="space-y-10">
                {predefinidos.length > 0 && (
                    <Seccion
                        titulo="Listos para usar"
                        descripcion="Se calculan con los datos de hoy. Ábrelos para ajustarlos y guardarlos como tuyos."
                    >
                        <ul className="grid overflow-hidden rounded-xl border border-border bg-surface shadow-xs md:grid-cols-2 xl:grid-cols-3">
                            {predefinidos.map((p) => {
                                const Grafica = ICONO_GRAFICA[p.grafica];

                                return (
                                    <li
                                        key={p.clave}
                                        className="flex gap-3.5 border-b border-border p-4 last:border-b-0 md:border-r md:[&:nth-child(2n)]:border-r-0 xl:[&:nth-child(2n)]:border-r xl:[&:nth-child(3n)]:border-r-0"
                                    >
                                        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-secondary-foreground">
                                            <IconoReporte
                                                nombre={p.icono}
                                                className="size-5"
                                            />
                                        </span>
                                        <div className="flex min-w-0 flex-1 flex-col">
                                            <Link
                                                href={rutaConstructor.url({
                                                    query: {
                                                        predefinido: p.clave,
                                                    },
                                                })}
                                                className="font-display text-[15px] font-semibold hover:underline focus-visible:underline focus-visible:outline-none"
                                            >
                                                {p.nombre}
                                            </Link>
                                            <p className="mt-0.5 text-sm text-muted-foreground">
                                                {p.descripcion}
                                            </p>
                                            <div className="mt-auto flex items-center gap-2 pt-3">
                                                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                                    {Grafica && (
                                                        <Grafica
                                                            className="size-3.5"
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                    {p.fuente_etiqueta}
                                                </span>
                                                {puedeExportar && (
                                                    <span className="ml-auto flex gap-1">
                                                        <BotonDescarga
                                                            etiqueta={`Descargar ${p.nombre} en PDF`}
                                                            icono={<FileText />}
                                                            texto="PDF"
                                                            alPulsar={() =>
                                                                descargar(
                                                                    exportarPredefinido.url(
                                                                        {
                                                                            clave: p.clave,
                                                                            formato:
                                                                                'pdf',
                                                                        },
                                                                    ),
                                                                )
                                                            }
                                                        />
                                                        <BotonDescarga
                                                            etiqueta={`Descargar ${p.nombre} en Excel`}
                                                            icono={
                                                                <FileSpreadsheet />
                                                            }
                                                            texto="Excel"
                                                            alPulsar={() =>
                                                                descargar(
                                                                    exportarPredefinido.url(
                                                                        {
                                                                            clave: p.clave,
                                                                            formato:
                                                                                'excel',
                                                                        },
                                                                    ),
                                                                )
                                                            }
                                                        />
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    </Seccion>
                )}

                <Seccion
                    titulo="Mis reportes"
                    descripcion={
                        mios.length > 0
                            ? `${mios.length} ${mios.length === 1 ? 'reporte guardado' : 'reportes guardados'}`
                            : undefined
                    }
                >
                    {mios.length === 0 ? (
                        <Vacio
                            className="rounded-xl border border-dashed border-border-strong"
                            titulo="Aún no guardas reportes"
                            descripcion="Arma uno en el constructor o abre un predefinido y guárdalo para tenerlo a un clic."
                            accion={
                                fuentes.length > 0 && (
                                    <Button asChild variant="outline">
                                        <Link href={rutaConstructor.url()}>
                                            <Plus aria-hidden="true" /> Crear
                                            reporte
                                        </Link>
                                    </Button>
                                )
                            }
                        />
                    ) : (
                        <ListaReportes
                            reportes={mios}
                            propios
                            puedeExportar={puedeExportar}
                            alEliminar={setEliminar}
                        />
                    )}
                </Seccion>

                {compartidos.length > 0 && (
                    <Seccion
                        titulo="Compartidos en la institución"
                        descripcion="Los ves con los datos que tu rol permite. Duplícalos para modificarlos."
                    >
                        <ListaReportes
                            reportes={compartidos}
                            propios={false}
                            puedeExportar={puedeExportar}
                            alEliminar={setEliminar}
                        />
                    </Seccion>
                )}
            </div>

            <Confirmar
                abierto={eliminar !== null}
                alCambiar={(v) => !v && setEliminar(null)}
                titulo={`¿Eliminar «${eliminar?.nombre ?? ''}»?`}
                descripcion={
                    eliminar?.compartido
                        ? 'Está compartido: también desaparecerá para el resto de la institución. Los datos no se tocan.'
                        : 'Solo se borra la definición del reporte; los datos no se tocan.'
                }
                accion="Eliminar reporte"
                peligro
                procesando={procesando}
                alConfirmar={() =>
                    eliminar &&
                    router.delete(destroy.url(eliminar.id), {
                        preserveScroll: true,
                        onStart: () => setProcesando(true),
                        onFinish: () => {
                            setProcesando(false);
                            setEliminar(null);
                        },
                    })
                }
            />
        </>
    );
}

function Seccion({
    titulo,
    descripcion,
    children,
}: {
    titulo: string;
    descripcion?: string;
    children: ReactNode;
}) {
    return (
        <section aria-labelledby={`seccion-${titulo}`}>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2
                    id={`seccion-${titulo}`}
                    className="font-display text-lg font-bold tracking-tight"
                >
                    {titulo}
                </h2>
                {descripcion && (
                    <p className="text-sm text-muted-foreground">
                        {descripcion}
                    </p>
                )}
            </div>
            {children}
        </section>
    );
}

function BotonDescarga({
    etiqueta,
    icono,
    texto,
    alPulsar,
}: {
    etiqueta: string;
    icono: ReactNode;
    texto: string;
    alPulsar: () => void;
}) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <Button
                    variant="ghost"
                    size="sm"
                    className="h-10 gap-1.5 px-2 text-muted-foreground hover:text-foreground sm:h-8"
                    aria-label={etiqueta}
                    onClick={alPulsar}
                >
                    {icono}
                    {texto}
                </Button>
            </TooltipTrigger>
            <TooltipContent>{etiqueta}</TooltipContent>
        </Tooltip>
    );
}

function ListaReportes({
    reportes,
    propios,
    puedeExportar,
    alEliminar,
}: {
    reportes: ReporteGuardadoResumen[];
    propios: boolean;
    puedeExportar: boolean;
    alEliminar: (reporte: ReporteGuardadoResumen) => void;
}) {
    return (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
            {reportes.map((r) => (
                <li
                    key={r.id}
                    className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 transition-colors hover:bg-accent/40"
                >
                    <div className="min-w-0 flex-1 basis-60">
                        <Link
                            href={rutaConstructor.url({
                                query: { reporte: r.id },
                            })}
                            className="font-medium hover:underline focus-visible:underline focus-visible:outline-none"
                        >
                            {r.nombre}
                        </Link>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                            <span>
                                {r.fuente_etiqueta ?? 'Fuente sin acceso'}
                            </span>
                            <span>
                                {r.columnas}{' '}
                                {r.columnas === 1 ? 'columna' : 'columnas'}
                            </span>
                            {!propios && r.autor && (
                                <span className="flex items-center gap-1">
                                    <Users
                                        className="size-3"
                                        aria-hidden="true"
                                    />{' '}
                                    {r.autor}
                                </span>
                            )}
                            {r.actualizado && (
                                <span>
                                    Actualizado {formatoRelativo(r.actualizado)}
                                </span>
                            )}
                        </p>
                    </div>
                    {propios && r.compartido && (
                        <Estado tono="marca">
                            <Share2 className="size-3" aria-hidden="true" />{' '}
                            Compartido
                        </Estado>
                    )}
                    <div className="flex items-center gap-1">
                        {puedeExportar && r.fuente_etiqueta && (
                            <>
                                <BotonDescarga
                                    etiqueta={`Descargar ${r.nombre} en PDF`}
                                    icono={<FileText />}
                                    texto="PDF"
                                    alPulsar={() =>
                                        descargar(
                                            exportarGuardado.url({
                                                reporte: r.id,
                                                formato: 'pdf',
                                            }),
                                        )
                                    }
                                />
                                <BotonDescarga
                                    etiqueta={`Descargar ${r.nombre} en Excel`}
                                    icono={<FileSpreadsheet />}
                                    texto="Excel"
                                    alPulsar={() =>
                                        descargar(
                                            exportarGuardado.url({
                                                reporte: r.id,
                                                formato: 'excel',
                                            }),
                                        )
                                    }
                                />
                            </>
                        )}
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="size-10 sm:size-8"
                                    aria-label={`Más acciones de ${r.nombre}`}
                                >
                                    <MoreHorizontal aria-hidden="true" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem asChild>
                                    <Link
                                        href={rutaConstructor.url({
                                            query: { reporte: r.id },
                                        })}
                                    >
                                        {propios ? 'Editar' : 'Abrir'}
                                    </Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    onSelect={() =>
                                        router.post(
                                            duplicar.url(r.id),
                                            {},
                                            { preserveScroll: true },
                                        )
                                    }
                                >
                                    <Copy aria-hidden="true" />{' '}
                                    {propios
                                        ? 'Duplicar'
                                        : 'Duplicar en mis reportes'}
                                </DropdownMenuItem>
                                {propios && (
                                    <>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                            variant="destructive"
                                            onSelect={() => alEliminar(r)}
                                        >
                                            <Trash2 aria-hidden="true" />{' '}
                                            Eliminar
                                        </DropdownMenuItem>
                                    </>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                </li>
            ))}
        </ul>
    );
}
