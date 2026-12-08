import { Link, router } from '@inertiajs/react';
import {
    ArrowRightLeft,
    Download,
    GraduationCap,
    MoreHorizontal,
    Plus,
    UserMinus,
    X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
    DialogoBaja,
    DialogoCambiarGrupo,
} from '@/components/escolar/dialogos-alumno';
import { PanelAlumno } from '@/components/escolar/panel-alumno';
import type {
    AlumnoFila,
    OpcionGrupo,
    OpcionPlantel,
} from '@/components/escolar/tipos';
import { aplicarFiltros, urlsEscolar } from '@/components/escolar/url';
import {
    BusquedaServidor,
    FiltroSegmentado,
} from '@/components/sistema/busqueda';
import { AvatarIniciales } from '@/components/sistema/avatar-iniciales';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado, tonoPorEstado } from '@/components/sistema/estado';
import { Paginacion } from '@/components/sistema/paginacion';
import { Selector } from '@/components/sistema/selector';
import type { ColumnDef } from '@/components/sistema/tabla-datos';
import { TablaDatos } from '@/components/sistema/tabla-datos';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatoFecha, formatoNumero } from '@/lib/formato';
import { usePermisos } from '@/lib/permisos';
import type { OpcionCatalogo, Paginado } from '@/types/ui';

type Filtros = {
    buscar: string;
    plantel: string;
    nivel: string;
    grupo: string;
    estatus: string;
    orden: string;
    dir: 'asc' | 'desc';
};

type Props = {
    alumnos: Paginado<AlumnoFila>;
    filtros: Filtros;
    conteos: Record<
        'activo' | 'baja_temporal' | 'baja' | 'egresado' | 'todos',
        number
    >;
    opciones: {
        planteles: OpcionPlantel[];
        niveles: OpcionCatalogo[];
        grupos: OpcionGrupo[];
    };
    datosSensibles: boolean;
};

const esMovil = () =>
    typeof window !== 'undefined' &&
    window.matchMedia('(max-width: 767px)').matches;

