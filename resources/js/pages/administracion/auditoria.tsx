import { ArrowRight, History } from 'lucide-react';
import { useMemo, useState } from 'react';
import { cambiarFiltros } from '@/components/administracion/filtros';
import { BusquedaServidor } from '@/components/sistema/busqueda';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Paginacion } from '@/components/sistema/paginacion';
import { ListaDatos, PanelLateral } from '@/components/sistema/panel-lateral';
import { Selector } from '@/components/sistema/selector';
import { SelectorRangoFechas } from '@/components/sistema/selector-fecha';
import type { ColumnDef } from '@/components/sistema/tabla-datos';
import { TablaDatos } from '@/components/sistema/tabla-datos';
import { Vacio } from '@/components/sistema/vacio';
import { formatoFechaHora, formatoRelativo } from '@/lib/formato';
import type { Paginado } from '@/types/ui';

type Actividad = {
    id: number;
    descripcion: string;
    modulo: string | null;
    modulo_etiqueta: string;
    evento: string | null;
    fecha: string;
    usuario: { nombre: string; email: string } | null;
    sujeto: { tipo: string; id: number | null } | null;
    cambios: {
        attributes?: Record<string, unknown>;
        old?: Record<string, unknown>;
    };
    propiedades: Record<string, unknown>;
};

type Props = {
    actividades: Paginado<Actividad>;
    filtros: {
        buscar: string;
        usuario: number | null;
        modulo: string;
        desde: string | null;
        hasta: string | null;
    };
    modulos: { valor: string; etiqueta: string }[];
    usuarios: { valor: number; etiqueta: string; detalle: string }[];
};

const EVENTOS: Record<string, string> = {
    created: 'Alta',
    updated: 'Cambio',
    deleted: 'Eliminación',
    acceso: 'Acceso',
    seguridad: 'Seguridad',
    estado: 'Cambio de estado',
};

function legible(valor: unknown): string {
    if (valor === null || valor === undefined || valor === '') {
        return '—';
    }

    if (typeof valor === 'boolean') {
        return valor ? 'Sí' : 'No';
    }

    if (Array.isArray(valor)) {
        return valor.length === 0 ? '—' : valor.map(legible).join(', ');
    }

    if (typeof valor === 'object') {
        return JSON.stringify(valor);
    }

    return String(valor);
}

