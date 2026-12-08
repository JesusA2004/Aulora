import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatoNumero } from '@/lib/formato';
import { cn } from '@/lib/utils';
import type { Paginado } from '@/types/ui';

/**
 * Paginación de un `LengthAwarePaginator` de Laravel. Conserva los filtros
 * de la URL porque usa los enlaces que genera el backend (`withQueryString`).
 */
export function Paginacion<T>({
    pagina,
    className,
}: {
    pagina: Paginado<T>;
    className?: string;
}) {
    if (pagina.total === 0) {
        return null;
    }

    const anterior = pagina.links[0];
    const siguiente = pagina.links[pagina.links.length - 1];
    const numeros = pagina.links.slice(1, -1);

    return (
        <nav
            aria-label="Paginación"
            className={cn(
                'flex flex-wrap items-center justify-between gap-3 px-1 pt-3 text-[13px]',
                className,
            )}
        >
            <p className="text-muted-foreground">
                <span className="cifras font-medium text-foreground">
                    {formatoNumero(pagina.from ?? 0)}–
                    {formatoNumero(pagina.to ?? 0)}
                </span>{' '}
                de{' '}
                <span className="cifras font-medium text-foreground">
                    {formatoNumero(pagina.total)}
                </span>
            </p>
            {pagina.last_page > 1 && (
                <div className="flex items-center gap-1">
                    <EnlacePagina url={anterior.url} etiqueta="Página anterior">
                        <ChevronLeft className="size-4" aria-hidden="true" />
                    </EnlacePagina>
                    <span className="cifras px-2 font-medium text-foreground sm:hidden">
                        {pagina.current_page} / {pagina.last_page}
                    </span>
                    {numeros.map((enlace, i) =>
                        enlace.url === null ? (
                            <span
                                key={`sep-${i}`}
                                className="hidden px-1.5 text-muted-foreground sm:inline"
                            >
                                …
                            </span>
                        ) : (
                            <EnlacePagina
                                key={enlace.label}
                                url={enlace.url}
                                activo={enlace.active}
                                soloEscritorio
                                etiqueta={`Página ${enlace.label}`}
                            >
                                {enlace.label}
                            </EnlacePagina>
                        ),
                    )}
                    <EnlacePagina
                        url={siguiente.url}
                        etiqueta="Página siguiente"
                    >
                        <ChevronRight className="size-4" aria-hidden="true" />
                    </EnlacePagina>
                </div>
            )}
        </nav>
    );
}

function EnlacePagina({
    url,
    activo,
    etiqueta,
    soloEscritorio = false,
    children,
}: {
    url: string | null;
    activo?: boolean;
    soloEscritorio?: boolean;
    etiqueta: string;
    children: React.ReactNode;
}) {
    const clase = cn(
        'cifras grid h-10 min-w-10 place-items-center rounded-md px-2 font-medium transition-colors sm:h-8 sm:min-w-8',
        soloEscritorio && 'hidden sm:grid',
        activo
            ? 'bg-primary text-primary-foreground'
            : 'text-muted-foreground hover:bg-accent hover:text-foreground',
    );

    if (url === null) {
        return (
            <span
                aria-disabled="true"
                aria-label={etiqueta}
                className={cn(clase, 'opacity-40')}
            >
                {children}
            </span>
        );
    }

    return (
        <Link
            href={url}
            preserveScroll
            preserveState
            aria-label={etiqueta}
            aria-current={activo ? 'page' : undefined}
            className={clase}
        >
            {children}
        </Link>
    );
}
