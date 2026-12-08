import { Link, useForm } from '@inertiajs/react';
import { BadgePercent, LoaderCircle, Plus, UserRound } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BuscadorAlumno } from '@/components/finanzas/buscador-alumno';
import { cambiarFiltros } from '@/components/finanzas/filtros';
import {
    BusquedaServidor,
    FiltroSegmentado,
} from '@/components/sistema/busqueda';
import { Campo, claseControl } from '@/components/sistema/campo';
import { CampoPorcentaje } from '@/components/sistema/campo-numero';
import { CifraAnimada } from '@/components/sistema/cifra';
import { AvatarIniciales } from '@/components/sistema/avatar-iniciales';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado } from '@/components/sistema/estado';
import { Paginacion } from '@/components/sistema/paginacion';
import { PanelLateral } from '@/components/sistema/panel-lateral';
import { Selector } from '@/components/sistema/selector';
import type { Opcion } from '@/components/sistema/selector';
import { TablaDatos } from '@/components/sistema/tabla-datos';
import type { ColumnDef } from '@/components/sistema/tabla-datos';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import { formatoPorcentaje } from '@/lib/formato';
import { usePermisos } from '@/lib/permisos';
import { cobranza } from '@/routes/finanzas';
import { store, update } from '@/routes/finanzas/becas';
import { show as estadoCuenta } from '@/routes/finanzas/estado-cuenta';
import type { OpcionCatalogo, Paginado } from '@/types/ui';

type BecaFila = {
    id: number;
    tipo: string;
    tipo_etiqueta: string;
    porcentaje: number;
    observaciones: string | null;
    activa: boolean;
    alumno: {
        id: number;
        nombre: string;
        matricula: string;
        grupo: string | null;
    };
};

type Props = {
    becas: Paginado<BecaFila>;
    filtros: { buscar: string; ciclo: number | null; estado: string };
    resumen: { activas: number; promedio: number };
    ciclos: Opcion[];
    tipos: OpcionCatalogo[];
};

export default function Becas({
    becas,
    filtros,
    resumen,
    ciclos,
    tipos,
}: Props) {
    const { puede } = usePermisos();
    const gestiona = puede('finanzas.becas');
    const [editando, setEditando] = useState<BecaFila | 'nueva' | null>(null);

    const columnas = useMemo<ColumnDef<BecaFila>[]>(
        () => [
            {
                id: 'alumno',
                header: 'Alumno',
                meta: { etiqueta: 'Alumno', fija: true },
                cell: ({ row }) => (
                    <div className="flex max-w-[20rem] min-w-0 items-center gap-3">
                        <AvatarIniciales
                            className="hidden sm:grid"
                            nombre={row.original.alumno.nombre}
                        />
                        <div className="min-w-0">
                            <Link
                                href={estadoCuenta.url(row.original.alumno.id)}
                                onClick={(e) => e.stopPropagation()}
                                className="block truncate font-medium hover:underline"
                            >
                                {row.original.alumno.nombre}
                            </Link>
                            <span className="block truncate text-xs text-muted-foreground">
                                {row.original.alumno.matricula}
                                {row.original.alumno.grupo
                                    ? ` · ${row.original.alumno.grupo}`
                                    : ''}
                            </span>
                        </div>
                    </div>
                ),
            },
            {
                accessorKey: 'tipo_etiqueta',
                header: 'Tipo',
                meta: { etiqueta: 'Tipo' },
            },
            {
                accessorKey: 'porcentaje',
                header: 'Descuento',
                meta: { numerica: true, etiqueta: 'Descuento', fija: true },
                cell: ({ row }) => (
                    <span className="inline-flex items-center justify-end gap-2.5">
                        <span
                            aria-hidden="true"
                            className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-muted sm:block"
                        >
                            <span
                                className="block h-full rounded-full bg-primary"
                                style={{
                                    width: `${Math.min(100, row.original.porcentaje)}%`,
                                }}
                            />
                        </span>
                        <span className="w-12 font-semibold">
                            {formatoPorcentaje(row.original.porcentaje / 100)}
                        </span>
                    </span>
                ),
            },
            {
                accessorKey: 'observaciones',
                header: 'Observaciones',
                meta: { etiqueta: 'Observaciones' },
                cell: ({ row }) => (
                    <span className="block max-w-[18rem] truncate text-muted-foreground">
                        {row.original.observaciones ?? '—'}
                    </span>
                ),
            },
            {
                accessorKey: 'activa',
                header: 'Estado',
                meta: { etiqueta: 'Estado' },
                cell: ({ row }) =>
                    row.original.activa ? (
                        <Estado tono="exito">Activa</Estado>
                    ) : (
                        <Estado tono="neutro">Inactiva</Estado>
                    ),
            },
        ],
        [],
    );

    return (
        <>
            <EncabezadoPagina
                titulo="Becas y descuentos"
                migas={[
                    { titulo: 'Finanzas', href: cobranza.url() },
                    { titulo: 'Becas y descuentos' },
                ]}
                descripcion="Se descuentan solas de cada colegiatura."
                acciones={
                    gestiona && (
                        <Button onClick={() => setEditando('nueva')}>
                            <Plus aria-hidden="true" />
                            Otorgar beca
                        </Button>
                    )
                }
            />

            <div className="mb-5 flex flex-wrap gap-x-10 gap-y-3">
                <div>
                    <p className="text-[13px] text-muted-foreground">
                        Becas activas
                    </p>
                    <p className="font-display text-[1.6rem] font-bold tracking-tight">
                        <CifraAnimada valor={resumen.activas} />
                    </p>
                </div>
                <div>
                    <p className="text-[13px] text-muted-foreground">
                        Descuento promedio
                    </p>
                    <p className="font-display text-[1.6rem] font-bold tracking-tight">
                        <CifraAnimada
                            valor={resumen.promedio / 100}
                            formato="porcentaje"
                        />
                    </p>
                </div>
            </div>

            <TablaDatos
                columnas={columnas}
                datos={becas.data}
                idFila={(b) => String(b.id)}
                alSeleccionarFila={gestiona ? (b) => setEditando(b) : undefined}
                claveAlmacen="finanzas-becas"
                visibilidadInicial={{ observaciones: false }}
                herramientas={
                    <>
                        <BusquedaServidor
                            valorInicial={filtros.buscar}
                            marcador="Buscar alumno"
                            className="sm:max-w-60"
                        />
                        <FiltroSegmentado
                            parametro="estado"
                            valor={filtros.estado}
                            opciones={[
                                { valor: '', etiqueta: 'Todas' },
                                { valor: 'activas', etiqueta: 'Activas' },
                                { valor: 'inactivas', etiqueta: 'Inactivas' },
                            ]}
                        />
                        <Selector
                            aria-label="Ciclo escolar"
                            opciones={ciclos}
                            valor={filtros.ciclo}
                            alCambiar={(v) => cambiarFiltros({ ciclo: v })}
                            className="w-full sm:w-44 [&_input]:h-8"
                        />
                    </>
                }
                vacio={
                    <Vacio
                        icono={BadgePercent}
                        titulo="No hay becas en este ciclo"
                        descripcion="Otorga la primera beca."
                        accion={
                            gestiona && (
                                <Button
                                    size="sm"
                                    onClick={() => setEditando('nueva')}
                                >
                                    Otorgar beca
                                </Button>
                            )
                        }
                    />
                }
            />
            <Paginacion pagina={becas} />

            {gestiona && (
                <FormularioBeca
                    beca={editando}
                    alCerrar={() => setEditando(null)}
                    ciclos={ciclos}
                    cicloInicial={filtros.ciclo}
                    tipos={tipos}
                />
            )}
        </>
    );
}