function etiquetaCampo(campo: string): string {
    const texto = campo.replace(/_id$/, '').replace(/_/g, ' ');

    return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export default function Auditoria({
    actividades,
    filtros,
    modulos,
    usuarios,
}: Props) {
    const [detalle, setDetalle] = useState<Actividad | null>(null);
    const hayFiltros = Boolean(
        filtros.buscar || filtros.usuario || filtros.modulo || filtros.desde,
    );

    const columnas = useMemo<ColumnDef<Actividad>[]>(
        () => [
            {
                id: 'fecha',
                header: 'Fecha',
                enableSorting: false,
                meta: { fija: true, className: 'w-44' },
                cell: ({ row: { original: a } }) => (
                    <span
                        className="block whitespace-nowrap"
                        title={formatoFechaHora(a.fecha)}
                    >
                        <span className="block text-[13px]">
                            {formatoFechaHora(a.fecha)}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                            {formatoRelativo(a.fecha)}
                        </span>
                    </span>
                ),
            },
            {
                id: 'usuario',
                header: 'Quién',
                enableSorting: false,
                meta: { etiqueta: 'Quién' },
                cell: ({ row: { original: a } }) =>
                    a.usuario ? (
                        <span className="text-[13px] font-medium">
                            {a.usuario.nombre}
                        </span>
                    ) : (
                        <span className="text-[13px] text-muted-foreground">
                            Sistema
                        </span>
                    ),
            },
            {
                id: 'descripcion',
                header: 'Qué hizo',
                enableSorting: false,
                meta: { fija: true },
                cell: ({ row: { original: a } }) => (
                    <span className="line-clamp-2">{a.descripcion}</span>
                ),
            },
            {
                id: 'modulo',
                header: 'Módulo',
                enableSorting: false,
                meta: { etiqueta: 'Módulo' },
                cell: ({ row: { original: a } }) => (
                    <span className="inline-flex h-6 items-center rounded-md bg-muted px-2 text-xs font-medium whitespace-nowrap">
                        {a.modulo_etiqueta}
                    </span>
                ),
            },
        ],
        [],
    );

    const cambios = detalle
        ? Object.keys({
              ...detalle.cambios.old,
              ...detalle.cambios.attributes,
          })
        : [];
    const propiedades = detalle ? Object.entries(detalle.propiedades) : [];

    return (
        <>
            <EncabezadoPagina
                titulo="Auditoría"
                descripcion="Registro de quién hizo qué y cuándo en tu institución. No se puede editar ni borrar."
                migas={[{ titulo: 'Administración' }, { titulo: 'Auditoría' }]}
            />

            <TablaDatos
                columnas={columnas}
                datos={actividades.data}
                idFila={(a) => String(a.id)}
                alSeleccionarFila={setDetalle}
                filaActiva={detalle ? String(detalle.id) : null}
                columnasConfigurables={false}
                herramientas={
                    <>
                        <BusquedaServidor
                            valorInicial={filtros.buscar}
                            marcador="Buscar en la descripción…"
                        />
                        <Selector
                            aria-label="Filtrar por usuario"
                            className="w-52"
                            marcador="Todas las personas"
                            opciones={[
                                { valor: 0, etiqueta: 'Todas las personas' },
                                ...usuarios,
                            ]}
                            valor={filtros.usuario ?? 0}
                            alCambiar={(v) =>
                                cambiarFiltros({
                                    usuario: v && Number(v) !== 0 ? v : null,
                                })
                            }
                        />
                        <Selector
                            aria-label="Filtrar por módulo"
                            className="w-44"
                            marcador="Todos los módulos"
                            opciones={[
                                { valor: '', etiqueta: 'Todos los módulos' },
                                ...modulos,
                            ]}
                            valor={filtros.modulo}
                            alCambiar={(v) =>
                                cambiarFiltros({ modulo: v ? String(v) : null })
                            }
                        />
                        <SelectorRangoFechas
                            aria-label="Rango de fechas"
                            className="w-64"
                            valor={
                                filtros.desde && filtros.hasta
                                    ? {
                                          desde: filtros.desde,
                                          hasta: filtros.hasta,
                                      }
                                    : null
                            }
                            alCambiar={(r) =>
                                cambiarFiltros({
                                    desde: r?.desde ?? null,
                                    hasta: r?.hasta ?? null,
                                })
                            }
                        />
                    </>
                }
                vacio={
                    <Vacio
                        icono={History}
                        titulo={
                            hayFiltros
                                ? 'Ningún registro coincide'
                                : 'La bitácora está vacía'
                        }
                        descripcion={
                            hayFiltros
                                ? 'Amplía el rango de fechas o quita filtros.'
                                : 'Aquí aparecerán altas, cambios y accesos conforme tu equipo use el sistema.'
                        }
                    />
                }
            />
            <Paginacion pagina={actividades} />

            <PanelLateral
                abierto={detalle !== null}
                alCambiar={(v) => !v && setDetalle(null)}
                titulo={detalle?.descripcion ?? ''}
                subtitulo={
                    detalle ? formatoFechaHora(detalle.fecha) : undefined
                }
            >
                {detalle && (
                    <div className="space-y-6">
                        <ListaDatos
                            datos={[
                                {
                                    etiqueta: 'Quién',
                                    valor: detalle.usuario
                                        ? `${detalle.usuario.nombre} (${detalle.usuario.email})`
                                        : 'Sistema',
                                },
                                {
                                    etiqueta: 'Módulo',
                                    valor: detalle.modulo_etiqueta,
                                },
                                {
                                    etiqueta: 'Tipo',
                                    valor: detalle.evento
                                        ? (EVENTOS[detalle.evento] ??
                                          detalle.evento)
                                        : '—',
                                },
                                {
                                    etiqueta: 'Registro afectado',
                                    valor: detalle.sujeto
                                        ? `${detalle.sujeto.tipo} #${detalle.sujeto.id}`
                                        : '—',
                                },
                            ]}
                        />

                        {cambios.length > 0 && (
                            <div>
                                <h3 className="mb-2 font-display text-sm font-bold">
                                    Cambios
                                </h3>
                                <div className="overflow-hidden rounded-lg border border-border">
                                    <table className="w-full text-left text-[13px]">
                                        <thead className="bg-background text-xs text-muted-foreground">
                                            <tr>
                                                <th
                                                    scope="col"
                                                    className="px-3 py-2 font-medium"
                                                >
                                                    Campo
                                                </th>
                                                <th
                                                    scope="col"
                                                    className="px-3 py-2 font-medium"
                                                >
                                                    Antes
                                                </th>
                                                <th
                                                    scope="col"
                                                    className="sr-only"
                                                >
                                                    a
                                                </th>
                                                <th
                                                    scope="col"
                                                    className="px-3 py-2 font-medium"
                                                >
                                                    Después
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {cambios.map((campo) => (
                                                <tr
                                                    key={campo}
                                                    className="border-t border-border align-top"
                                                >
                                                    <th
                                                        scope="row"
                                                        className="px-3 py-2 font-medium"
                                                    >
                                                        {etiquetaCampo(campo)}
                                                    </th>
                                                    <td className="px-3 py-2 break-all text-muted-foreground line-through decoration-danger/40">
                                                        {legible(
                                                            detalle.cambios
                                                                .old?.[campo],
                                                        )}
                                                    </td>
                                                    <td className="py-2 text-muted-foreground">
                                                        <ArrowRight
                                                            className="size-3.5"
                                                            aria-hidden="true"
                                                        />
                                                    </td>
                                                    <td className="px-3 py-2 break-all">
                                                        {legible(
                                                            detalle.cambios
                                                                .attributes?.[
                                                                campo
                                                            ],
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        {propiedades.length > 0 && (
                            <div>
                                <h3 className="mb-2 font-display text-sm font-bold">
                                    Detalles
                                </h3>
                                <ListaDatos
                                    columnas={1}
                                    datos={propiedades.map(
                                        ([clave, valor]) => ({
                                            etiqueta: etiquetaCampo(clave),
                                            valor: legible(valor),
                                        }),
                                    )}
                                />
                            </div>
                        )}

                        {cambios.length === 0 && propiedades.length === 0 && (
                            <p className="text-sm text-muted-foreground">
                                Esta acción no registró detalles adicionales.
                            </p>
                        )}
                    </div>
                )}
            </PanelLateral>
        </>
    );
}
