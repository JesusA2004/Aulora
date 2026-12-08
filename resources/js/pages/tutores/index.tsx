import { Link, router } from '@inertiajs/react';
import { Star, UsersRound } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { TutorDatos } from '@/components/escolar/tipos';
import { urlsEscolar } from '@/components/escolar/url';
import { BusquedaServidor } from '@/components/sistema/busqueda';
import { AvatarIniciales } from '@/components/sistema/avatar-iniciales';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Paginacion } from '@/components/sistema/paginacion';
import type { ColumnDef } from '@/components/sistema/tabla-datos';
import { TablaDatos } from '@/components/sistema/tabla-datos';
import { Vacio } from '@/components/sistema/vacio';
import { formatoNumero } from '@/lib/formato';
import type { Paginado } from '@/types/ui';

type Fila = TutorDatos & {
    alumnos_count: number;
    alumnos: { id: number; nombre: string; parentesco: string }[];
    responsable_pago: boolean;
};

type Props = {
    tutores: Paginado<Fila>;
    filtros: { buscar: string };
    datosSensibles: boolean;
};

const esMovil = () =>
    typeof window !== 'undefined' &&
    window.matchMedia('(max-width: 767px)').matches;

export default function TutoresIndex({ tutores, filtros }: Props) {
    const [movil] = useState(esMovil);

    const columnas = useMemo<ColumnDef<Fila, unknown>[]>(
        () => [
            {
                id: 'nombre',
                header: 'Tutor',
                enableSorting: false,
                enableHiding: false,
                meta: { fija: true },
                cell: ({ row }) => (
                    <div className="flex min-w-0 items-center gap-3 py-1">
                        <AvatarIniciales
                            className="hidden sm:grid"
                            nombre={row.original.nombre_completo}
                        />
                        <div className="min-w-0">
                            <Link
                                href={urlsEscolar.tutor(row.original.id)}
                                onClick={(e) => e.stopPropagation()}
                                className="flex items-center gap-1.5 font-medium hover:underline"
                            >
                                <span className="truncate">
                                    {row.original.nombre_completo}
                                </span>
                                {row.original.responsable_pago && (
                                    <Star
                                        className="size-3.5 shrink-0 fill-brass text-brass"
                                        aria-label="Responsable de pago"
                                    />
                                )}
                            </Link>
                            <span className="block truncate text-xs text-muted-foreground md:hidden">
                                {row.original.alumnos
                                    .map((a) => a.nombre)
                                    .join(', ') || 'Sin alumnos'}
                            </span>
                        </div>
                    </div>
                ),
            },
            {
                id: 'alumnos',
                header: 'Alumnos',
                enableSorting: false,
                meta: { etiqueta: 'Alumnos' },
                cell: ({ row }) =>
                    row.original.alumnos.length === 0 ? (
                        <span className="text-muted-foreground">
                            Sin alumnos
                        </span>
                    ) : (
                        <ul className="flex flex-wrap gap-x-3 gap-y-0.5 py-1">
                            {row.original.alumnos.map((a) => (
                                <li key={a.id} className="text-sm">
                                    <Link
                                        href={urlsEscolar.alumno(a.id)}
                                        onClick={(e) => e.stopPropagation()}
                                        className="hover:underline"
                                    >
                                        {a.nombre}
                                    </Link>
                                    <span className="text-muted-foreground">
                                        {' '}
                                        ({a.parentesco})
                                    </span>
                                </li>
                            ))}
                        </ul>
                    ),
            },
            {
                id: 'telefono',
                header: 'Teléfono',
                enableSorting: false,
                meta: { etiqueta: 'Teléfono' },
                cell: ({ row }) => (
                    <span className="cifras whitespace-nowrap">
                        {row.original.telefono ?? '—'}
                    </span>
                ),
            },
            {
                id: 'correo',
                header: 'Correo',
                enableSorting: false,
                meta: { etiqueta: 'Correo' },
                cell: ({ row }) => row.original.correo ?? '—',
            },
            {
                id: 'ocupacion',
                header: 'Ocupación',
                enableSorting: false,
                meta: { etiqueta: 'Ocupación' },
                cell: ({ row }) => row.original.ocupacion ?? '—',
            },
        ],
        [],
    );

    return (
        <>
            <EncabezadoPagina
                titulo="Tutores"
                descripcion={`${formatoNumero(tutores.total)} ${tutores.total === 1 ? 'tutor registrado' : 'tutores registrados'}. Se vinculan desde el expediente de cada alumno.`}
            />
            <TablaDatos
                columnas={columnas}
                datos={tutores.data}
                idFila={(t) => String(t.id)}
                alSeleccionarFila={(t) => router.visit(urlsEscolar.tutor(t.id))}
                claveAlmacen={movil ? 'tutores-movil' : 'tutores'}
                visibilidadInicial={
                    movil
                        ? { alumnos: false, correo: false, ocupacion: false }
                        : { ocupacion: false }
                }
                herramientas={
                    <BusquedaServidor
                        valorInicial={filtros.buscar}
                        marcador="Nombre o correo…"
                        className="w-full sm:max-w-72"
                    />
                }
                vacio={
                    <Vacio
                        icono={UsersRound}
                        titulo={
                            filtros.buscar
                                ? 'Ningún tutor coincide'
                                : 'Todavía no hay tutores'
                        }
                        descripcion={
                            filtros.buscar
                                ? 'Prueba con otro nombre o correo.'
                                : 'Se registran al dar de alta un alumno.'
                        }
                    />
                }
            />
            <Paginacion pagina={tutores} />
        </>
    );
}
