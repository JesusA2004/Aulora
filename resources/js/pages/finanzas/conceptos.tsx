import { useForm } from '@inertiajs/react';
import { LoaderCircle, Plus, Tags, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Campo, claseControl } from '@/components/sistema/campo';
import {
    CampoCantidad,
    CampoMoneda,
    CampoPorcentaje,
} from '@/components/sistema/campo-numero';
import { Confirmar } from '@/components/sistema/confirmar';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado } from '@/components/sistema/estado';
import { PanelLateral } from '@/components/sistema/panel-lateral';
import { Selector } from '@/components/sistema/selector';
import { TablaDatos } from '@/components/sistema/tabla-datos';
import type { ColumnDef } from '@/components/sistema/tabla-datos';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import { formatoMoneda, formatoNumero, formatoPorcentaje } from '@/lib/formato';
import { cobranza } from '@/routes/finanzas';
import { destroy, store, update } from '@/routes/finanzas/conceptos';
import type { OpcionCatalogo } from '@/types/ui';

type Concepto = {
    id: number;
    nombre: string;
    tipo: string;
    tipo_etiqueta: string;
    monto: string;
    recurrente: boolean;
    recargo_porcentaje: number;
    dia_vencimiento: number | null;
    activo: boolean;
    cargos: number;
};

export default function Conceptos({
    conceptos,
    tipos,
}: {
    conceptos: Concepto[];
    tipos: OpcionCatalogo[];
}) {
    const [editando, setEditando] = useState<Concepto | 'nuevo' | null>(null);

    const columnas = useMemo<ColumnDef<Concepto>[]>(
        () => [
            {
                accessorKey: 'nombre',
                header: 'Concepto',
                meta: { etiqueta: 'Concepto', fija: true },
                cell: ({ row }) => (
                    <div className="min-w-0">
                        <span className="block truncate font-medium">
                            {row.original.nombre}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                            {row.original.tipo_etiqueta}
                            {row.original.recurrente ? ', mensual' : ''}
                        </span>
                    </div>
                ),
            },
            {
                accessorKey: 'monto',
                header: 'Monto',
                meta: { numerica: true, etiqueta: 'Monto', fija: true },
                cell: ({ row }) => (
                    <span className="font-semibold">
                        {formatoMoneda(row.original.monto)}
                    </span>
                ),
            },
            {
                accessorKey: 'recargo_porcentaje',
                header: 'Recargo',
                meta: { numerica: true, etiqueta: 'Recargo' },
                cell: ({ row }) =>
                    row.original.recargo_porcentaje > 0
                        ? formatoPorcentaje(
                              row.original.recargo_porcentaje / 100,
                          )
                        : '—',
            },
            {
                accessorKey: 'dia_vencimiento',
                header: 'Vence el día',
                meta: { numerica: true, etiqueta: 'Vence el día' },
                cell: ({ row }) => row.original.dia_vencimiento ?? '—',
            },
            {
                accessorKey: 'cargos',
                header: 'Cargos',
                meta: { numerica: true, etiqueta: 'Cargos emitidos' },
                cell: ({ row }) => formatoNumero(row.original.cargos),
            },
            {
                accessorKey: 'activo',
                header: 'Estado',
                meta: { etiqueta: 'Estado' },
                cell: ({ row }) =>
                    row.original.activo ? (
                        <Estado tono="exito">Activo</Estado>
                    ) : (
                        <Estado tono="neutro">Inactivo</Estado>
                    ),
            },
        ],
        [],
    );

    return (
        <>
            <EncabezadoPagina
                titulo="Conceptos de cobro"
                migas={[
                    { titulo: 'Finanzas', href: cobranza.url() },
                    { titulo: 'Conceptos de cobro' },
                ]}
                descripcion="Colegiaturas, inscripciones y demás conceptos con su monto, día de vencimiento y recargo."
                acciones={
                    <Button onClick={() => setEditando('nuevo')}>
                        <Plus aria-hidden="true" />
                        Nuevo concepto
                    </Button>
                }
            />
            <TablaDatos
                columnas={columnas}
                datos={conceptos}
                idFila={(c) => String(c.id)}
                alSeleccionarFila={(c) => setEditando(c)}
                columnasConfigurables={false}
                vacio={
                    <Vacio
                        icono={Tags}
                        titulo="Aún no hay conceptos de cobro"
                        descripcion="Crea la colegiatura de cada nivel para poder generar cargos."
                        accion={
                            <Button
                                size="sm"
                                onClick={() => setEditando('nuevo')}
                            >
                                Nuevo concepto
                            </Button>
                        }
                    />
                }
            />
            <FormularioConcepto
                concepto={editando}
                tipos={tipos}
                alCerrar={() => setEditando(null)}
            />
        </>
    );
}