export default function AlumnosIndex({
    alumnos,
    filtros,
    conteos,
    opciones,
    datosSensibles,
}: Props) {
    const { puede } = usePermisos();
    const [activo, setActivo] = useState<AlumnoFila | null>(null);
    const [baja, setBaja] = useState<AlumnoFila | null>(null);
    const [mover, setMover] = useState<{
        alumnos: AlumnoFila[];
        limpiar?: () => void;
    } | null>(null);
    const [movil] = useState(esMovil);

    const gruposFiltrables = opciones.grupos.filter(
        (g) =>
            (filtros.plantel === '' ||
                String(g.plantel_id) === filtros.plantel) &&
            (filtros.nivel === '' || g.nivel === filtros.nivel),
    );
    const hayFiltros =
        filtros.buscar !== '' ||
        filtros.plantel !== '' ||
        filtros.nivel !== '' ||
        filtros.grupo !== '';

    const columnas = useMemo<ColumnDef<AlumnoFila, unknown>[]>(
        () => [
            {
                id: 'matricula',
                accessorKey: 'matricula',
                header: 'Matrícula',
                meta: { etiqueta: 'Matrícula', className: 'w-28' },
                cell: ({ row }) => (
                    <span className="cifras text-[13px] text-muted-foreground">
                        {row.original.matricula}
                    </span>
                ),
            },
            {
                id: 'apellido_paterno',
                accessorFn: (a) => a.nombre_completo,
                header: 'Alumno',
                meta: { etiqueta: 'Alumno', fija: true },
                enableHiding: false,
                cell: ({ row }) => (
                    <div className="flex min-w-0 items-center gap-3 py-1">
                        <AvatarIniciales
                            className="hidden sm:grid"
                            nombre={`${row.original.nombre} ${row.original.apellido_paterno}`}
                        />
                        <div className="min-w-0">
                            <Link
                                href={urlsEscolar.alumno(row.original.id)}
                                onClick={(e) => e.stopPropagation()}
                                className="block truncate font-medium text-foreground hover:underline"
                            >
                                {row.original.apellido_paterno}{' '}
                                {row.original.apellido_materno}{' '}
                                {row.original.nombre}
                            </Link>
                            <span className="block truncate text-xs text-muted-foreground md:hidden">
                                {[
                                    row.original.matricula,
                                    row.original.grupo?.etiqueta,
                                ]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </span>
                        </div>
                    </div>
                ),
            },
            {
                id: 'grupo',
                header: 'Grupo',
                enableSorting: false,
                meta: { etiqueta: 'Grupo' },
                cell: ({ row }) =>
                    row.original.grupo?.etiqueta ?? (
                        <span className="text-muted-foreground">
                            Sin inscripción
                        </span>
                    ),
            },
            {
                id: 'nivel',
                header: 'Nivel',
                enableSorting: false,
                meta: { etiqueta: 'Nivel' },
                cell: ({ row }) => row.original.grupo?.nivel_etiqueta ?? '—',
            },
            {
                id: 'plantel',
                header: 'Plantel',
                enableSorting: false,
                meta: { etiqueta: 'Plantel' },
                cell: ({ row }) => (
                    <span className="whitespace-nowrap">
                        {row.original.plantel?.nombre}
                    </span>
                ),
            },
            {
                id: 'curp',
                header: 'CURP',
                enableSorting: false,
                meta: { etiqueta: 'CURP' },
                cell: ({ row }) => (
                    <span className="font-mono text-[12.5px] text-muted-foreground">
                        {row.original.curp ?? '—'}
                    </span>
                ),
            },
            {
                id: 'tutor',
                header: 'Tutor responsable',
                enableSorting: false,
                meta: { etiqueta: 'Tutor responsable' },
                cell: ({ row }) =>
                    row.original.tutor_responsable ?? (
                        <span className="text-muted-foreground">Sin tutor</span>
                    ),
            },
            {
                id: 'fecha_ingreso',
                accessorKey: 'fecha_ingreso',
                header: 'Ingreso',
                meta: { etiqueta: 'Fecha de ingreso' },
                cell: ({ row }) => (
                    <span className="cifras whitespace-nowrap">
                        {formatoFecha(row.original.fecha_ingreso)}
                    </span>
                ),
            },
            {
                id: 'estatus',
                header: 'Estatus',
                enableSorting: false,
                meta: { etiqueta: 'Estatus' },
                cell: ({ row }) => (
                    <Estado tono={tonoPorEstado[row.original.estatus]}>
                        {row.original.estatus_etiqueta}
                    </Estado>
                ),
            },
            {
                id: 'acciones',
                header: () => <span className="sr-only">Acciones</span>,
                enableSorting: false,
                enableHiding: false,
                meta: { className: 'w-12', fija: true },
                cell: ({ row }) => (
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex justify-end"
                    >
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                                aria-label={`Acciones para ${row.original.nombre_completo}`}
                            >
                                <MoreHorizontal
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52">
                                <DropdownMenuItem asChild>
                                    <Link
                                        href={urlsEscolar.alumno(
                                            row.original.id,
                                        )}
                                    >
                                        Abrir expediente
                                    </Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    onSelect={() => setActivo(row.original)}
                                >
                                    Ver resumen
                                </DropdownMenuItem>
                                {puede('inscripciones.gestionar') &&
                                    row.original.estatus === 'activo' && (
                                        <DropdownMenuItem
                                            onSelect={() =>
                                                setMover({
                                                    alumnos: [row.original],
                                                })
                                            }
                                        >
                                            Cambiar de grupo
                                        </DropdownMenuItem>
                                    )}
                                {puede('alumnos.baja') &&
                                    row.original.estatus === 'activo' && (
                                        <>
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem
                                                className="text-danger focus:text-danger"
                                                onSelect={() =>
                                                    setBaja(row.original)
                                                }
                                            >
                                                Dar de baja
                                            </DropdownMenuItem>
                                        </>
                                    )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                ),
            },
        ],
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [],
    );

    const segmentos = [
        { valor: '', etiqueta: 'Activos', total: conteos.activo },
        {
            valor: 'baja_temporal',
            etiqueta: 'Baja temporal',
            total: conteos.baja_temporal,
        },
        { valor: 'baja', etiqueta: 'Bajas', total: conteos.baja },
        { valor: 'egresado', etiqueta: 'Egresados', total: conteos.egresado },
        { valor: 'todos', etiqueta: 'Todos', total: conteos.todos },
    ];

    return (
        <>
            <EncabezadoPagina
                titulo="Alumnos"
                descripcion={`${formatoNumero(conteos.activo)} ${conteos.activo === 1 ? 'alumno activo' : 'alumnos activos'} en la institución.`}
                acciones={
                    <>
                        <Button variant="outline" asChild>
                            <a
                                href={urlsEscolar.exportarFiltrado()}
                                onClick={(e) =>
                                    (e.currentTarget.href =
                                        urlsEscolar.exportarFiltrado())
                                }
                            >
                                <Download aria-hidden="true" />
                                <span className="hidden sm:inline">
                                    Exportar CSV
                                </span>
                                <span className="sm:hidden">CSV</span>
                            </a>
                        </Button>
                        {puede('alumnos.crear') && (
                            <Button asChild>
                                <Link href={urlsEscolar.nuevoAlumno}>
                                    <Plus aria-hidden="true" />
                                    Dar de alta alumno
                                </Link>
                            </Button>
                        )}
                    </>
                }
                debajo={
                    <div className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
                        <FiltroSegmentado
                            opciones={segmentos}
                            valor={filtros.estatus}
                            parametro="estatus"
                        />
                    </div>
                }
            />

            <TablaDatos
                columnas={columnas}
                datos={alumnos.data}
                idFila={(a) => String(a.id)}
                alSeleccionarFila={setActivo}
                filaActiva={activo ? String(activo.id) : null}
                seleccionable
                claveAlmacen={movil ? 'alumnos-movil' : 'alumnos'}
                visibilidadInicial={
                    movil
                        ? {
                              matricula: false,
                              grupo: false,
                              nivel: false,
                              plantel: false,
                              curp: false,
                              tutor: false,
                              fecha_ingreso: false,
                          }
                        : { curp: false, fecha_ingreso: false }
                }
                ordenManual
                orden={[{ id: filtros.orden, desc: filtros.dir === 'desc' }]}
                alOrdenar={(cambio) => {
                    const nuevo =
                        typeof cambio === 'function'
                            ? cambio([
                                  {
                                      id: filtros.orden,
                                      desc: filtros.dir === 'desc',
                                  },
                              ])
                            : cambio;
                    const primero = nuevo[0];
                    aplicarFiltros({
                        orden: primero?.id ?? null,
                        dir: primero?.desc ? 'desc' : null,
                    });
                }}
                herramientas={
                    <>
                        <BusquedaServidor
                            valorInicial={filtros.buscar}
                            marcador={
                                datosSensibles
                                    ? 'Nombre, matrícula o CURP…'
                                    : 'Nombre o matrícula…'
                            }
                            className="w-full sm:max-w-64"
                        />
                        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
                            {opciones.planteles.length > 1 && (
                                <Selector
                                    aria-label="Plantel"
                                    opciones={opciones.planteles}
                                    valor={
                                        filtros.plantel === ''
                                            ? null
                                            : Number(filtros.plantel)
                                    }
                                    alCambiar={(v) =>
                                        aplicarFiltros({
                                            plantel: v,
                                            grupo: null,
                                        })
                                    }
                                    marcador="Plantel"
                                    className="sm:w-44"
                                />
                            )}
                            <Selector
                                aria-label="Nivel"
                                opciones={opciones.niveles}
                                valor={
                                    filtros.nivel === '' ? null : filtros.nivel
                                }
                                alCambiar={(v) =>
                                    aplicarFiltros({ nivel: v, grupo: null })
                                }
                                marcador="Nivel"
                                className="sm:w-36"
                            />
                            <Selector
                                aria-label="Grupo"
                                opciones={gruposFiltrables}
                                valor={
                                    filtros.grupo === ''
                                        ? null
                                        : Number(filtros.grupo)
                                }
                                alCambiar={(v) => aplicarFiltros({ grupo: v })}
                                marcador="Grupo"
                                className="sm:w-40"
                                vacioTexto="No hay grupos en el ciclo actual"
                            />
                        </div>
                        {hayFiltros && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                    router.get(
                                        urlsEscolar.alumnos,
                                        filtros.estatus
                                            ? { estatus: filtros.estatus }
                                            : {},
                                    )
                                }
                            >
                                <X aria-hidden="true" />
                                Limpiar filtros
                            </Button>
                        )}
                    </>
                }
                accionesMasivas={(filas, limpiar) => (
                    <>
                        <button
                            type="button"
                            onClick={() => {
                                window.location.href = urlsEscolar.exportar(
                                    filas.map((f) => f.id),
                                );
                            }}
                            className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 hover:bg-primary-foreground/10"
                        >
                            <Download className="size-4" aria-hidden="true" />
                            <span className="hidden sm:inline">
                                Exportar CSV
                            </span>
                        </button>
                        {puede('inscripciones.gestionar') && (
                            <button
                                type="button"
                                onClick={() =>
                                    setMover({ alumnos: filas, limpiar })
                                }
                                className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 hover:bg-primary-foreground/10"
                            >
                                <ArrowRightLeft
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                <span className="hidden sm:inline">
                                    Cambiar de grupo
                                </span>
                            </button>
                        )}
                    </>
                )}
                vacio={
                    hayFiltros || filtros.estatus !== '' ? (
                        <Vacio
                            icono={UserMinus}
                            titulo="Ningún alumno coincide"
                            descripcion="Prueba con otro nombre o quita algún filtro."
                            accion={
                                <Button
                                    variant="outline"
                                    onClick={() =>
                                        router.get(urlsEscolar.alumnos)
                                    }
                                >
                                    Limpiar filtros
                                </Button>
                            }
                        />
                    ) : (
                        <Vacio
                            icono={GraduationCap}
                            titulo="Todavía no hay alumnos"
                            descripcion="Da de alta al primer alumno para empezar a armar sus expedientes."
                            accion={
                                puede('alumnos.crear') && (
                                    <Button asChild>
                                        <Link href={urlsEscolar.nuevoAlumno}>
                                            Dar de alta alumno
                                        </Link>
                                    </Button>
                                )
                            }
                        />
                    )
                }
            />
            <Paginacion pagina={alumnos} />

            <PanelAlumno
                alumno={activo}
                alCerrar={() => setActivo(null)}
                datosSensibles={datosSensibles}
            />
            {baja && (
                <DialogoBaja
                    alumno={baja}
                    abierto={baja !== null}
                    alCambiar={(v) => !v && setBaja(null)}
                />
            )}
            <DialogoCambiarGrupo
                alumnos={mover?.alumnos ?? []}
                grupos={opciones.grupos}
                abierto={mover !== null}
                alCambiar={(v) => !v && setMover(null)}
                alTerminar={() => mover?.limpiar?.()}
            />
        </>
    );
}
