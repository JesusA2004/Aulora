import { router } from '@inertiajs/react';
import { Copy, ImageIcon, Trash2 } from 'lucide-react';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { Campo, claseControl } from '@/components/sistema/campo';
import { Confirmar } from '@/components/sistema/confirmar';
import { EncabezadoPagina } from '@/components/sistema/encabezado-pagina';
import { ListaDatos, PanelLateral } from '@/components/sistema/panel-lateral';
import { Vacio } from '@/components/sistema/vacio';
import { Button } from '@/components/ui/button';
import {
    useSubirMedios,
    ZonaSubida,
} from '@/components/studio/selector-medios';
import type { Medio } from '@/components/studio/tipos';
import { formatoBytes } from '@/components/studio/utilidades';
import { formatoFechaHora } from '@/lib/formato';
import { cn } from '@/lib/utils';
import { index as studioIndex } from '@/routes/studio';
import { destroy, update } from '@/routes/studio/medios';

export default function StudioMedios({ medios }: { medios: Medio[] }) {
    const [activo, setActivo] = useState<Medio | null>(null);
    const [alt, setAlt] = useState('');
    const [eliminar, setEliminar] = useState<Medio | null>(null);

    const recargar = useCallback(() => router.reload({ only: ['medios'] }), []);
    const { subir, subiendo } = useSubirMedios(recargar);

    const abrir = (medio: Medio) => {
        setActivo(medio);
        setAlt(medio.alt ?? '');
    };

    return (
        <>
            <EncabezadoPagina
                titulo="Imágenes del sitio"
                descripcion="Todas se optimizan a WebP y a un ancho máximo de 2400 px al subirlas."
                migas={[
                    { titulo: 'Studio del sitio', href: studioIndex.url() },
                    { titulo: 'Imágenes' },
                ]}
            />

            <div className="mt-6 grid gap-6">
                <ZonaSubida alElegir={subir} subiendo={subiendo} />

                {medios.length === 0 ? (
                    <Vacio
                        icono={ImageIcon}
                        titulo="Aún no hay imágenes"
                        descripcion="Sube fotos de colegios (con permiso), capturas del sistema o ilustraciones para usarlas en las páginas."
                    />
                ) : (
                    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-6">
                        {medios.map((medio) => (
                            <li key={medio.id}>
                                <button
                                    type="button"
                                    onClick={() => abrir(medio)}
                                    className={cn(
                                        'group block w-full text-left outline-none',
                                        'focus-visible:[&_img]:ring-2 focus-visible:[&_img]:ring-ring focus-visible:[&_img]:ring-offset-2',
                                    )}
                                >
                                    <span className="block overflow-hidden rounded-xl bg-muted">
                                        <img
                                            src={medio.url}
                                            alt={medio.alt ?? ''}
                                            loading="lazy"
                                            className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                                        />
                                    </span>
                                    <span className="mt-2 block truncate text-[13px] font-medium">
                                        {medio.nombre}
                                    </span>
                                    <span className="block text-xs text-muted-foreground">
                                        {medio.ancho}×{medio.alto} px,{' '}
                                        {formatoBytes(medio.tamano)}
                                        {!medio.alt && (
                                            <span className="text-warning">
                                                . Sin texto alternativo
                                            </span>
                                        )}
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            <PanelLateral
                abierto={activo !== null}
                alCambiar={(v) => !v && setActivo(null)}
                titulo={activo?.nombre ?? 'Imagen'}
                ancho="md"
                pie={
                    activo && (
                        <>
                            <Button
                                variant="ghost"
                                className="mr-auto text-danger hover:text-danger"
                                onClick={() => setEliminar(activo)}
                            >
                                <Trash2 aria-hidden="true" /> Eliminar
                            </Button>
                            <Button
                                onClick={() =>
                                    router.patch(
                                        update.url(activo.id),
                                        { alt },
                                        {
                                            preserveScroll: true,
                                            onSuccess: () => setActivo(null),
                                        },
                                    )
                                }
                            >
                                Guardar texto alternativo
                            </Button>
                        </>
                    )
                }
            >
                {activo && (
                    <div className="grid gap-5">
                        <img
                            src={activo.url}
                            alt={activo.alt ?? ''}
                            className="w-full rounded-xl bg-muted object-contain"
                        />
                        <Campo
                            etiqueta="Texto alternativo"
                            ayuda="Describe lo que se ve. Lo leen los lectores de pantalla y los buscadores."
                        >
                            {(props) => (
                                <input
                                    {...props}
                                    value={alt}
                                    maxLength={200}
                                    onChange={(e) => setAlt(e.target.value)}
                                    className={claseControl}
                                />
                            )}
                        </Campo>
                        <ListaDatos
                            datos={[
                                {
                                    etiqueta: 'Medidas',
                                    valor: `${activo.ancho}×${activo.alto} px`,
                                },
                                {
                                    etiqueta: 'Peso',
                                    valor: formatoBytes(activo.tamano),
                                },
                                {
                                    etiqueta: 'Subida',
                                    valor: activo.creado
                                        ? formatoFechaHora(activo.creado)
                                        : '',
                                },
                                {
                                    etiqueta: 'Dirección',
                                    valor: (
                                        <button
                                            type="button"
                                            className="inline-flex max-w-full items-center gap-1.5 font-mono text-xs hover:underline"
                                            onClick={() => {
                                                void navigator.clipboard?.writeText(
                                                    activo.url,
                                                );
                                                toast.success(
                                                    'Dirección copiada.',
                                                );
                                            }}
                                        >
                                            <span className="truncate">
                                                {activo.url}
                                            </span>
                                            <Copy
                                                className="size-3.5 shrink-0"
                                                aria-hidden="true"
                                            />
                                        </button>
                                    ),
                                },
                            ]}
                        />
                    </div>
                )}
            </PanelLateral>

            <Confirmar
                abierto={eliminar !== null}
                alCambiar={(v) => !v && setEliminar(null)}
                titulo="Eliminar imagen"
                descripcion="Solo se puede eliminar si ninguna página la usa."
                accion="Eliminar imagen"
                peligro
                alConfirmar={() =>
                    eliminar &&
                    router.delete(destroy.url(eliminar.id), {
                        preserveScroll: true,
                        onSuccess: () => {
                            setEliminar(null);
                            setActivo(null);
                        },
                    })
                }
            />
        </>
    );
}
