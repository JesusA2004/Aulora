import { Link, useForm } from '@inertiajs/react';
import {
    ClipboardCheck,
    ClipboardList,
    LoaderCircle,
    MoreHorizontal,
    Plus,
    Repeat2,
    UserPlus,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BuscadorRemoto } from '@/components/escolar/buscador-remoto';
import { Casilla } from '@/components/escolar/formulario-tutor';
import { Ocupacion } from '@/components/escolar/ocupacion';
import type {
    AlumnoBusqueda,
    InscripcionDatos,
    OpcionGrupo,
} from '@/components/escolar/tipos';
import {
    aplicarFiltros,
    obtenerJson,
    urlsEscolar,
} from '@/components/escolar/url';
import { BusquedaServidor } from '@/components/sistema/busqueda';
import { Campo, claseControl } from '@/components/sistema/campo';
import { Confirmar } from '@/components/sistema/confirmar';
import { AvatarIniciales } from '@/components/sistema/avatar-iniciales';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado, tonoPorEstado } from '@/components/sistema/estado';
import { Paginacion } from '@/components/sistema/paginacion';
import { PanelLateral } from '@/components/sistema/panel-lateral';
import type { Opcion } from '@/components/sistema/selector';
import { Selector } from '@/components/sistema/selector';
import { SelectorFecha } from '@/components/sistema/selector-fecha';
import type { ColumnDef } from '@/components/sistema/tabla-datos';
import { TablaDatos } from '@/components/sistema/tabla-datos';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatoFecha, formatoNumero } from '@/lib/formato';
import { usePermisos } from '@/lib/permisos';
import { cn } from '@/lib/utils';
import type { OpcionCatalogo, Paginado } from '@/types/ui';

type Fila = InscripcionDatos & {
    alumno: { id: number; nombre: string; matricula: string; estatus: string };
};

type Props = {
    inscripciones: Paginado<Fila>;
    filtros: {
        ciclo: string;
        grupo: string;
        estado: string;
        tipo: string;
        buscar: string;
    };
    ciclo: { id: number; nombre: string; actual: boolean } | null;
    resumen: {
        activas: number;
        nuevo_ingreso: number;
        reinscripciones: number;
        bajas: number;
        cupo: number;
    };
    opciones: {
        ciclos: Opcion[];
        grupos: OpcionGrupo[];
        todosLosGrupos: OpcionGrupo[];
        tipos: OpcionCatalogo[];
        estados: OpcionCatalogo[];
    };
};

const esMovil = () =>
    typeof window !== 'undefined' &&
    window.matchMedia('(max-width: 767px)').matches;

