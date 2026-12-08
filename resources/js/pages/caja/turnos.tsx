import { Link } from '@inertiajs/react';
import { History, ScanLine } from 'lucide-react';
import { useMemo, useState } from 'react';
import { urlsCaja } from '@/components/caja/api';
import { CortePanel } from '@/components/caja/corte-dialogo';
import { FiltroSegmentado } from '@/components/sistema/busqueda';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado } from '@/components/sistema/estado';
import { Paginacion } from '@/components/sistema/paginacion';
import type { ColumnDef } from '@/components/sistema/tabla-datos';
import { TablaDatos } from '@/components/sistema/tabla-datos';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import { formatoFechaHora, formatoMoneda } from '@/lib/formato';
import { usePermisos } from '@/lib/permisos';
import { cn } from '@/lib/utils';
import type { Paginado } from '@/types/ui';

type FilaTurno = {
    id: number;
    cajero: string;
    abierto_en: string;
    cerrado_en: string | null;
    estado: 'abierto' | 'cerrado';
    fondo_inicial: string;
    efectivo_contado: string | null;
    diferencia: string | null;
    total_ventas: string;
    num_ventas: number;
    propio: boolean;
};

type Props = {
    turnos: Paginado<FilaTurno>;
    filtros: { estado: string };
    todos: boolean;
};

export default function Turnos({ turnos, filtros, todos }: Props) {
    const { puede } = usePermisos();
    const [abierto, setAbierto] = useState<FilaTurno | null>(null);

    const columnas = useMemo<ColumnDef<FilaTurno>[]>(
        () => [
            {
                id: 'turno',
                header: 'Turno',
                enableSorting: false,
                meta: { fija: true },
                cell: ({ row: { original: t } }) => (
                    <span className="font-medium">#{t.id}</span>
                ),
            },
            ...(todos
                ? [
                      {
                          id: 'cajero',
                          header: 'Cajero',
                          enableSorting: false,
                          meta: { etiqueta: 'Cajero' },
                          cell: ({ row: { original: t } }) => t.cajero,
                      } as ColumnDef<FilaTurno>,
                  ]
                : []),
            {
                id: 'apertura',
                header: 'Apertura',
                enableSorting: false,
                meta: { etiqueta: 'Apertura' },
                cell: ({ row: { original: t } }) => (
                    <span className="text-[13px] whitespace-nowrap">
                        {formatoFechaHora(t.abierto_en)}
                    </span>
                ),
            },
            {
                id: 'cierre',
                header: 'Cierre',
                enableSorting: false,
                meta: { etiqueta: 'Cierre' },
                cell: ({ row: { original: t } }) => (
                    <span className="text-[13px] whitespace-nowrap">
                        {t.cerrado_en ? formatoFechaHora(t.cerrado_en) : '—'}
                    </span>
                ),
            },
            {
                id: 'estado',
                header: 'Estado',
                enableSorting: false,
                meta: { etiqueta: 'Estado' },
                cell: ({ row: { original: t } }) => (
                    <Estado tono={t.estado === 'abierto' ? 'info' : 'neutro'}>
                        {t.estado === 'abierto' ? 'Abierto' : 'Cerrado'}
                    </Estado>
                ),
            },
            {
                id: 'ventas',
                header: 'Ventas',
                enableSorting: false,
                meta: { numerica: true, etiqueta: 'Ventas' },
                cell: ({ row: { original: t } }) =>
                    `${formatoMoneda(t.total_ventas)} (${t.num_ventas})`,
            },
            {
                id: 'diferencia',
                header: 'Diferencia',
                enableSorting: false,
                meta: { numerica: true, etiqueta: 'Diferencia' },
                cell: ({ row: { original: t } }) =>
                    t.diferencia === null ? (
                        '—'
                    ) : (
                        <span
                            className={cn(
                                Number(t.diferencia) < 0
                                    ? 'text-danger'
                                    : Number(t.diferencia) > 0
                                      ? 'text-info'
                                      : 'text-success',
                                'font-medium',
                            )}
                        >
                            {formatoMoneda(t.diferencia)}
                        </span>
                    ),
            },
        ],
        [todos],
    );

    return (
        <>
            <EncabezadoPagina
                titulo="Turnos y cortes"
                migas={[
                    { titulo: 'Caja', href: urlsCaja.caja },
                    { titulo: 'Turnos' },
                ]}
                descripcion={
                    todos
                        ? 'Turnos de todos los cajeros con su corte.'
                        : 'Tus turnos de caja y sus cortes.'
                }
                acciones={
                    <Button asChild>
                        <Link href={urlsCaja.caja}>
                            <ScanLine aria-hidden="true" />
                            Ir al punto de venta
                        </Link>
                    </Button>
                }
            />
            <TablaDatos
                columnas={columnas}
                datos={turnos.data}
                idFila={(t) => String(t.id)}
                alSeleccionarFila={setAbierto}
                filaActiva={abierto ? String(abierto.id) : null}
                columnasConfigurables={false}
                herramientas={
                    <FiltroSegmentado
                        parametro="estado"
                        valor={filtros.estado}
                        opciones={[
                            { valor: '', etiqueta: 'Todos' },
                            { valor: 'abierto', etiqueta: 'Abiertos' },
                            { valor: 'cerrado', etiqueta: 'Cerrados' },
                        ]}
                    />
                }
                vacio={
                    <Vacio
                        icono={History}
                        titulo="Sin turnos"
                        descripcion="Abre un turno en Caja para empezar a cobrar."
                    />
                }
            />
            <Paginacion pagina={turnos} />
            <CortePanel
                turnoId={abierto?.id ?? null}
                alCambiar={(v) => !v && setAbierto(null)}
                puedeCerrar={abierto?.propio || puede('caja.supervisar')}
            />
        </>
    );
}
