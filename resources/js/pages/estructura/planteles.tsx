import { router, useForm } from '@inertiajs/react';
import {
    LoaderCircle,
    MoreHorizontal,
    Pencil,
    Plus,
    School,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import {
    ErroresGenerales,
    Interruptor,
} from '@/components/escolar/estructura-controles';
import { urlsEscolar } from '@/components/escolar/url';
import { Campo, claseControl } from '@/components/sistema/campo';
import { CampoTelefono } from '@/components/sistema/campo-numero';
import { Confirmar } from '@/components/sistema/confirmar';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado } from '@/components/sistema/estado';
import { PanelLateral } from '@/components/sistema/panel-lateral';
import { SelectorMultiple } from '@/components/sistema/selector';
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
import { formatoNumero } from '@/lib/formato';
import { usePermisos } from '@/lib/permisos';
import type { OpcionCatalogo } from '@/types/ui';

type Plantel = {
    id: number;
    nombre: string;
    clave_ct: string | null;
    niveles: string[];
    direccion: string | null;
    telefono: string | null;
    activo: boolean;
    grados_count: number;
    alumnos_activos: number;
};

type Props = {
    planteles: Plantel[];
    limite: number | null;
    niveles: OpcionCatalogo[];
};

type FormPlantel = {
    nombre: string;
    clave_ct: string;
    niveles: string[];
    direccion: string;
    telefono: string;
    activo: boolean;
};

const vacioForm: FormPlantel = {
    nombre: '',
    clave_ct: '',
    niveles: [],
    direccion: '',
    telefono: '',
    activo: true,
};

function telefonoVisible(t: string | null): string {
    if (!t) {
        return '—';
    }

    const d = t.replace(/\D/g, '');

    return d.length === 10
        ? `${d.slice(0, 2)} ${d.slice(2, 6)} ${d.slice(6)}`
        : t;
}

