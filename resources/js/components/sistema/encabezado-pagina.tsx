import { Head, Link } from '@inertiajs/react';
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type Miga = { titulo: string; href?: string };

/**
 * Encabezado de cada pantalla: migas, título, contexto y acciones. También
 * fija el <title> del documento.
 */
export function EncabezadoPagina({
    titulo,
    descripcion,
    migas = [],
    acciones,
    debajo,
    className,
}: {
    titulo: string;
    descripcion?: ReactNode;
    migas?: Miga[];
    acciones?: ReactNode;
    /** Pestañas o filtros que viven pegados al encabezado. */
    debajo?: ReactNode;
    className?: string;
}) {
    return (
        <header className={cn('mb-6', className)}>
            <Head title={titulo} />
            {migas.length > 0 && (
                <nav aria-label="Ruta" className="mb-2">
                    <ol className="flex flex-wrap items-center gap-1 text-[13px] text-muted-foreground">
                        {migas.map((miga, i) => (
                            <li
                                key={`${miga.titulo}-${i}`}
                                className="flex items-center gap-1"
                            >
                                {miga.href ? (
                                    <Link
                                        href={miga.href}
                                        className="rounded-sm transition-colors hover:text-foreground"
                                    >
                                        {miga.titulo}
                                    </Link>
                                ) : (
                                    <span>{miga.titulo}</span>
                                )}
                                {i < migas.length - 1 && (
                                    <ChevronRight
                                        aria-hidden="true"
                                        className="size-3.5 opacity-60"
                                    />
                                )}
                            </li>
                        ))}
                    </ol>
                </nav>
            )}
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
                <div className="min-w-0 flex-1 basis-72">
                    <h1 className="text-[1.65rem] leading-tight font-bold text-foreground">
                        {titulo}
                    </h1>
                    {descripcion && (
                        <p className="mt-1 max-w-2xl text-sm text-pretty text-muted-foreground">
                            {descripcion}
                        </p>
                    )}
                </div>
                {acciones && (
                    <div className="flex flex-wrap items-center gap-2">
                        {acciones}
                    </div>
                )}
            </div>
            {debajo && <div className="mt-5">{debajo}</div>}
        </header>
    );
}