function FormularioConcepto({
    concepto,
    tipos,
    alCerrar,
}: {
    concepto: Concepto | 'nuevo' | null;
    tipos: OpcionCatalogo[];
    alCerrar: () => void;
}) {
    const existente =
        concepto !== null && concepto !== 'nuevo' ? concepto : null;
    const [eliminando, setEliminando] = useState(false);
    const form = useForm<{
        nombre: string;
        tipo: string;
        monto: number | null;
        recurrente: boolean;
        recargo_porcentaje: number | null;
        dia_vencimiento: number | null;
        activo: boolean;
    }>({
        nombre: '',
        tipo: 'colegiatura',
        monto: null,
        recurrente: true,
        recargo_porcentaje: 0,
        dia_vencimiento: 10,
        activo: true,
    });

    useEffect(() => {
        if (concepto === null) {
            return;
        }

        form.clearErrors();
        form.setData({
            nombre: existente?.nombre ?? '',
            tipo: existente?.tipo ?? 'colegiatura',
            monto: existente ? Number(existente.monto) : null,
            recurrente: existente?.recurrente ?? true,
            recargo_porcentaje: existente
                ? existente.recargo_porcentaje / 100
                : 0,
            dia_vencimiento: existente ? existente.dia_vencimiento : 10,
            activo: existente?.activo ?? true,
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [concepto]);

    const enviar = (e: React.FormEvent) => {
        e.preventDefault();
        form.transform((d) => ({
            ...d,
            recargo_porcentaje:
                Math.round((d.recargo_porcentaje ?? 0) * 10000) / 100,
        }));
        form.submit(existente ? update(existente.id) : store(), {
            preserveScroll: true,
            onSuccess: alCerrar,
        });
    };

    const eliminar = () => {
        if (!existente) {
            return;
        }

        form.submit(destroy(existente.id), {
            preserveScroll: true,
            onSuccess: () => {
                setEliminando(false);
                alCerrar();
            },
        });
    };

    return (
        <>
            <PanelLateral
                abierto={concepto !== null}
                alCambiar={(a) => !a && alCerrar()}
                titulo={existente ? existente.nombre : 'Nuevo concepto'}
                subtitulo={
                    existente
                        ? `${formatoNumero(existente.cargos)} cargos emitidos con este concepto`
                        : 'Define cuánto se cobra y cuándo vence.'
                }
                pie={
                    <>
                        {existente && (
                            <Button
                                variant="ghost"
                                className="mr-auto text-danger hover:text-danger"
                                onClick={() => setEliminando(true)}
                            >
                                <Trash2 aria-hidden="true" />
                                {existente.cargos > 0
                                    ? 'Desactivar'
                                    : 'Eliminar'}
                            </Button>
                        )}
                        <Button variant="ghost" onClick={alCerrar}>
                            Cancelar
                        </Button>
                        <Button
                            type="submit"
                            form="form-concepto"
                            disabled={form.processing}
                        >
                            {form.processing && (
                                <LoaderCircle
                                    className="animate-spin"
                                    aria-hidden="true"
                                />
                            )}
                            {existente ? 'Guardar cambios' : 'Crear concepto'}
                        </Button>
                    </>
                }
            >
                <form
                    id="form-concepto"
                    onSubmit={enviar}
                    noValidate
                    className="grid gap-5"
                >
                    <Campo
                        etiqueta="Nombre"
                        requerido
                        error={form.errors.nombre}
                    >
                        {(p) => (
                            <input
                                {...p}
                                className={claseControl}
                                maxLength={120}
                                value={form.data.nombre}
                                onChange={(e) =>
                                    form.setData('nombre', e.target.value)
                                }
                            />
                        )}
                    </Campo>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Campo
                            etiqueta="Tipo"
                            requerido
                            error={form.errors.tipo}
                        >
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
                            etiqueta="Monto"
                            requerido
                            error={form.errors.monto}
                        >
                            {(p) => (
                                <CampoMoneda
                                    id={p.id}
                                    valor={form.data.monto}
                                    alCambiar={(v) => form.setData('monto', v)}
                                    invalido={Boolean(form.errors.monto)}
                                />
                            )}
                        </Campo>
                        <Campo
                            etiqueta="Día de vencimiento"
                            ayuda="Del 1 al 28 de cada mes."
                            error={form.errors.dia_vencimiento}
                        >
                            {(p) => (
                                <CampoCantidad
                                    id={p.id}
                                    minimo={1}
                                    maximo={28}
                                    valor={form.data.dia_vencimiento}
                                    alCambiar={(v) =>
                                        form.setData('dia_vencimiento', v)
                                    }
                                />
                            )}
                        </Campo>
                        <Campo
                            etiqueta="Recargo por vencimiento"
                            ayuda="Porcentaje que se suma una vez al vencer."
                            error={form.errors.recargo_porcentaje}
                        >
                            {(p) => (
                                <CampoPorcentaje
                                    id={p.id}
                                    valor={form.data.recargo_porcentaje}
                                    alCambiar={(v) =>
                                        form.setData('recargo_porcentaje', v)
                                    }
                                    invalido={Boolean(
                                        form.errors.recargo_porcentaje,
                                    )}
                                />
                            )}
                        </Campo>
                    </div>
                    <label className="flex min-h-10 items-center gap-3 text-sm">
                        <input
                            type="checkbox"
                            className="size-4 accent-primary"
                            checked={form.data.recurrente}
                            onChange={(e) =>
                                form.setData('recurrente', e.target.checked)
                            }
                        />
                        Se cobra cada mes
                    </label>
                    <label className="flex min-h-10 items-center gap-3 text-sm">
                        <input
                            type="checkbox"
                            className="size-4 accent-primary"
                            checked={form.data.activo}
                            onChange={(e) =>
                                form.setData('activo', e.target.checked)
                            }
                        />
                        Activo (disponible para nuevos cargos)
                    </label>
                </form>
            </PanelLateral>
            <Confirmar
                abierto={eliminando}
                alCambiar={setEliminando}
                titulo={
                    existente && existente.cargos > 0
                        ? 'Desactivar concepto'
                        : 'Eliminar concepto'
                }
                descripcion={
                    existente && existente.cargos > 0
                        ? 'Tiene cargos emitidos, así que no se elimina: dejará de estar disponible para nuevos cargos.'
                        : 'El concepto se eliminará de forma permanente.'
                }
                accion={
                    existente && existente.cargos > 0
                        ? 'Desactivar concepto'
                        : 'Eliminar concepto'
                }
                peligro
                procesando={form.processing}
                alConfirmar={eliminar}
            />
        </>
    );
}