export default function Planteles({ planteles, limite, niveles }: Props) {
    const { puede } = usePermisos();
    const gestionar = puede('estructura.gestionar');
    const [editando, setEditando] = useState<Plantel | 'nuevo' | null>(null);
    const [eliminando, setEliminando] = useState<Plantel | null>(null);
    const [procesandoEliminar, setProcesandoEliminar] = useState(false);
    const etiquetaNivel = (v: string) =>
        niveles.find((n) => n.valor === v)?.etiqueta ?? v;
    const alLimite = limite !== null && planteles.length >= limite;
    const esMovil = typeof window !== 'undefined' && window.innerWidth < 640;

    const columnas: ColumnDef<Plantel, unknown>[] = [
        {
            id: 'nombre',
            accessorKey: 'nombre',
            header: 'Plantel',
            meta: { etiqueta: 'Plantel', fija: true },
            cell: ({ row }) => (
                <div className="flex min-w-0 items-center gap-3 py-1">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-secondary-foreground">
                        <School className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">
                            {row.original.nombre}
                        </p>
                        <p className="cifras text-xs text-muted-foreground">
                            {row.original.clave_ct ?? 'Sin clave CT'}
                        </p>
                    </div>
                </div>
            ),
        },
        {
            id: 'niveles',
            header: 'Niveles',
            enableSorting: false,
            meta: { etiqueta: 'Niveles' },
            cell: ({ row }) => (
                <div className="flex flex-wrap gap-1">
                    {row.original.niveles.map((n) => (
                        <span
                            key={n}
                            className="inline-flex h-[22px] items-center rounded-md bg-secondary px-2 text-xs font-medium text-secondary-foreground"
                        >
                            {etiquetaNivel(n)}
                        </span>
                    ))}
                </div>
            ),
        },
        {
            id: 'telefono',
            header: 'Teléfono',
            enableSorting: false,
            meta: { etiqueta: 'Teléfono', className: 'whitespace-nowrap' },
            cell: ({ row }) => (
                <span className="cifras text-muted-foreground">
                    {telefonoVisible(row.original.telefono)}
                </span>
            ),
        },
        {
            id: 'grados_count',
            accessorKey: 'grados_count',
            header: 'Grados',
            meta: { etiqueta: 'Grados', numerica: true },
            cell: ({ row }) => formatoNumero(row.original.grados_count),
        },
        {
            id: 'alumnos_activos',
            accessorKey: 'alumnos_activos',
            header: 'Alumnos activos',
            meta: { etiqueta: 'Alumnos activos', numerica: true },
            cell: ({ row }) => formatoNumero(row.original.alumnos_activos),
        },
        {
            id: 'estado',
            header: 'Estado',
            enableSorting: false,
            meta: { etiqueta: 'Estado' },
            cell: ({ row }) =>
                row.original.activo ? (
                    <Estado tono="exito">Activo</Estado>
                ) : (
                    <Estado>Inactivo</Estado>
                ),
        },
        ...(gestionar
            ? [
                  {
                      id: 'acciones',
                      header: () => <span className="sr-only">Acciones</span>,
                      enableSorting: false,
                      enableHiding: false,
                      meta: { className: 'w-12 text-right', fija: true },
                      cell: ({ row }) => (
                          <div onClick={(e) => e.stopPropagation()}>
                              <DropdownMenu>
                                  <DropdownMenuTrigger
                                      className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                                      aria-label={`Acciones de ${row.original.nombre}`}
                                  >
                                      <MoreHorizontal
                                          className="size-4"
                                          aria-hidden="true"
                                      />
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                      <DropdownMenuItem
                                          onSelect={() =>
                                              setEditando(row.original)
                                          }
                                      >
                                          <Pencil aria-hidden="true" />
                                          Editar
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                          variant="destructive"
                                          onSelect={() =>
                                              setEliminando(row.original)
                                          }
                                      >
                                          <Trash2 aria-hidden="true" />
                                          Eliminar
                                      </DropdownMenuItem>
                                  </DropdownMenuContent>
                              </DropdownMenu>
                          </div>
                      ),
                  } satisfies ColumnDef<Plantel, unknown>,
              ]
            : []),
    ];

    const eliminar = () => {
        if (!eliminando) {
            return;
        }

        router.delete(urlsEscolar.plantel(eliminando.id), {
            preserveScroll: true,
            onStart: () => setProcesandoEliminar(true),
            onFinish: () => {
                setProcesandoEliminar(false);
                setEliminando(null);
            },
        });
    };

    return (
        <>
            <EncabezadoPagina
                titulo="Planteles"
                migas={[{ titulo: 'Académico' }, { titulo: 'Planteles' }]}
                descripcion={
                    limite !== null ? (
                        <>
                            <span className="cifras font-medium text-foreground">
                                {planteles.length}
                            </span>{' '}
                            de{' '}
                            <span className="cifras font-medium text-foreground">
                                {limite}
                            </span>{' '}
                            planteles incluidos en tu plan.
                        </>
                    ) : (
                        'Sedes de tu institución, con los niveles que imparte cada una.'
                    )
                }
                acciones={
                    gestionar && (
                        <Button
                            onClick={() => setEditando('nuevo')}
                            disabled={alLimite}
                            title={
                                alLimite
                                    ? 'Llegaste al límite de planteles de tu plan'
                                    : undefined
                            }
                        >
                            <Plus aria-hidden="true" />
                            Agregar plantel
                        </Button>
                    )
                }
            />

            <ErroresGenerales claves={['plantel']} />

            {gestionar && alLimite && (
                <p className="mb-4 rounded-lg border border-border bg-laton-200/40 px-3 py-2.5 text-sm text-foreground">
                    Llegaste al límite de {limite}{' '}
                    {limite === 1 ? 'plantel' : 'planteles'} de tu plan. Para
                    agregar otro, solicita ampliar tu plan.
                </p>
            )}

            <TablaDatos
                columnas={columnas}
                datos={planteles}
                idFila={(p) => String(p.id)}
                alSeleccionarFila={
                    gestionar ? (p) => setEditando(p) : undefined
                }
                claveAlmacen="estructura-planteles"
                visibilidadInicial={
                    esMovil
                        ? {
                              niveles: false,
                              telefono: false,
                              grados_count: false,
                              alumnos_activos: false,
                          }
                        : undefined
                }
                vacio={
                    <Vacio
                        icono={School}
                        titulo="Aún no hay planteles"
                        descripcion="Agrega tu primer plantel para crear grados, grupos y dar de alta alumnos."
                        accion={
                            gestionar && (
                                <Button
                                    onClick={() => setEditando('nuevo')}
                                    disabled={alLimite}
                                >
                                    <Plus aria-hidden="true" />
                                    Agregar plantel
                                </Button>
                            )
                        }
                    />
                }
            />

            {editando !== null && (
                <FormularioPlantel
                    key={editando === 'nuevo' ? 'nuevo' : editando.id}
                    plantel={editando === 'nuevo' ? null : editando}
                    niveles={niveles}
                    alCerrar={() => setEditando(null)}
                />
            )}

            <Confirmar
                abierto={eliminando !== null}
                alCambiar={(a) => !a && setEliminando(null)}
                titulo={`¿Eliminar ${eliminando?.nombre ?? 'el plantel'}?`}
                descripcion="Se eliminan también sus grados y grupos vacíos. Si el plantel tiene alumnos registrados no se podrá eliminar: desactívalo para conservar su historial."
                accion="Eliminar plantel"
                peligro
                procesando={procesandoEliminar}
                alConfirmar={eliminar}
            />
        </>
    );
}

