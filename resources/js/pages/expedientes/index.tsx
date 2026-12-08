import { Link, router } from '@inertiajs/react';
import {
    Briefcase,
    Camera,
    FileCheck2,
    FileText,
    GraduationCap,
} from 'lucide-react';
import { useState } from 'react';
import { NavExpedientes } from '@/components/expedientes/nav-expedientes';
import type { DocumentoExpediente } from '@/components/expedientes/tipos';
import {
    ETIQUETA_ESTADO,
    TONO_ESTADO,
    estadoDocumento,
} from '@/components/expedientes/tipos';
import { VisorDocumento } from '@/components/expedientes/visor-documento';
import {
    BusquedaServidor,
    FiltroSegmentado,
} from '@/components/sistema/busqueda';
import { Indicador } from '@/components/sistema/cifra';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado } from '@/components/sistema/estado';
import { Paginacion } from '@/components/sistema/paginacion';
import type { ColumnDef } from '@/components/sistema/tabla-datos';
import { TablaDatos } from '@/components/sistema/tabla-datos';
import { Vacio } from '@/components/sistema/vacio';
import {
    formatoFecha,
    formatoPorcentaje,
    formatoRelativo,
} from '@/lib/formato';
import { usePermisos } from '@/lib/permisos';
import { cn } from '@/lib/utils';
import type { Paginado } from '@/types/ui';

type Fila = DocumentoExpediente & {
    dueno: {
        tipo: 'alumno' | 'empleado';
        id: number;
        nombre: string;
        clave: string | null;
        href: string | null;
    };
};

type Props = {
    indicadores: {
        alumnos?: { total: number; completos: number };
        empleados?: { total: number; completos: number };
        pendientes: number;
        rechazados: number;
        vencidos: number;
    };
    cola: Paginado<Fila>;
    filtros: { estado: string; tipo: string; buscar: string };
    tipos: ('alumno' | 'empleado')[];
    puedeValidar: boolean;
};

function Completitud({
    etiqueta,
    datos,
    icono: Icono,
}: {
    etiqueta: string;
    datos: { total: number; completos: number };
    icono: typeof GraduationCap;
}) {
    const fraccion = datos.total > 0 ? datos.completos / datos.total : 0;

    return (
        <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
                <Icono className="size-3.5" aria-hidden="true" />
                {etiqueta}
            </p>
            <p className="cifras mt-1 font-display text-[1.9rem] leading-none font-bold tracking-tight">
                {datos.completos}
                <span className="text-base font-semibold text-muted-foreground">
                    {' '}
                    / {datos.total}
                </span>
            </p>
            <div className="mt-2.5 flex items-center gap-2">
                <div
                    className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
                    aria-hidden="true"
                >
                    <div
                        className="absolute inset-y-0 left-0 rounded-full bg-primary"
                        style={{ width: `${fraccion * 100}%` }}
                    />
                </div>
                <span className="cifras text-xs text-muted-foreground">
                    {formatoPorcentaje(fraccion)} completos
                </span>
            </div>
        </div>
    );
}

/**
 * Tablero de expedientes: completitud y cola de revisión de documentos.
 */
