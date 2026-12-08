import { Link, router, useForm } from '@inertiajs/react';
import {
    CalendarRange,
    Layers,
    LoaderCircle,
    MoreHorizontal,
    Pencil,
    Plus,
    School,
    Sun,
    Sunset,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { ErroresGenerales } from '@/components/escolar/estructura-controles';
import { Ocupacion } from '@/components/escolar/ocupacion';
import { aplicarFiltros, urlsEscolar } from '@/components/escolar/url';
import { Campo, claseControl } from '@/components/sistema/campo';
import { CampoCantidad } from '@/components/sistema/campo-numero';
import { Confirmar } from '@/components/sistema/confirmar';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado } from '@/components/sistema/estado';
import { PanelLateral } from '@/components/sistema/panel-lateral';
import type { Opcion } from '@/components/sistema/selector';
import { Selector } from '@/components/sistema/selector';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatoNumero } from '@/lib/formato';
import { usePermisos } from '@/lib/permisos';
import type { OpcionCatalogo } from '@/types/ui';

type GrupoFila = {
    id: number;
    nombre: string;
    turno: string;
    turno_etiqueta: string;
    cupo: number;
    inscritos: number;
    grado_id: number;
    ciclo_escolar_id: number;
};

type GradoFila = {
    id: number;
    plantel_id: number;
    nivel: string;
    nivel_etiqueta: string;
    nombre: string;
    orden: number;
    grupos_totales: number;
    grupos: GrupoFila[];
};

type Props = {
    planteles: (Opcion & { valor: number })[];
    ciclos: (Opcion & { valor: number })[];
    filtros: { plantel: number | null; ciclo: number | null };
    plantel: { id: number; nombre: string; niveles: string[] } | null;
    ciclo: { id: number; nombre: string; actual: boolean } | null;
    grados: GradoFila[];
    niveles: OpcionCatalogo[];
    turnos: OpcionCatalogo[];
};

type Edicion =
    | { tipo: 'grado'; grado: GradoFila | null }
    | { tipo: 'grupo'; grado: GradoFila; grupo: GrupoFila | null };

type Eliminacion =
    | { tipo: 'grado'; id: number; nombre: string }
    | { tipo: 'grupo'; id: number; nombre: string };

