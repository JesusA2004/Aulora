import { Link, router } from '@inertiajs/react';
import { Briefcase, Check, Clock, UserPlus } from 'lucide-react';
import { useState } from 'react';
import type {
    CatalogosPersonal,
    Empleado,
} from '@/components/expedientes/formulario-empleado';
import { FormularioEmpleado } from '@/components/expedientes/formulario-empleado';
import {
    BusquedaServidor,
    FiltroSegmentado,
} from '@/components/sistema/busqueda';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado, tonoPorEstado } from '@/components/sistema/estado';
import { Paginacion } from '@/components/sistema/paginacion';
import type { ColumnDef } from '@/components/sistema/tabla-datos';
import { TablaDatos } from '@/components/sistema/tabla-datos';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import { formatoNumero, iniciales } from '@/lib/formato';
import type { Paginado } from '@/types/ui';

type Fila = Empleado & { expediente_completo: boolean; pendientes: number };

type Props = {
    empleados: Paginado<Fila>;
    filtros: {
        buscar: string;
        tipo: string;
        estatus: string;
        plantel: number | null;
    };
    catalogos: CatalogosPersonal;
    totales: Record<string, number>;
    puedeGestionar: boolean;
    siguienteNumero: string;
};

/**
 * Plantilla de personal con el avance de su expediente.
 */
export default function Personal({
    empleados,
    filtros,
    catalogos,
    totales,
    puedeGestionar,
    siguienteNumero,
}: Props) {
    const [alta, setAlta] = useState(false);
    const etiquetaTipo = Object.fromEntries(
        catalogos.tipos.map((t) => [t.valor, t.etiqueta]),
    );
    const etiquetaEstatus = Object.fromEntries(
        catalogos.estatus.map((t) => [t.valor, t.etiqueta]),
    );
    const activos = Object.values(totales).reduce((s, n) => s + Number(n), 0);

    const columnas: ColumnDef<Fila>[] = [
        {
            id: 'nombre',
            header: 'Nombre',
            meta: { etiqueta: 'Nombre', fija: true },
            cell: ({ row }) => (
                <div className="flex min-w-0 items-center gap-3">
                    <span
                        className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground"
                        aria-hidden="true"
                    >
                        {iniciales(
                            `${row.original.nombre} ${row.original.apellido_paterno}`,
                        )}
                    </span>
                    <div className="min-w-0">
                        <Link
                            href={`/personal/${row.original.id}`}
                            className="block truncate font-medium hover:underline"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {row.original.nombre_completo}
                        </Link>
                        <p className="cifras text-xs text-muted-foreground">
                            {row.original.numero_empleado}
                        </p>
                    </div>
                </div>
            ),
        },
        {
            id: 'puesto',
            header: 'Puesto',
            meta: { etiqueta: 'Puesto' },
            cell: ({ row }) => (
                <div className="min-w-0">
                    <p className="truncate">
                        {row.original.puesto ?? etiquetaTipo[row.original.tipo]}
                    </p>
                    <p className="text-xs text-muted-foreground">
                        {etiquetaTipo[row.original.tipo]}
                    </p>
                </div>
            ),
        },
        {
            id: 'plantel',
            header: 'Plantel',
            meta: { etiqueta: 'Plantel' },
            cell: ({ row }) =>
                row.original.plantel ?? (
                    <span className="text-muted-foreground">—</span>
                ),
        },
        {
            id: 'expediente',
            header: 'Expediente',
            meta: { etiqueta: 'Expediente' },
            cell: ({ row }) =>
                row.original.expediente_completo ? (
                    <span className="inline-flex items-center gap-1.5 text-sm text-success">
                        <Check className="size-4" aria-hidden="true" />
                        Completo
                    </span>
                ) : (
                    <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                        {row.original.pendientes > 0 ? (
                            <Clock
                                className="size-4 text-info"
                                aria-hidden="true"
                            />
                        ) : null}
                        {row.original.pendientes > 0
                            ? `${row.original.pendientes} por validar`
                            : 'Incompleto'}
                    </span>
                ),
        },
        {
            id: 'estatus',
            header: 'Estatus',
            meta: { etiqueta: 'Estatus' },
            cell: ({ row }) => (
                <Estado
                    tono={
                        row.original.estatus === 'licencia'
                            ? 'aviso'
                            : (tonoPorEstado[row.original.estatus] ?? 'neutro')
                    }
                >
                    {etiquetaEstatus[row.original.estatus]}
                </Estado>
            ),
        },
    ];

    return (
        <>
            <EncabezadoPagina
                titulo="Personal"
                descripcion={`${formatoNumero(activos)} personas activas: ${catalogos.tipos
                    .filter((t) => totales[t.valor])
                    .map(
                        (t) =>
                            `${totales[t.valor]} ${t.etiqueta.toLowerCase()}${Number(totales[t.valor]) === 1 ? '' : 's'}`,
                    )
                    .join(', ')}.`}
                acciones={
                    puedeGestionar && (
                        <Button onClick={() => setAlta(true)}>
                            <UserPlus aria-hidden="true" />
                            Registrar empleado
                        </Button>
                    )
                }
            />

            <TablaDatos
                columnas={columnas}
                datos={empleados.data}
                idFila={(f) => String(f.id)}
                alSeleccionarFila={(f) => router.visit(`/personal/${f.id}`)}
                claveAlmacen="personal"
                visibilidadInicial={
                    typeof window !== 'undefined' && window.innerWidth < 640
                        ? { plantel: false, puesto: false }
                        : undefined
                }
                herramientas={
                    <div className="flex flex-wrap items-center gap-2">
                        <BusquedaServidor
                            valorInicial={filtros.buscar}
                            marcador="Buscar nombre, número o puesto"
                            soloProps={['empleados', 'filtros']}
                        />
                        <FiltroSegmentado
                            parametro="tipo"
                            valor={filtros.tipo}
                            soloProps={['empleados', 'filtros']}
                            opciones={[
                                { valor: '', etiqueta: 'Todos' },
                                ...catalogos.tipos.map((t) => ({
                                    valor: t.valor,
                                    etiqueta: t.etiqueta,
                                })),
                            ]}
                        />
                        <FiltroSegmentado
                            parametro="estatus"
                            valor={filtros.estatus}
                            soloProps={['empleados', 'filtros']}
                            opciones={[
                                ...catalogos.estatus.map((t) => ({
                                    valor: t.valor,
                                    etiqueta: t.etiqueta,
                                })),
                                { valor: 'todos', etiqueta: 'Todos' },
                            ]}
                        />
                    </div>
                }
                vacio={
                    <Vacio
                        icono={Briefcase}
                        titulo={
                            filtros.buscar
                                ? 'Nadie coincide con la búsqueda'
                                : 'Aún no hay personal registrado'
                        }
                        descripcion={
                            filtros.buscar
                                ? 'Prueba con otro nombre o número.'
                                : 'Registra a docentes y administrativos para llevar su expediente digital.'
                        }
                        accion={
                            puedeGestionar && !filtros.buscar ? (
                                <Button size="sm" onClick={() => setAlta(true)}>
                                    <UserPlus aria-hidden="true" />
                                    Registrar empleado
                                </Button>
                            ) : undefined
                        }
                    />
                }
            />
            <Paginacion pagina={empleados} />

            {puedeGestionar && (
                <FormularioEmpleado
                    abierto={alta}
                    alCambiar={setAlta}
                    catalogos={catalogos}
                    siguienteNumero={siguienteNumero}
                />
            )}
        </>
    );
}