export default function InscripcionesIndex({
    inscripciones,
    filtros,
    ciclo,
    resumen,
    opciones,
}: Props) {
    const { puede } = usePermisos();
    const [reinscribir, setReinscribir] = useState(false);
    const [inscribir, setInscribir] = useState(false);
    const [baja, setBaja] = useState<Fila | null>(null);
    const [movil] = useState(esMovil);
    const hayFiltros =
        filtros.grupo !== '' ||
        filtros.estado !== '' ||
        filtros.tipo !== '' ||
        filtros.buscar !== '';

    const columnas = useMemo<ColumnDef<Fila, unknown>[]>(
        () => [
            {
                id: 'alumno',
                header: 'Alumno',
                enableSorting: false,
                enableHiding: false,
                meta: { fija: true },
                cell: ({ row }) => (
                    <div className="flex min-w-0 items-center gap-3 py-1">
                        <AvatarIniciales
                            className="hidden sm:grid"
                            nombre={row.original.alumno.nombre}
                        />
                        <div className="min-w-0">
                            <Link
                                href={urlsEscolar.alumno(
                                    row.original.alumno.id,
                                )}
                                className="block truncate font-medium hover:underline"
                            >
                                {row.original.alumno.nombre}
                            </Link>
                            <span className="cifras block truncate text-xs text-muted-foreground">
                                {row.original.alumno.matricula}
                                <span className="md:hidden">
                                    {' '}
                                    · {row.original.grupo?.etiqueta}
                                </span>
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
                cell: ({ row }) => row.original.grupo?.etiqueta,
            },
            {
                id: 'nivel',
                header: 'Nivel',
                enableSorting: false,
                meta: { etiqueta: 'Nivel' },
                cell: ({ row }) => row.original.grupo?.nivel_etiqueta,
            },
            {
                id: 'tipo',
                header: 'Tipo',
                enableSorting: false,
                meta: { etiqueta: 'Tipo' },
                cell: ({ row }) => row.original.tipo_etiqueta,
            },
            {
                id: 'fecha',
                header: 'Fecha',
                enableSorting: false,
                meta: { etiqueta: 'Fecha' },
                cell: ({ row }) => (
                    <span className="cifras whitespace-nowrap">
                        {formatoFecha(row.original.fecha)}
                    </span>
                ),
            },
            {
                id: 'estado',
                header: 'Estado',
                enableSorting: false,
                meta: { etiqueta: 'Estado' },
                cell: ({ row }) => (
                    <span title={row.original.motivo_baja ?? undefined}>
                        <Estado tono={tonoPorEstado[row.original.estado]}>
                            {row.original.estado_etiqueta}
                        </Estado>
                    </span>
                ),
            },
            {
                id: 'acciones',
                header: () => <span className="sr-only">Acciones</span>,
                enableSorting: false,
                enableHiding: false,
                meta: { className: 'w-12', fija: true },
                cell: ({ row }) => (
                    <div className="flex justify-end">
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                                aria-label={`Acciones para ${row.original.alumno.nombre}`}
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
                                            row.original.alumno.id,
                                        )}
                                    >
                                        Abrir expediente
                                    </Link>
                                </DropdownMenuItem>
                                {row.original.estado === 'activa' && (
                                    <DropdownMenuItem
                                        className="text-danger focus:text-danger"
                                        onSelect={() => setBaja(row.original)}
                                    >
                                        Dar de baja inscripción
                                    </DropdownMenuItem>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                ),
            },
        ],
        [],
    );

    const cifras = [
        {
            etiqueta: 'Inscritos',
            valor: resumen.activas,
            contexto:
                resumen.cupo > 0
                    ? `de ${formatoNumero(resumen.cupo)} lugares`
                    : 'sin grupos',
        },
        { etiqueta: 'Nuevo ingreso', valor: resumen.nuevo_ingreso },
        { etiqueta: 'Reinscripciones', valor: resumen.reinscripciones },
        { etiqueta: 'Bajas en el ciclo', valor: resumen.bajas },
    ];

    return (
        <>
            <EncabezadoPagina
                titulo="Inscripciones"
                descripcion={
                    ciclo
                        ? `Ciclo escolar ${ciclo.nombre}${ciclo.actual ? ' (actual)' : ''}.`
                        : 'No hay ciclos escolares. Crea uno en Ciclos escolares.'
                }
                acciones={
                    <>
                        <Button
                            variant="outline"
                            onClick={() => setReinscribir(true)}
                            disabled={opciones.todosLosGrupos.length === 0}
                        >
                            <Repeat2 aria-hidden="true" />
                            Reinscribir grupo
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() => setInscribir(true)}
                            disabled={opciones.grupos.length === 0}
                        >
                            <ClipboardCheck aria-hidden="true" />
                            Inscribir alumno
                        </Button>
                        {puede('alumnos.crear') && (
                            <Button asChild>
                                <Link href={urlsEscolar.nuevoAlumno}>
                                    <Plus aria-hidden="true" />
                                    Nuevo ingreso
                                </Link>
                            </Button>
                        )}
                    </>
                }
                debajo={
                    <div className="flex flex-wrap items-end gap-x-10 gap-y-4">
                        <div className="w-full sm:w-52">
                            <span className="mb-1 block text-xs text-muted-foreground">
                                Ciclo escolar
                            </span>
                            <Selector
                                aria-label="Ciclo escolar"
                                opciones={opciones.ciclos}
                                valor={
                                    filtros.ciclo === ''
                                        ? null
                                        : Number(filtros.ciclo)
                                }
                                alCambiar={(v) =>
                                    v !== null &&
                                    aplicarFiltros({ ciclo: v, grupo: null })
                                }
                                marcador="Elige el ciclo"
                            />
                        </div>
                        <dl className="grid grid-cols-2 gap-x-8 gap-y-3 sm:flex sm:gap-10">
                            {cifras.map((c) => (
                                <div key={c.etiqueta}>
                                    <dt className="text-xs text-muted-foreground">
                                        {c.etiqueta}
                                    </dt>
                                    <dd className="flex items-baseline gap-1.5">
                                        <span className="cifras font-display text-[22px] font-bold">
                                            {formatoNumero(c.valor)}
                                        </span>
                                        {c.contexto && (
                                            <span className="text-xs text-muted-foreground">
                                                {c.contexto}
                                            </span>
                                        )}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                }
            />

            <TablaDatos
                columnas={columnas}
                datos={inscripciones.data}
                idFila={(i) => String(i.id)}
                claveAlmacen={movil ? 'inscripciones-movil' : 'inscripciones'}
                visibilidadInicial={
                    movil
                        ? {
                              grupo: false,
                              nivel: false,
                              tipo: false,
                              fecha: false,
                          }
                        : undefined
                }
                herramientas={
                    <>
                        <BusquedaServidor
                            valorInicial={filtros.buscar}
                            marcador="Alumno o matrícula…"
                            className="w-full sm:max-w-60"
                        />
                        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
                            <Selector
                                aria-label="Grupo"
                                opciones={opciones.grupos}
                                valor={
                                    filtros.grupo === ''
                                        ? null
                                        : Number(filtros.grupo)
                                }
                                alCambiar={(v) => aplicarFiltros({ grupo: v })}
                                marcador="Grupo"
                                className="sm:w-40"
                            />
                            <Selector
                                aria-label="Tipo"
                                opciones={opciones.tipos}
                                valor={
                                    filtros.tipo === '' ? null : filtros.tipo
                                }
                                alCambiar={(v) => aplicarFiltros({ tipo: v })}
                                marcador="Tipo"
                                className="sm:w-40"
                            />
                            <Selector
                                aria-label="Estado"
                                opciones={opciones.estados}
                                valor={
                                    filtros.estado === ''
                                        ? null
                                        : filtros.estado
                                }
                                alCambiar={(v) => aplicarFiltros({ estado: v })}
                                marcador="Estado"
                                className="col-span-2 sm:w-36"
                            />
                        </div>
                    </>
                }
                vacio={
                    <Vacio
                        icono={ClipboardList}
                        titulo={
                            hayFiltros
                                ? 'Ninguna inscripción coincide'
                                : 'Sin inscripciones en este ciclo'
                        }
                        descripcion={
                            hayFiltros
                                ? 'Quita algún filtro para ver más resultados.'
                                : 'Reinscribe grupos o inscribe alumnos nuevos.'
                        }
                    />
                }
            />
            <Paginacion pagina={inscripciones} />

            <PanelReinscripcion
                abierto={reinscribir}
                alCambiar={setReinscribir}
                grupos={opciones.todosLosGrupos}
            />
            <PanelInscribir
                abierto={inscribir}
                alCambiar={setInscribir}
                grupos={opciones.grupos}
                tipos={opciones.tipos}
                ciclo={ciclo}
            />
            <BajaInscripcion fila={baja} alCerrar={() => setBaja(null)} />
        </>
    );
}

function PanelReinscripcion({
    abierto,
    alCambiar,
    grupos,
}: {
    abierto: boolean;
    alCambiar: (v: boolean) => void;
    grupos: OpcionGrupo[];
}) {
    const form = useForm({
        grupo_origen_id: null as number | null,
        grupo_destino_id: null as number | null,
        alumnos: [] as number[],
    });
    const [lista, setLista] = useState<
        { id: number; nombre: string; matricula: string }[] | null
    >(null);
    const [cargando, setCargando] = useState(false);
    const origen = grupos.find((g) => g.valor === form.data.grupo_origen_id);
    const destino = grupos.find((g) => g.valor === form.data.grupo_destino_id);
    const destinos = origen
        ? grupos.filter(
              (g) =>
                  g.ciclo_id !== origen.ciclo_id &&
                  g.plantel_id === origen.plantel_id,
          )
        : [];
    const errorAlumnos = Object.entries(form.errors).find(([k]) =>
        k.startsWith('alumnos'),
    )?.[1];

    useEffect(() => {
        if (!form.data.grupo_origen_id) {
            setLista(null);

            return;
        }

        const control = new AbortController();
        setCargando(true);
        obtenerJson<{ id: number; nombre: string; matricula: string }[]>(
            urlsEscolar.alumnosDeGrupo(form.data.grupo_origen_id),
            control.signal,
        )
            .then((l) => {
                setLista(l);
                form.setData((d) => ({ ...d, alumnos: l.map((a) => a.id) }));
            })
            .catch(() => undefined)
            .finally(() => setCargando(false));

        return () => control.abort();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [form.data.grupo_origen_id]);

    const alternar = (id: number, v: boolean) =>
        form.setData(
            'alumnos',
            v
                ? [...form.data.alumnos, id]
                : form.data.alumnos.filter((x) => x !== id),
        );
    const todos =
        lista !== null &&
        lista.length > 0 &&
        form.data.alumnos.length === lista.length;

    return (
        <PanelLateral
            abierto={abierto}
            alCambiar={alCambiar}
            titulo="Reinscribir grupo"
            subtitulo="Pasa a los alumnos de un grupo al grupo que les corresponde en el siguiente ciclo. Su inscripción anterior queda como concluida."
            pie={
                <>
                    <Button variant="ghost" onClick={() => alCambiar(false)}>
                        Cancelar
                    </Button>
                    <Button
                        disabled={
                            form.processing ||
                            !destino ||
                            form.data.alumnos.length === 0
                        }
                        onClick={() =>
                            form.post(urlsEscolar.reinscripcion, {
                                preserveScroll: true,
                                onSuccess: () => {
                                    form.reset();
                                    alCambiar(false);
                                },
                            })
                        }
                    >
                        {form.processing && (
                            <LoaderCircle
                                className="animate-spin"
                                aria-hidden="true"
                            />
                        )}
                        Reinscribir{' '}
                        {form.data.alumnos.length > 0
                            ? `${form.data.alumnos.length} ${form.data.alumnos.length === 1 ? 'alumno' : 'alumnos'}`
                            : ''}
                    </Button>
                </>
            }
        >
            <div className="grid gap-5">
                <Campo
                    etiqueta="Grupo de origen"
                    requerido
                    error={form.errors.grupo_origen_id}
                >
                    {(p) => (
                        <Selector
                            id={p.id}
                            opciones={grupos}
                            valor={form.data.grupo_origen_id}
                            alCambiar={(v) =>
                                form.setData((d) => ({
                                    ...d,
                                    grupo_origen_id:
                                        v === null ? null : Number(v),
                                    grupo_destino_id: null,
                                    alumnos: [],
                                }))
                            }
                            marcador="Ciclo, plantel y grupo"
                        />
                    )}
                </Campo>
                <Campo
                    etiqueta="Grupo destino"
                    requerido
                    error={
                        form.errors.grupo_destino_id ??
                        (form.errors as Record<string, string>).grupo_id
                    }
                    ayuda={
                        origen && destinos.length === 0
                            ? 'No hay grupos de ese plantel en otro ciclo. Créalos en Grados y grupos.'
                            : 'Del mismo plantel, en otro ciclo escolar.'
                    }
                >
                    {(p) => (
                        <Selector
                            id={p.id}
                            deshabilitado={!origen}
                            opciones={destinos.map((g) => ({
                                ...g,
                                deshabilitada: false,
                            }))}
                            valor={form.data.grupo_destino_id}
                            alCambiar={(v) =>
                                form.setData(
                                    'grupo_destino_id',
                                    v === null ? null : Number(v),
                                )
                            }
                            marcador={
                                origen
                                    ? 'Elige el grupo destino'
                                    : 'Elige primero el grupo de origen'
                            }
                        />
                    )}
                </Campo>
                {destino && (
                    <div>
                        <p className="mb-1 text-xs text-muted-foreground">
                            Ocupación de {destino.etiqueta} después de
                            reinscribir
                        </p>
                        <Ocupacion
                            inscritos={
                                destino.inscritos + form.data.alumnos.length
                            }
                            cupo={destino.cupo}
                        />
                    </div>
                )}

                {origen && (
                    <div className="border-t border-border pt-4">
                        <div className="mb-2 flex items-center justify-between gap-2">
                            <p className="text-[13px] font-medium">
                                Alumnos a reinscribir
                            </p>
                            {lista && lista.length > 0 && (
                                <button
                                    type="button"
                                    className="text-xs font-medium text-primary hover:underline"
                                    onClick={() =>
                                        form.setData(
                                            'alumnos',
                                            todos ? [] : lista.map((a) => a.id),
                                        )
                                    }
                                >
                                    {todos ? 'Quitar todos' : 'Elegir todos'}
                                </button>
                            )}
                        </div>
                        {errorAlumnos && (
                            <p className="mb-2 text-xs font-medium text-danger">
                                {errorAlumnos}
                            </p>
                        )}
                        {cargando && (
                            <p className="flex items-center gap-2 text-sm text-muted-foreground">
                                <LoaderCircle
                                    className="size-4 animate-spin"
                                    aria-hidden="true"
                                />{' '}
                                Cargando alumnos…
                            </p>
                        )}
                        {!cargando && lista?.length === 0 && (
                            <p className="text-sm text-muted-foreground">
                                El grupo no tiene alumnos activos.
                            </p>
                        )}
                        {!cargando && lista && lista.length > 0 && (
                            <ul className="grid gap-2">
                                {lista.map((a) => (
                                    <li key={a.id}>
                                        <Casilla
                                            etiqueta={a.nombre}
                                            ayuda={a.matricula}
                                            marcada={form.data.alumnos.includes(
                                                a.id,
                                            )}
                                            alCambiar={(v) => alternar(a.id, v)}
                                        />
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                )}
            </div>
        </PanelLateral>
    );
}

function PanelInscribir({
    abierto,
    alCambiar,
    grupos,
    tipos,
    ciclo,
}: {
    abierto: boolean;
    alCambiar: (v: boolean) => void;
    grupos: OpcionGrupo[];
    tipos: OpcionCatalogo[];
    ciclo: Props['ciclo'];
}) {
    const form = useForm({
        alumno_id: null as number | null,
        grupo_id: null as number | null,
        tipo: 'nuevo_ingreso',
        fecha: new Date().toISOString().slice(0, 10) as string | null,
    });
    const [alumno, setAlumno] = useState<AlumnoBusqueda | null>(null);
    const opciones = alumno
        ? grupos.filter((g) => g.plantel_id === alumno.plantel_id)
        : grupos;
    const grupo = grupos.find((g) => g.valor === form.data.grupo_id);

    return (
        <PanelLateral
            abierto={abierto}
            alCambiar={alCambiar}
            titulo="Inscribir alumno"
            subtitulo={`Inscribe a un alumno ya registrado en un grupo de ${ciclo?.nombre ?? 'este ciclo'}. Para alumnos nuevos usa «Nuevo ingreso».`}
            pie={
                <>
                    <Button variant="ghost" onClick={() => alCambiar(false)}>
                        Cancelar
                    </Button>
                    <Button
                        disabled={
                            form.processing ||
                            !form.data.alumno_id ||
                            !form.data.grupo_id
                        }
                        onClick={() =>
                            form.post(urlsEscolar.inscripciones, {
                                preserveScroll: true,
                                onSuccess: () => {
                                    form.reset();
                                    setAlumno(null);
                                    alCambiar(false);
                                },
                            })
                        }
                    >
                        <UserPlus aria-hidden="true" />
                        Inscribir alumno
                    </Button>
                </>
            }
        >
            <div className="grid gap-5">
                <div className="grid gap-1.5">
                    <span className="text-[13px] font-medium">
                        Alumno
                        <span className="ml-0.5 text-brass" aria-hidden="true">
                            *
                        </span>
                    </span>
                    <BuscadorRemoto<AlumnoBusqueda>
                        etiqueta="Alumnos encontrados"
                        marcador="Nombre o matrícula…"
                        url={urlsEscolar.buscarAlumnos}
                        elegido={form.data.alumno_id}
                        alElegir={(a) => {
                            setAlumno(a);
                            form.setData((d) => ({
                                ...d,
                                alumno_id: a.id,
                                grupo_id: null,
                            }));
                        }}
                        renderizar={(a) => (
                            <>
                                <span className="block truncate font-medium">
                                    {a.nombre}
                                </span>
                                <span
                                    className={cn(
                                        'block truncate text-xs',
                                        a.grupo
                                            ? 'text-warning'
                                            : 'text-muted-foreground',
                                    )}
                                >
                                    {a.matricula} · {a.plantel} ·{' '}
                                    {a.grupo
                                        ? `Ya inscrito en ${a.grupo}`
                                        : a.estatus_etiqueta}
                                </span>
                            </>
                        )}
                    />
                    {form.errors.alumno_id && (
                        <p className="text-xs font-medium text-danger">
                            {form.errors.alumno_id}
                        </p>
                    )}
                </div>
                <Campo etiqueta="Grupo" requerido error={form.errors.grupo_id}>
                    {(p) => (
                        <Selector
                            id={p.id}
                            opciones={opciones}
                            valor={form.data.grupo_id}
                            alCambiar={(v) =>
                                form.setData(
                                    'grupo_id',
                                    v === null ? null : Number(v),
                                )
                            }
                            marcador="Elige el grupo"
                            vacioTexto="No hay grupos del plantel del alumno en este ciclo"
                        />
                    )}
                </Campo>
                {grupo && (
                    <Ocupacion
                        inscritos={grupo.inscritos}
                        cupo={grupo.cupo}
                        className="max-w-xs"
                    />
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                    <Campo etiqueta="Tipo" requerido error={form.errors.tipo}>
                        {(p) => (
                            <Selector
                                id={p.id}
                                opciones={tipos}
                                valor={form.data.tipo}
                                alCambiar={(v) =>
                                    v !== null &&
                                    form.setData('tipo', String(v))
                                }
                            />
                        )}
                    </Campo>
                    <Campo etiqueta="Fecha" error={form.errors.fecha}>
                        {(p) => (
                            <SelectorFecha
                                id={p.id}
                                valor={form.data.fecha}
                                alCambiar={(v) => form.setData('fecha', v)}
                            />
                        )}
                    </Campo>
                </div>
            </div>
        </PanelLateral>
    );
}

function BajaInscripcion({
    fila,
    alCerrar,
}: {
    fila: Fila | null;
    alCerrar: () => void;
}) {
    const form = useForm({
        fecha: new Date().toISOString().slice(0, 10) as string | null,
        motivo: '',
    });

    return (
        <Confirmar
            abierto={fila !== null}
            alCambiar={(v) => !v && alCerrar()}
            titulo={`Dar de baja la inscripción de ${fila?.alumno.nombre ?? ''}`}
            descripcion={`Libera su lugar en ${fila?.grupo?.etiqueta ?? 'el grupo'}. El alumno sigue activo en la institución; para darlo de baja usa su expediente.`}
            accion="Dar de baja inscripción"
            peligro
            procesando={form.processing}
            alConfirmar={() =>
                fila &&
                form.post(urlsEscolar.bajaInscripcion(fila.id), {
                    preserveScroll: true,
                    onSuccess: () => {
                        form.reset();
                        alCerrar();
                    },
                })
            }
        >
            <div className="grid gap-4">
                <Campo
                    etiqueta="Fecha de baja"
                    requerido
                    error={form.errors.fecha}
                >
                    {(p) => (
                        <SelectorFecha
                            id={p.id}
                            valor={form.data.fecha}
                            alCambiar={(v) => form.setData('fecha', v)}
                        />
                    )}
                </Campo>
                <Campo etiqueta="Motivo" requerido error={form.errors.motivo}>
                    {(p) => (
                        <textarea
                            {...p}
                            rows={3}
                            className={cn(claseControl, 'h-auto py-2')}
                            value={form.data.motivo}
                            onChange={(e) =>
                                form.setData('motivo', e.target.value)
                            }
                        />
                    )}
                </Campo>
            </div>
        </Confirmar>
    );
}