export default function Grupos({
    planteles,
    ciclos,
    filtros,
    plantel,
    ciclo,
    grados,
    niveles,
    turnos,
}: Props) {
    const { puede } = usePermisos();
    const gestionar = puede('estructura.gestionar');
    const [edicion, setEdicion] = useState<Edicion | null>(null);
    const [eliminando, setEliminando] = useState<Eliminacion | null>(null);
    const [procesando, setProcesando] = useState(false);

    const grupos = grados.flatMap((g) => g.grupos);
    const totales = {
        grupos: grupos.length,
        inscritos: grupos.reduce((s, g) => s + g.inscritos, 0),
        cupo: grupos.reduce((s, g) => s + g.cupo, 0),
    };
    const porNivel = niveles
        .map((n) => ({
            ...n,
            grados: grados.filter((g) => g.nivel === n.valor),
        }))
        .filter((n) => n.grados.length > 0);
    const nivelesPlantel = niveles.filter((n) =>
        plantel?.niveles.includes(n.valor),
    );

    const eliminar = () => {
        if (!eliminando) {
            return;
        }

        router.delete(
            eliminando.tipo === 'grado'
                ? urlsEscolar.grado(eliminando.id)
                : urlsEscolar.grupo(eliminando.id),
            {
                preserveScroll: true,
                onStart: () => setProcesando(true),
                onFinish: () => {
                    setProcesando(false);
                    setEliminando(null);
                },
            },
        );
    };

    const filtrosUi = (
        <div className="grid gap-3 sm:flex sm:flex-wrap sm:items-end">
            <div className="grid gap-1.5 sm:w-64">
                <span
                    className="text-[13px] font-medium text-foreground"
                    id="filtro-plantel"
                >
                    Plantel
                </span>
                <Selector
                    aria-label="Plantel"
                    opciones={planteles}
                    valor={filtros.plantel}
                    alCambiar={(v) =>
                        v !== null && aplicarFiltros({ plantel: v })
                    }
                    marcador="Elige un plantel"
                />
            </div>
            <div className="grid gap-1.5 sm:w-56">
                <span className="text-[13px] font-medium text-foreground">
                    Ciclo escolar
                </span>
                <Selector
                    aria-label="Ciclo escolar"
                    opciones={ciclos}
                    valor={filtros.ciclo}
                    alCambiar={(v) =>
                        v !== null && aplicarFiltros({ ciclo: v })
                    }
                    marcador="Elige un ciclo"
                />
            </div>
        </div>
    );

    return (
        <>
            <EncabezadoPagina
                titulo="Grados y grupos"
                migas={[{ titulo: 'Académico' }, { titulo: 'Grados y grupos' }]}
                descripcion="Grupos por ciclo, con cupo y turno."
                acciones={
                    gestionar &&
                    plantel && (
                        <Button
                            onClick={() =>
                                setEdicion({ tipo: 'grado', grado: null })
                            }
                        >
                            <Plus aria-hidden="true" />
                            Agregar grado
                        </Button>
                    )
                }
                debajo={planteles.length > 0 ? filtrosUi : undefined}
            />

            <ErroresGenerales claves={['grado', 'grupo']} />

            {planteles.length === 0 ? (
                <Marco>
                    <Vacio
                        icono={School}
                        titulo="Primero agrega un plantel"
                        descripcion="Los grados y grupos se organizan por plantel."
                        accion={
                            <Button asChild>
                                <Link href={urlsEscolar.planteles}>
                                    Ir a planteles
                                </Link>
                            </Button>
                        }
                    />
                </Marco>
            ) : (
                <>
                    {ciclo && (
                        <div className="mb-5 flex flex-wrap items-baseline gap-x-8 gap-y-2 border-b border-border pb-4">
                            <p className="text-sm text-muted-foreground">
                                {plantel?.nombre} en{' '}
                                <span className="font-medium text-foreground">
                                    {ciclo.nombre}
                                </span>
                                {ciclo.actual && (
                                    <Estado
                                        tono="marca"
                                        className="ml-2 align-middle"
                                    >
                                        Ciclo actual
                                    </Estado>
                                )}
                            </p>
                            <dl className="flex flex-wrap gap-x-8 gap-y-2">
                                <Cifra
                                    etiqueta="Grupos"
                                    valor={formatoNumero(totales.grupos)}
                                />
                                <Cifra
                                    etiqueta="Inscritos"
                                    valor={formatoNumero(totales.inscritos)}
                                />
                                <Cifra
                                    etiqueta="Cupo total"
                                    valor={formatoNumero(totales.cupo)}
                                />
                                <Cifra
                                    etiqueta="Ocupación"
                                    valor={
                                        totales.cupo > 0
                                            ? `${Math.round((totales.inscritos / totales.cupo) * 100)} %`
                                            : '—'
                                    }
                                />
                            </dl>
                        </div>
                    )}

                    {!ciclo && (
                        <Marco className="mb-5">
                            <Vacio
                                compacto
                                icono={CalendarRange}
                                titulo="No hay ciclos escolares"
                                descripcion="Agrega un ciclo escolar para abrir grupos."
                                accion={
                                    <Button asChild variant="outline">
                                        <Link href={urlsEscolar.ciclos}>
                                            Ir a ciclos escolares
                                        </Link>
                                    </Button>
                                }
                            />
                        </Marco>
                    )}

                    {grados.length === 0 ? (
                        <Marco>
                            <Vacio
                                icono={Layers}
                                titulo={`${plantel?.nombre ?? 'Este plantel'} aún no tiene grados`}
                                descripcion="Agrega los grados que imparte (1°, 2°, 3°…) para abrir sus grupos."
                                accion={
                                    gestionar && (
                                        <Button
                                            onClick={() =>
                                                setEdicion({
                                                    tipo: 'grado',
                                                    grado: null,
                                                })
                                            }
                                        >
                                            <Plus aria-hidden="true" />
                                            Agregar grado
                                        </Button>
                                    )
                                }
                            />
                        </Marco>
                    ) : (
                        <div className="grid gap-8">
                            {porNivel.map((nivel) => (
                                <section
                                    key={nivel.valor}
                                    aria-labelledby={`nivel-${nivel.valor}`}
                                >
                                    <h2
                                        id={`nivel-${nivel.valor}`}
                                        className="mb-3 font-display text-lg font-bold text-foreground"
                                    >
                                        {nivel.etiqueta}
                                    </h2>
                                    <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
                                        {nivel.grados.map((grado) => (
                                            <BloqueGrado
                                                key={grado.id}
                                                grado={grado}
                                                ciclo={ciclo}
                                                gestionar={gestionar}
                                                alAgregarGrupo={() =>
                                                    setEdicion({
                                                        tipo: 'grupo',
                                                        grado,
                                                        grupo: null,
                                                    })
                                                }
                                                alEditarGrupo={(grupo) =>
                                                    setEdicion({
                                                        tipo: 'grupo',
                                                        grado,
                                                        grupo,
                                                    })
                                                }
                                                alEliminarGrupo={(grupo) =>
                                                    setEliminando({
                                                        tipo: 'grupo',
                                                        id: grupo.id,
                                                        nombre: `${grado.nombre} ${grupo.nombre}`,
                                                    })
                                                }
                                                alEditar={() =>
                                                    setEdicion({
                                                        tipo: 'grado',
                                                        grado,
                                                    })
                                                }
                                                alEliminar={() =>
                                                    setEliminando({
                                                        tipo: 'grado',
                                                        id: grado.id,
                                                        nombre: grado.nombre,
                                                    })
                                                }
                                            />
                                        ))}
                                    </div>
                                </section>
                            ))}
                        </div>
                    )}
                </>
            )}

            {edicion?.tipo === 'grado' && plantel && (
                <FormularioGrado
                    key={edicion.grado?.id ?? 'nuevo'}
                    grado={edicion.grado}
                    plantel={plantel}
                    niveles={nivelesPlantel}
                    alCerrar={() => setEdicion(null)}
                />
            )}
            {edicion?.tipo === 'grupo' && ciclo && (
                <FormularioGrupo
                    key={edicion.grupo?.id ?? `nuevo-${edicion.grado.id}`}
                    grado={edicion.grado}
                    grupo={edicion.grupo}
                    ciclo={ciclo}
                    turnos={turnos}
                    alCerrar={() => setEdicion(null)}
                />
            )}

            <Confirmar
                abierto={eliminando !== null}
                alCambiar={(a) => !a && setEliminando(null)}
                titulo={
                    eliminando?.tipo === 'grado'
                        ? `¿Eliminar el grado ${eliminando.nombre}?`
                        : `¿Eliminar el grupo ${eliminando?.nombre ?? ''}?`
                }
                descripcion={
                    eliminando?.tipo === 'grado'
                        ? 'Solo se pueden eliminar grados sin grupos en ningún ciclo.'
                        : 'Solo se pueden eliminar grupos que nunca han tenido inscripciones.'
                }
                accion={
                    eliminando?.tipo === 'grado'
                        ? 'Eliminar grado'
                        : 'Eliminar grupo'
                }
                peligro
                procesando={procesando}
                alConfirmar={eliminar}
            />
        </>
    );
}