function FormularioBeca({
    beca,
    alCerrar,
    ciclos,
    cicloInicial,
    tipos,
}: {
    beca: BecaFila | 'nueva' | null;
    alCerrar: () => void;
    ciclos: Opcion[];
    cicloInicial: number | null;
    tipos: OpcionCatalogo[];
}) {
    const nueva = beca === 'nueva';
    const existente = beca !== null && beca !== 'nueva' ? beca : null;
    const [alumno, setAlumno] = useState<{
        id: number;
        nombre: string;
        matricula: string;
    } | null>(null);
    const form = useForm<{
        alumno_id: number | null;
        ciclo_escolar_id: number | null;
        tipo: string;
        porcentaje: number | null;
        observaciones: string;
        activa: boolean;
        aplicar_pendientes: boolean;
    }>({
        alumno_id: null,
        ciclo_escolar_id: cicloInicial,
        tipo: tipos[0]?.valor ?? '',
        porcentaje: null,
        observaciones: '',
        activa: true,
        aplicar_pendientes: true,
    });
    // Al abrir: precarga la beca a editar o deja el formulario en blanco.
    useEffect(() => {
        if (beca !== null) {
            form.clearErrors();
            setAlumno(existente ? existente.alumno : null);
            form.setData({
                alumno_id: existente?.alumno.id ?? null,
                ciclo_escolar_id: cicloInicial,
                tipo: existente?.tipo ?? tipos[0]?.valor ?? '',
                porcentaje: existente ? existente.porcentaje / 100 : null,
                observaciones: existente?.observaciones ?? '',
                activa: existente?.activa ?? true,
                aplicar_pendientes: true,
            });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [beca]);

    const enviar = (e: React.FormEvent) => {
        e.preventDefault();
        form.transform((d) => ({
            ...d,
            porcentaje:
                d.porcentaje === null
                    ? null
                    : Math.round(d.porcentaje * 10000) / 100,
        }));
        form.submit(existente ? update(existente.id) : store(), {
            preserveScroll: true,
            onSuccess: alCerrar,
        });
    };

    return (
        <PanelLateral
            abierto={beca !== null}
            alCambiar={(a) => !a && alCerrar()}
            titulo={nueva ? 'Otorgar beca' : 'Editar beca'}
            subtitulo={
                existente
                    ? existente.alumno.nombre
                    : 'Descuento porcentual sobre las colegiaturas del ciclo.'
            }
            pie={
                <>
                    <Button variant="ghost" onClick={alCerrar}>
                        Cancelar
                    </Button>
                    <Button
                        type="submit"
                        form="form-beca"
                        disabled={form.processing}
                    >
                        {form.processing && (
                            <LoaderCircle
                                className="animate-spin"
                                aria-hidden="true"
                            />
                        )}
                        {nueva ? 'Otorgar beca' : 'Guardar cambios'}
                    </Button>
                </>
            }
        >
            <form
                id="form-beca"
                onSubmit={enviar}
                noValidate
                className="grid gap-5"
            >
                {nueva && (
                    <>
                        <Campo
                            etiqueta="Alumno"
                            requerido
                            error={form.errors.alumno_id}
                        >
                            {(p) =>
                                alumno ? (
                                    <div className="flex items-center gap-3 rounded-lg border border-border px-3 py-2">
                                        <UserRound
                                            className="size-4 text-muted-foreground"
                                            aria-hidden="true"
                                        />
                                        <span className="min-w-0 flex-1 truncate text-sm font-medium">
                                            {alumno.nombre}{' '}
                                            <span className="font-normal text-muted-foreground">
                                                {alumno.matricula}
                                            </span>
                                        </span>
                                        <button
                                            type="button"
                                            className="text-xs font-medium text-muted-foreground hover:text-foreground"
                                            onClick={() => {
                                                setAlumno(null);
                                                form.setData('alumno_id', null);
                                            }}
                                        >
                                            Cambiar
                                        </button>
                                    </div>
                                ) : (
                                    <BuscadorAlumno
                                        id={p.id}
                                        invalido={Boolean(
                                            form.errors.alumno_id,
                                        )}
                                        alElegir={(a) => {
                                            setAlumno(a);
                                            form.setData('alumno_id', a.id);
                                        }}
                                    />
                                )
                            }
                        </Campo>
                        <Campo
                            etiqueta="Ciclo escolar"
                            requerido
                            error={form.errors.ciclo_escolar_id}
                        >
                            {(p) => (
                                <Selector
                                    id={p.id}
                                    opciones={ciclos}
                                    valor={form.data.ciclo_escolar_id}
                                    alCambiar={(v) =>
                                        form.setData(
                                            'ciclo_escolar_id',
                                            v === null ? null : Number(v),
                                        )
                                    }
                                    invalido={Boolean(
                                        form.errors.ciclo_escolar_id,
                                    )}
                                />
                            )}
                        </Campo>
                    </>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                    <Campo etiqueta="Tipo" requerido error={form.errors.tipo}>
                        {(p) => (
                            <Selector
                                id={p.id}
                                opciones={tipos}
                                valor={form.data.tipo}
                                alCambiar={(v) =>
                                    form.setData('tipo', v ? String(v) : '')
                                }
                            />
                        )}
                    </Campo>
                    <Campo
                        etiqueta="Porcentaje"
                        requerido
                        error={form.errors.porcentaje}
                    >
                        {(p) => (
                            <CampoPorcentaje
                                id={p.id}
                                valor={form.data.porcentaje}
                                alCambiar={(v) => form.setData('porcentaje', v)}
                                invalido={Boolean(form.errors.porcentaje)}
                            />
                        )}
                    </Campo>
                </div>
                <Campo
                    etiqueta="Observaciones"
                    error={form.errors.observaciones}
                >
                    {(p) => (
                        <textarea
                            {...p}
                            rows={3}
                            maxLength={300}
                            value={form.data.observaciones}
                            onChange={(e) =>
                                form.setData('observaciones', e.target.value)
                            }
                            className={`${claseControl} h-auto py-2`}
                        />
                    )}
                </Campo>
                {existente && (
                    <label className="flex min-h-10 items-center gap-3 text-sm">
                        <input
                            type="checkbox"
                            className="size-4 accent-primary"
                            checked={form.data.activa}
                            onChange={(e) =>
                                form.setData('activa', e.target.checked)
                            }
                        />
                        Beca activa
                    </label>
                )}
                <label className="flex min-h-10 items-start gap-3 text-sm">
                    <input
                        type="checkbox"
                        className="mt-0.5 size-4 accent-primary"
                        checked={form.data.aplicar_pendientes}
                        onChange={(e) =>
                            form.setData('aplicar_pendientes', e.target.checked)
                        }
                    />
                    <span>
                        Actualizar también las colegiaturas pendientes del ciclo
                        <span className="block text-xs text-muted-foreground">
                            Solo cargos sin pagos aplicados; los ya pagados no
                            cambian.
                        </span>
                    </span>
                </label>
            </form>
        </PanelLateral>
    );
}
