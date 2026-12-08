import { Mail, Pencil, Phone } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { DocumentosExpediente } from '@/components/expedientes/documentos-expediente';
import type {
    CatalogosPersonal,
    Empleado,
} from '@/components/expedientes/formulario-empleado';
import { FormularioEmpleado } from '@/components/expedientes/formulario-empleado';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { Estado, tonoPorEstado } from '@/components/sistema/estado';
import { ListaDatos } from '@/components/sistema/panel-lateral';
import { Button } from '@/components/ui/button';
import { formatoFecha, iniciales } from '@/lib/formato';
import { transicion } from '@/lib/movimiento';
import { cn } from '@/lib/utils';

type Props = {
    empleado: Empleado;
    catalogos: CatalogosPersonal;
    puedeGestionar: boolean;
    puedeVerDocumentos: boolean;
};

type Pestana = 'documentos' | 'datos';

/**
 * Ficha de un empleado: datos y expediente digital (CV, títulos, identificaciones).
 */
export default function FichaEmpleado({
    empleado,
    catalogos,
    puedeGestionar,
    puedeVerDocumentos,
}: Props) {
    const [pestana, setPestana] = useState<Pestana>(
        puedeVerDocumentos ? 'documentos' : 'datos',
    );
    const [editar, setEditar] = useState(false);
    const tipo =
        catalogos.tipos.find((t) => t.valor === empleado.tipo)?.etiqueta ??
        empleado.tipo;
    const estatus =
        catalogos.estatus.find((t) => t.valor === empleado.estatus)?.etiqueta ??
        empleado.estatus;
    const telefono = empleado.telefono?.replace(
        /(\d{2})(\d{4})(\d{4})/,
        '$1 $2 $3',
    );

    const pestanas: { clave: Pestana; titulo: string }[] = [
        ...(puedeVerDocumentos
            ? [{ clave: 'documentos' as const, titulo: 'Expediente' }]
            : []),
        { clave: 'datos', titulo: 'Datos' },
    ];

    return (
        <>
            <EncabezadoPagina
                titulo={empleado.nombre_completo}
                migas={[
                    { titulo: 'Personal', href: '/personal' },
                    { titulo: empleado.nombre_completo },
                ]}
                descripcion={
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>
                            {empleado.puesto ?? tipo} ·{' '}
                            {empleado.numero_empleado}
                            {empleado.plantel ? ` · ${empleado.plantel}` : ''}
                        </span>
                        <Estado
                            tono={
                                empleado.estatus === 'licencia'
                                    ? 'aviso'
                                    : (tonoPorEstado[empleado.estatus] ??
                                      'neutro')
                            }
                        >
                            {estatus}
                        </Estado>
                    </span>
                }
                acciones={
                    <>
                        {empleado.telefono && (
                            <Button variant="outline" size="icon" asChild>
                                <a
                                    href={`tel:${empleado.telefono}`}
                                    aria-label={`Llamar a ${empleado.nombre}`}
                                >
                                    <Phone aria-hidden="true" />
                                </a>
                            </Button>
                        )}
                        {empleado.correo && (
                            <Button variant="outline" size="icon" asChild>
                                <a
                                    href={`mailto:${empleado.correo}`}
                                    aria-label={`Escribir a ${empleado.nombre}`}
                                >
                                    <Mail aria-hidden="true" />
                                </a>
                            </Button>
                        )}
                        {puedeGestionar && (
                            <Button onClick={() => setEditar(true)}>
                                <Pencil aria-hidden="true" />
                                Editar
                            </Button>
                        )}
                    </>
                }
                debajo={
                    <div
                        role="tablist"
                        aria-label="Secciones del empleado"
                        className="flex gap-1 border-b border-border"
                    >
                        {pestanas.map((p) => (
                            <button
                                key={p.clave}
                                role="tab"
                                id={`tab-${p.clave}`}
                                aria-selected={pestana === p.clave}
                                aria-controls={`panel-${p.clave}`}
                                onClick={() => setPestana(p.clave)}
                                className={cn(
                                    'relative inline-flex h-10 items-center px-3 text-sm font-medium',
                                    pestana === p.clave
                                        ? 'text-foreground'
                                        : 'text-muted-foreground hover:text-foreground',
                                )}
                            >
                                {p.titulo}
                                {pestana === p.clave && (
                                    <motion.span
                                        layoutId="tab-empleado"
                                        transition={transicion.resorte}
                                        className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brass"
                                    />
                                )}
                            </button>
                        ))}
                    </div>
                }
            />

            <div className="mx-auto max-w-4xl">
                {pestana === 'documentos' && puedeVerDocumentos ? (
                    <div
                        role="tabpanel"
                        id="panel-documentos"
                        aria-labelledby="tab-documentos"
                    >
                        <DocumentosExpediente
                            tipo="empleado"
                            id={empleado.id}
                        />
                    </div>
                ) : (
                    <div
                        role="tabpanel"
                        id="panel-datos"
                        aria-labelledby="tab-datos"
                        className="grid gap-8"
                    >
                        <div className="flex items-center gap-4">
                            <span
                                className="grid size-14 place-items-center rounded-full bg-secondary font-display text-lg font-bold text-secondary-foreground"
                                aria-hidden="true"
                            >
                                {iniciales(
                                    `${empleado.nombre} ${empleado.apellido_paterno}`,
                                )}
                            </span>
                            <div>
                                <p className="font-display text-lg font-bold">
                                    {empleado.nombre_completo}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                    {tipo}
                                </p>
                            </div>
                        </div>
                        <ListaDatos
                            columnas={3}
                            datos={[
                                {
                                    etiqueta: 'Número de empleado',
                                    valor: empleado.numero_empleado,
                                },
                                { etiqueta: 'Tipo', valor: tipo },
                                {
                                    etiqueta: 'Puesto',
                                    valor: empleado.puesto ?? '—',
                                },
                                {
                                    etiqueta: 'Plantel',
                                    valor: empleado.plantel ?? '—',
                                },
                                {
                                    etiqueta: 'Correo',
                                    valor: empleado.correo ?? '—',
                                },
                                {
                                    etiqueta: 'Teléfono',
                                    valor: telefono ?? '—',
                                },
                                {
                                    etiqueta: 'Fecha de ingreso',
                                    valor: formatoFecha(empleado.fecha_ingreso),
                                },
                                ...(empleado.fecha_baja
                                    ? [
                                          {
                                              etiqueta: 'Fecha de baja',
                                              valor: formatoFecha(
                                                  empleado.fecha_baja,
                                              ),
                                          },
                                      ]
                                    : []),
                                ...(puedeGestionar
                                    ? [
                                          {
                                              etiqueta: 'CURP',
                                              valor: empleado.curp ?? '—',
                                          },
                                          {
                                              etiqueta: 'RFC',
                                              valor: empleado.rfc ?? '—',
                                          },
                                          {
                                              etiqueta: 'NSS',
                                              valor: empleado.nss ?? '—',
                                          },
                                      ]
                                    : []),
                            ]}
                        />
                        {puedeGestionar && empleado.notas && (
                            <div>
                                <p className="text-xs text-muted-foreground">
                                    Notas internas
                                </p>
                                <p className="mt-1 text-sm whitespace-pre-line">
                                    {empleado.notas}
                                </p>
                            </div>
                        )}
                        {!puedeGestionar && (
                            <p className="text-xs text-muted-foreground">
                                CURP, RFC y NSS solo son visibles para quien
                                administra al personal.
                            </p>
                        )}
                    </div>
                )}
            </div>

            {puedeGestionar && (
                <FormularioEmpleado
                    abierto={editar}
                    alCambiar={setEditar}
                    empleado={empleado}
                    catalogos={catalogos}
                />
            )}
        </>
    );
}