function Marco({
    children,
    className,
}: {
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <div
            className={`rounded-xl border border-border bg-surface shadow-xs ${className ?? ''}`}
        >
            {children}
        </div>
    );
}

function Cifra({ etiqueta, valor }: { etiqueta: string; valor: string }) {
    return (
        <div>
            <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
            <dd className="cifras font-display text-[22px] leading-tight font-bold text-foreground">
                {valor}
            </dd>
        </div>
    );
}

function MenuAcciones({
    etiqueta,
    alEditar,
    alEliminar,
}: {
    etiqueta: string;
    alEditar: () => void;
    alEliminar: () => void;
}) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                className="grid size-9 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                aria-label={etiqueta}
            >
                <MoreHorizontal className="size-4" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={alEditar}>
                    <Pencil aria-hidden="true" />
                    Editar
                </DropdownMenuItem>
                <DropdownMenuItem variant="destructive" onSelect={alEliminar}>
                    <Trash2 aria-hidden="true" />
                    Eliminar
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

function BloqueGrado({
    grado,
    ciclo,
    gestionar,
    alAgregarGrupo,
    alEditarGrupo,
    alEliminarGrupo,
    alEditar,
    alEliminar,
}: {
    grado: GradoFila;
    ciclo: Props['ciclo'];
    gestionar: boolean;
    alAgregarGrupo: () => void;
    alEditarGrupo: (g: GrupoFila) => void;
    alEliminarGrupo: (g: GrupoFila) => void;
    alEditar: () => void;
    alEliminar: () => void;
}) {
    return (
        <div className="border-b border-border last:border-b-0">
            <div className="flex items-center gap-3 bg-muted/35 px-4 py-2.5 sm:px-5">
                <p className="min-w-0 flex-1 truncate font-medium text-foreground">
                    {grado.nombre}
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                        {grado.grupos.length}{' '}
                        {grado.grupos.length === 1 ? 'grupo' : 'grupos'}
                    </span>
                </p>
                {gestionar && ciclo && (
                    <Button variant="ghost" size="sm" onClick={alAgregarGrupo}>
                        <Plus aria-hidden="true" />
                        <span className="hidden sm:inline">Agregar grupo</span>
                        <span className="sm:hidden">Grupo</span>
                    </Button>
                )}
                {gestionar && (
                    <MenuAcciones
                        etiqueta={`Acciones del grado ${grado.nombre}`}
                        alEditar={alEditar}
                        alEliminar={alEliminar}
                    />
                )}
            </div>
            {grado.grupos.length === 0 ? (
                <p className="px-4 py-3 text-sm text-muted-foreground sm:px-5">
                    {ciclo
                        ? `Sin grupos en ${ciclo.nombre}.`
                        : 'Elige un ciclo escolar para ver sus grupos.'}
                </p>
            ) : (
                <ul className="divide-y divide-border">
                    {grado.grupos.map((g) => (
                        <li
                            key={g.id}
                            className="flex items-center gap-3 px-4 py-2.5 sm:gap-6 sm:px-5"
                        >
                            <div className="flex min-w-0 flex-1 items-center gap-3 sm:w-56 sm:flex-none">
                                <span
                                    aria-hidden="true"
                                    className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary font-display text-sm font-bold text-secondary-foreground"
                                >
                                    {g.nombre.slice(0, 2)}
                                </span>
                                <div className="min-w-0">
                                    <p className="truncate font-medium text-foreground">
                                        {grado.nombre} {g.nombre}
                                    </p>
                                    <p className="flex items-center gap-1 text-xs text-muted-foreground sm:hidden">
                                        {g.turno_etiqueta}
                                    </p>
                                </div>
                            </div>
                            <p className="hidden w-28 shrink-0 items-center gap-1.5 text-sm text-muted-foreground sm:flex">
                                {g.turno === 'vespertino' ? (
                                    <Sunset
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                ) : (
                                    <Sun
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                )}
                                {g.turno_etiqueta}
                            </p>
                            <Ocupacion
                                inscritos={g.inscritos}
                                cupo={g.cupo}
                                className="w-28 shrink-0 sm:w-auto sm:max-w-sm sm:flex-1"
                            />
                            <div className="ml-auto shrink-0">
                                {gestionar ? (
                                    <MenuAcciones
                                        etiqueta={`Acciones del grupo ${grado.nombre} ${g.nombre}`}
                                        alEditar={() => alEditarGrupo(g)}
                                        alEliminar={() => alEliminarGrupo(g)}
                                    />
                                ) : (
                                    <span
                                        className="block size-9"
                                        aria-hidden="true"
                                    />
                                )}
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

function usePanel(alCerrar: () => void) {
    const [abierto, setAbierto] = useState(true);
    const cerrar = () => {
        setAbierto(false);
        window.setTimeout(alCerrar, 220);
    };

    return { abierto, cerrar };
}

function PieFormulario({
    formId,
    procesando,
    accion,
    alCancelar,
}: {
    formId: string;
    procesando: boolean;
    accion: string;
    alCancelar: () => void;
}) {
    return (
        <>
            <Button variant="ghost" onClick={alCancelar} disabled={procesando}>
                Cancelar
            </Button>
            <Button type="submit" form={formId} disabled={procesando}>
                {procesando && (
                    <LoaderCircle className="animate-spin" aria-hidden="true" />
                )}
                {accion}
            </Button>
        </>
    );
}

function FormularioGrado({
    grado,
    plantel,
    niveles,
    alCerrar,
}: {
    grado: GradoFila | null;
    plantel: NonNullable<Props['plantel']>;
    niveles: OpcionCatalogo[];
    alCerrar: () => void;
}) {
    const { abierto, cerrar } = usePanel(alCerrar);
    const form = useForm<{
        plantel_id: number;
        nivel: string;
        nombre: string;
        orden: number | null;
    }>({
        plantel_id: plantel.id,
        nivel: grado?.nivel ?? (niveles.length === 1 ? niveles[0].valor : ''),
        nombre: grado?.nombre ?? '',
        orden: grado?.orden ?? null,
    });

    const enviar = (e: React.FormEvent) => {
        e.preventDefault();
        const opciones = { preserveScroll: true, onSuccess: cerrar };

        if (grado) {
            form.put(urlsEscolar.grado(grado.id), opciones);
        } else {
            form.post(urlsEscolar.grados, opciones);
        }
    };

    return (
        <PanelLateral
            abierto={abierto}
            alCambiar={(a) => !a && cerrar()}
            titulo={grado ? 'Editar grado' : 'Agregar grado'}
            subtitulo={plantel.nombre}
            ancho="sm"
            pie={
                <PieFormulario
                    formId="form-grado"
                    procesando={form.processing}
                    accion={grado ? 'Guardar cambios' : 'Agregar grado'}
                    alCancelar={cerrar}
                />
            }
        >
            <form
                id="form-grado"
                onSubmit={enviar}
                className="grid gap-4"
                noValidate
            >
                <Campo
                    etiqueta="Nivel"
                    requerido
                    error={form.errors.nivel}
                    ayuda="Solo los niveles que imparte el plantel."
                >
                    {(p) => (
                        <Selector
                            id={p.id}
                            aria-describedby={p['aria-describedby']}
                            invalido={Boolean(form.errors.nivel)}
                            opciones={niveles}
                            valor={form.data.nivel || null}
                            alCambiar={(v) =>
                                form.setData(
                                    'nivel',
                                    v === null ? '' : String(v),
                                )
                            }
                            marcador="Elige el nivel"
                        />
                    )}
                </Campo>
                <Campo
                    etiqueta="Nombre del grado"
                    requerido
                    ayuda="Por ejemplo 1°, 2° o Primero."
                    error={form.errors.nombre}
                >
                    {(p) => (
                        <input
                            {...p}
                            value={form.data.nombre}
                            onChange={(e) =>
                                form.setData('nombre', e.target.value)
                            }
                            className={claseControl}
                            maxLength={40}
                        />
                    )}
                </Campo>
                <Campo
                    etiqueta="Orden"
                    ayuda="Posición en listas; si lo dejas vacío va al final."
                    error={form.errors.orden}
                >
                    {(p) => (
                        <CampoCantidad
                            id={p.id}
                            aria-describedby={p['aria-describedby']}
                            minimo={0}
                            maximo={999}
                            valor={form.data.orden}
                            alCambiar={(v) => form.setData('orden', v)}
                        />
                    )}
                </Campo>
            </form>
        </PanelLateral>
    );
}

function FormularioGrupo({
    grado,
    grupo,
    ciclo,
    turnos,
    alCerrar,
}: {
    grado: GradoFila;
    grupo: GrupoFila | null;
    ciclo: NonNullable<Props['ciclo']>;
    turnos: OpcionCatalogo[];
    alCerrar: () => void;
}) {
    const { abierto, cerrar } = usePanel(alCerrar);
    const form = useForm<{
        grado_id: number;
        ciclo_escolar_id: number;
        nombre: string;
        turno: string;
        cupo: number | null;
    }>({
        grado_id: grado.id,
        ciclo_escolar_id: grupo?.ciclo_escolar_id ?? ciclo.id,
        nombre: grupo?.nombre ?? '',
        turno: grupo?.turno ?? 'matutino',
        cupo: grupo?.cupo ?? 30,
    });

    const enviar = (e: React.FormEvent) => {
        e.preventDefault();
        const opciones = { preserveScroll: true, onSuccess: cerrar };

        if (grupo) {
            form.put(urlsEscolar.grupo(grupo.id), opciones);
        } else {
            form.post(urlsEscolar.grupos, opciones);
        }
    };

    return (
        <PanelLateral
            abierto={abierto}
            alCambiar={(a) => !a && cerrar()}
            titulo={
                grupo
                    ? `Editar grupo ${grado.nombre} ${grupo.nombre}`
                    : `Agregar grupo de ${grado.nombre}`
            }
            subtitulo={`${grado.nivel_etiqueta} · ${ciclo.nombre}`}
            ancho="sm"
            pie={
                <PieFormulario
                    formId="form-grupo"
                    procesando={form.processing}
                    accion={grupo ? 'Guardar cambios' : 'Agregar grupo'}
                    alCancelar={cerrar}
                />
            }
        >
            <form
                id="form-grupo"
                onSubmit={enviar}
                className="grid gap-4"
                noValidate
            >
                <Campo
                    etiqueta="Nombre del grupo"
                    requerido
                    ayuda="Por ejemplo A, B o Azul."
                    error={form.errors.nombre ?? form.errors.grado_id}
                >
                    {(p) => (
                        <input
                            {...p}
                            value={form.data.nombre}
                            onChange={(e) =>
                                form.setData(
                                    'nombre',
                                    e.target.value.toUpperCase(),
                                )
                            }
                            className={`${claseControl} uppercase`}
                            maxLength={20}
                        />
                    )}
                </Campo>
                <Campo etiqueta="Turno" requerido error={form.errors.turno}>
                    {(p) => (
                        <Selector
                            id={p.id}
                            invalido={Boolean(form.errors.turno)}
                            opciones={turnos}
                            valor={form.data.turno || null}
                            alCambiar={(v) =>
                                form.setData(
                                    'turno',
                                    v === null ? '' : String(v),
                                )
                            }
                        />
                    )}
                </Campo>
                <Campo
                    etiqueta="Cupo"
                    requerido
                    ayuda={
                        grupo
                            ? `${grupo.inscritos} alumnos inscritos; el cupo no puede ser menor.`
                            : 'Lugares disponibles del grupo.'
                    }
                    error={form.errors.cupo}
                >
                    {(p) => (
                        <CampoCantidad
                            id={p.id}
                            aria-describedby={p['aria-describedby']}
                            invalido={Boolean(form.errors.cupo)}
                            minimo={Math.max(1, grupo?.inscritos ?? 1)}
                            maximo={200}
                            valor={form.data.cupo}
                            alCambiar={(v) => form.setData('cupo', v)}
                        />
                    )}
                </Campo>
            </form>
        </PanelLateral>
    );
}