export default function PanelExpedientes({
    indicadores,
    cola,
    filtros,
    tipos,
    puedeValidar,
}: Props) {
    const { puede } = usePermisos();
    const [visor, setVisor] = useState<{
        abierto: boolean;
        documento: Fila | null;
    }>({ abierto: false, documento: null });

    const recargar = () => router.reload({ only: ['cola', 'indicadores'] });

    const columnas: ColumnDef<Fila>[] = [
        {
            id: 'documento',
            header: 'Documento',
            meta: { etiqueta: 'Documento', fija: true },
            cell: ({ row }) => (
                <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                        {row.original.origen === 'camara' ? (
                            <Camera
                                className="size-4"
                                aria-label="Foto con cámara"
                            />
                        ) : (
                            <FileText className="size-4" aria-hidden="true" />
                        )}
                    </span>
                    <span className="truncate font-medium">
                        {row.original.nombre}
                    </span>
                </div>
            ),
        },
        {
            id: 'dueno',
            header: 'Expediente de',
            meta: { etiqueta: 'Expediente de' },
            cell: ({ row }) => {
                const d = row.original.dueno;

                return (
                    <div className="min-w-0">
                        {d.href ? (
                            <Link
                                href={d.href}
                                onClick={(e) => e.stopPropagation()}
                                className="truncate hover:underline"
                            >
                                {d.nombre}
                            </Link>
                        ) : (
                            <span>{d.nombre}</span>
                        )}
                        <p className="text-xs text-muted-foreground">
                            {d.tipo === 'alumno' ? 'Alumno' : 'Personal'}
                            {d.clave ? ` · ${d.clave}` : ''}
                        </p>
                    </div>
                );
            },
        },
        {
            id: 'estado',
            header: 'Estado',
            meta: { etiqueta: 'Estado' },
            cell: ({ row }) => {
                const e = estadoDocumento(row.original);

                return (
                    <div className="grid justify-items-start gap-0.5">
                        <Estado tono={TONO_ESTADO[e]}>
                            {ETIQUETA_ESTADO[e]}
                        </Estado>
                        {row.original.vence_en && (
                            <span className="text-xs text-muted-foreground">
                                Vence {formatoFecha(row.original.vence_en)}
                            </span>
                        )}
                    </div>
                );
            },
        },
        {
            id: 'subido',
            header: 'Subido',
            meta: { etiqueta: 'Subido' },
            cell: ({ row }) => (
                <div className="text-sm">
                    {row.original.subido_en
                        ? formatoRelativo(row.original.subido_en)
                        : '—'}
                    {row.original.subido_por && (
                        <p className="text-xs text-muted-foreground">
                            {row.original.subido_por}
                        </p>
                    )}
                </div>
            ),
        },
    ];

    const pendientesTexto =
        filtros.estado === 'pendiente'
            ? 'Nada por validar'
            : 'Sin documentos con este filtro';

    return (
        <>
            <EncabezadoPagina
                titulo="Expedientes"
                descripcion="Documentos por validar, rechazados y vencidos."
                debajo={<NavExpedientes />}
            />

            <div className="mb-8 grid grid-cols-2 gap-x-8 gap-y-6 lg:grid-cols-5">
                {indicadores.alumnos && (
                    <Completitud
                        etiqueta="Alumnos con expediente completo"
                        datos={indicadores.alumnos}
                        icono={GraduationCap}
                    />
                )}
                {indicadores.empleados && (
                    <Completitud
                        etiqueta="Personal con expediente completo"
                        datos={indicadores.empleados}
                        icono={Briefcase}
                    />
                )}
                <Indicador
                    etiqueta="Por validar"
                    valor={indicadores.pendientes}
                    contexto="documentos en la cola"
                />
                <Indicador
                    etiqueta="Rechazados"
                    valor={indicadores.rechazados}
                    contexto="esperan corrección"
                    className={cn(indicadores.rechazados === 0 && 'opacity-60')}
                />
                <Indicador
                    etiqueta="Vencidos"
                    valor={indicadores.vencidos}
                    contexto={
                        indicadores.vencidos > 0 ? (
                            <span className="font-medium text-warning">
                                hay que renovarlos
                            </span>
                        ) : (
                            'todo vigente'
                        )
                    }
                />
            </div>

            <h2 className="mb-3 font-display text-lg font-bold">
                Cola de revisión
            </h2>
            <TablaDatos
                columnas={columnas}
                datos={cola.data}
                idFila={(f) => String(f.id)}
                alSeleccionarFila={(fila) =>
                    setVisor({ abierto: true, documento: fila })
                }
                filaActiva={
                    visor.abierto && visor.documento
                        ? String(visor.documento.id)
                        : null
                }
                claveAlmacen="expedientes-cola"
                visibilidadInicial={
                    typeof window !== 'undefined' && window.innerWidth < 640
                        ? { subido: false }
                        : undefined
                }
                herramientas={
                    <div className="flex flex-wrap items-center gap-2">
                        <BusquedaServidor
                            valorInicial={filtros.buscar}
                            marcador="Buscar documento o persona"
                            soloProps={['cola', 'filtros']}
                        />
                        <FiltroSegmentado
                            parametro="estado"
                            valor={filtros.estado}
                            soloProps={['cola', 'filtros']}
                            opciones={[
                                {
                                    valor: 'pendiente',
                                    etiqueta: 'Por validar',
                                    total: indicadores.pendientes,
                                },
                                {
                                    valor: 'rechazado',
                                    etiqueta: 'Rechazados',
                                    total: indicadores.rechazados,
                                },
                                {
                                    valor: 'vencido',
                                    etiqueta: 'Vencidos',
                                    total: indicadores.vencidos,
                                },
                                { valor: 'todos', etiqueta: 'Todos' },
                            ]}
                        />
                        {tipos.length > 1 && (
                            <FiltroSegmentado
                                parametro="tipo"
                                valor={filtros.tipo}
                                soloProps={['cola', 'filtros']}
                                opciones={[
                                    { valor: '', etiqueta: 'Todos' },
                                    { valor: 'alumno', etiqueta: 'Alumnos' },
                                    { valor: 'empleado', etiqueta: 'Personal' },
                                ]}
                            />
                        )}
                    </div>
                }
                vacio={
                    <Vacio
                        icono={FileCheck2}
                        titulo={
                            filtros.buscar
                                ? 'Ningún documento coincide'
                                : pendientesTexto
                        }
                        descripcion={
                            filtros.estado === 'pendiente' && !filtros.buscar
                                ? 'Los documentos que se suban aparecerán aquí.'
                                : 'Prueba con otro filtro.'
                        }
                    />
                }
            />
            <Paginacion pagina={cola} />

            <VisorDocumento
                abierto={visor.abierto}
                documento={visor.documento}
                alCambiar={(v) => setVisor((x) => ({ ...x, abierto: v }))}
                permisos={{
                    subir: false,
                    validar: puedeValidar,
                    eliminar: puede('expedientes.eliminar'),
                }}
                alActualizar={(d) => {
                    setVisor((x) => ({
                        abierto: true,
                        documento: x.documento
                            ? { ...x.documento, ...d }
                            : null,
                    }));
                    recargar();
                }}
                alEliminar={() => {
                    setVisor((x) => ({ ...x, abierto: false }));
                    recargar();
                }}
            />
        </>
    );
}
