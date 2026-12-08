import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Drawer } from 'vaul';
import { cn } from '@/lib/utils';

/**
 * Panel lateral para consultar o editar un registro sin abandonar el listado
 * (expediente de alumno, detalle de pago…). En móvil ocupa toda la pantalla
 * y se puede cerrar deslizando.
 */
export function PanelLateral({
    abierto,
    alCambiar,
    titulo,
    subtitulo,
    encabezado,
    pie,
    ancho = 'md',
    children,
}: {
    abierto: boolean;
    alCambiar: (abierto: boolean) => void;
    titulo: ReactNode;
    subtitulo?: ReactNode;
    /** Contenido extra junto al título (estado, avatar). */
    encabezado?: ReactNode;
    /** Acciones fijas al pie. */
    pie?: ReactNode;
    ancho?: 'sm' | 'md' | 'lg';
    children: ReactNode;
}) {
    return (
        <Drawer.Root open={abierto} onOpenChange={alCambiar} direction="right">
            <Drawer.Portal>
                <Drawer.Overlay className="fixed inset-0 z-40 bg-tinta/25 backdrop-blur-[1px]" />
                <Drawer.Content
                    className={cn(
                        'fixed inset-y-2 right-2 z-50 flex w-[calc(100%-1rem)] flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-lg outline-none',
                        { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl' }[
                            ancho
                        ],
                    )}
                    style={
                        {
                            '--initial-transform': 'calc(100% + 8px)',
                        } as React.CSSProperties
                    }
                >
                    <div className="flex items-start gap-3 border-b border-border px-6 pt-5 pb-4">
                        <div className="min-w-0 flex-1">
                            <Drawer.Title className="font-display text-lg leading-snug font-bold">
                                {titulo}
                            </Drawer.Title>
                            {subtitulo ? (
                                <Drawer.Description className="mt-0.5 text-sm text-muted-foreground">
                                    {subtitulo}
                                </Drawer.Description>
                            ) : (
                                <Drawer.Description className="sr-only">
                                    Detalle
                                </Drawer.Description>
                            )}
                            {encabezado && (
                                <div className="mt-3">{encabezado}</div>
                            )}
                        </div>
                        <Drawer.Close
                            className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                            aria-label="Cerrar panel"
                        >
                            <X className="size-4" aria-hidden="true" />
                        </Drawer.Close>
                    </div>
                    <div className="scroll-fino flex-1 overflow-y-auto px-6 py-5">
                        {children}
                    </div>
                    {pie && (
                        <div className="flex items-center justify-end gap-2 border-t border-border bg-background/60 px-6 py-3">
                            {pie}
                        </div>
                    )}
                </Drawer.Content>
            </Drawer.Portal>
        </Drawer.Root>
    );
}

/** Lista de datos etiqueta–valor dentro de un panel o expediente. */
export function ListaDatos({
    datos,
    columnas = 2,
}: {
    datos: { etiqueta: string; valor: ReactNode }[];
    columnas?: 1 | 2 | 3;
}) {
    return (
        <dl
            className={cn(
                'grid gap-x-6 gap-y-4',
                {
                    1: 'grid-cols-1',
                    2: 'grid-cols-1 sm:grid-cols-2',
                    3: 'grid-cols-1 sm:grid-cols-3',
                }[columnas],
            )}
        >
            {datos.map((d) => (
                <div key={d.etiqueta} className="min-w-0">
                    <dt className="text-xs text-muted-foreground">
                        {d.etiqueta}
                    </dt>
                    <dd className="mt-0.5 text-sm font-medium break-words text-foreground">
                        {d.valor ?? '—'}
                    </dd>
                </div>
            ))}
        </dl>
    );
}