function FormularioPlantel({
    plantel,
    niveles,
    alCerrar,
}: {
    plantel: Plantel | null;
    niveles: OpcionCatalogo[];
    alCerrar: () => void;
}) {
    const [abierto, setAbierto] = useState(true);
    const form = useForm<FormPlantel>(
        plantel
            ? {
                  nombre: plantel.nombre,
                  clave_ct: plantel.clave_ct ?? '',
                  niveles: plantel.niveles,
                  direccion: plantel.direccion ?? '',
                  telefono: plantel.telefono ?? '',
                  activo: plantel.activo,
              }
            : vacioForm,
    );

    const cerrar = () => {
        setAbierto(false);
        window.setTimeout(alCerrar, 220);
    };

    const enviar = (e: React.FormEvent) => {
        e.preventDefault();
        const opciones = { preserveScroll: true, onSuccess: cerrar };

        if (plantel) {
            form.put(urlsEscolar.plantel(plantel.id), opciones);
        } else {
            form.post(urlsEscolar.planteles, opciones);
        }
    };

    return (
        <PanelLateral
            abierto={abierto}
            alCambiar={(a) => !a && cerrar()}
            titulo={plantel ? 'Editar plantel' : 'Agregar plantel'}
            subtitulo={
                plantel
                    ? plantel.nombre
                    : 'Datos de la sede y niveles que imparte.'
            }
            ancho="sm"
            pie={
                <>
                    <Button
                        variant="ghost"
                        onClick={cerrar}
                        disabled={form.processing}
                    >
                        Cancelar
                    </Button>
                    <Button
                        type="submit"
                        form="form-plantel"
                        disabled={form.processing}
                    >
                        {form.processing && (
                            <LoaderCircle
                                className="animate-spin"
                                aria-hidden="true"
                            />
                        )}
                        {plantel ? 'Guardar cambios' : 'Agregar plantel'}
                    </Button>
                </>
            }
        >
            <form
                id="form-plantel"
                onSubmit={enviar}
                className="grid gap-4"
                noValidate
            >
                <Campo etiqueta="Nombre" requerido error={form.errors.nombre}>
                    {(p) => (
                        <input
                            {...p}
                            value={form.data.nombre}
                            onChange={(e) =>
                                form.setData('nombre', e.target.value)
                            }
                            className={claseControl}
                            maxLength={120}
                            autoFocus
                        />
                    )}
                </Campo>
                <Campo
                    etiqueta="Clave de centro de trabajo"
                    ayuda="Clave SEP de 10 caracteres, p. ej. 14PPR0123A."
                    error={form.errors.clave_ct}
                >
                    {(p) => (
                        <input
                            {...p}
                            value={form.data.clave_ct}
                            onChange={(e) =>
                                form.setData(
                                    'clave_ct',
                                    e.target.value.toUpperCase(),
                                )
                            }
                            className={`${claseControl} cifras uppercase`}
                            maxLength={20}
                        />
                    )}
                </Campo>
                <Campo
                    etiqueta="Niveles que imparte"
                    requerido
                    error={
                        form.errors.niveles ??
                        (form.errors as Record<string, string>)['niveles.0']
                    }
                >
                    {(p) => (
                        <SelectorMultiple
                            id={p.id}
                            aria-label="Niveles que imparte"
                            opciones={niveles}
                            valores={form.data.niveles}
                            alCambiar={(v) =>
                                form.setData('niveles', v.map(String))
                            }
                            marcador="Elige uno o más niveles"
                        />
                    )}
                </Campo>
                <Campo etiqueta="Dirección" error={form.errors.direccion}>
                    {(p) => (
                        <textarea
                            {...p}
                            value={form.data.direccion}
                            onChange={(e) =>
                                form.setData('direccion', e.target.value)
                            }
                            rows={2}
                            maxLength={250}
                            className={`${claseControl} h-auto py-2`}
                        />
                    )}
                </Campo>
                <Campo etiqueta="Teléfono" error={form.errors.telefono}>
                    {(p) => (
                        <CampoTelefono
                            id={p.id}
                            aria-describedby={p['aria-describedby']}
                            invalido={Boolean(form.errors.telefono)}
                            valor={form.data.telefono}
                            alCambiar={(v) => form.setData('telefono', v)}
                        />
                    )}
                </Campo>
                <Interruptor
                    id="plantel-activo"
                    etiqueta="Plantel activo"
                    descripcion="Un plantel inactivo no aparece al dar de alta alumnos."
                    activo={form.data.activo}
                    alCambiar={(v) => form.setData('activo', v)}
                />
            </form>
        </PanelLateral>
    );
}
