import { router } from '@inertiajs/react';
import { LoaderCircle, Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * Búsqueda que filtra en el servidor: actualiza el parámetro de la URL con
 * retardo, conserva el resto de filtros y no pierde el foco.
 */
export function BusquedaServidor({
    valorInicial = '',
    parametro = 'buscar',
    marcador = 'Buscar…',
    soloProps,
    className,
}: {
    valorInicial?: string;
    parametro?: string;
    marcador?: string;
    /** Props de Inertia a recargar (recarga parcial). */
    soloProps?: string[];
    className?: string;
}) {
    const [valor, setValor] = useState(valorInicial);
    const [cargando, setCargando] = useState(false);
    const primero = useRef(true);

    useEffect(() => {
        if (primero.current) {
            primero.current = false;

            return;
        }

        const id = window.setTimeout(() => {
            const url = new URL(window.location.href);
            const consulta = Object.fromEntries(url.searchParams.entries());
            delete consulta.page;

            if (valor.trim() === '') {
                delete consulta[parametro];
            } else {
                consulta[parametro] = valor.trim();
            }

            router.get(url.pathname, consulta, {
                preserveState: true,
                preserveScroll: true,
                replace: true,
                only: soloProps,
                onStart: () => setCargando(true),
                onFinish: () => setCargando(false),
            });
        }, 280);

        return () => window.clearTimeout(id);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [valor]);

    return (
        <CampoBusqueda
            valor={valor}
            alCambiar={setValor}
            marcador={marcador}
            cargando={cargando}
            className={className}
        />
    );
}

/** Campo de búsqueda visual (local o de servidor). */
export function CampoBusqueda({
    valor,
    alCambiar,
    marcador = 'Buscar…',
    cargando = false,
    className,
}: {
    valor: string;
    alCambiar: (valor: string) => void;
    marcador?: string;
    cargando?: boolean;
    className?: string;
}) {
    return (
        <div className={cn('relative w-full max-w-xs', className)}>
            {cargando ? (
                <LoaderCircle
                    className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
                    aria-hidden="true"
                />
            ) : (
                <Search
                    className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                />
            )}
            <input
                type="search"
                value={valor}
                onChange={(e) => alCambiar(e.target.value)}
                placeholder={marcador}
                aria-label={marcador}
                className="h-8 w-full rounded-md border border-transparent bg-muted/70 pr-8 pl-8 text-sm outline-none placeholder:text-muted-foreground/80 hover:bg-muted focus:border-ring focus:bg-surface focus:ring-[3px] focus:ring-ring/20 [&::-webkit-search-cancel-button]:hidden"
            />
            {valor !== '' && (
                <button
                    type="button"
                    onClick={() => alCambiar('')}
                    aria-label="Limpiar búsqueda"
                    className="absolute top-1/2 right-1.5 grid size-5 -translate-y-1/2 place-items-center rounded text-muted-foreground hover:text-foreground"
                >
                    <X className="size-3.5" aria-hidden="true" />
                </button>
            )}
        </div>
    );
}

/** Píldoras de filtro rápido (estado, nivel…) que viven en la URL. */
export function FiltroSegmentado({
    opciones,
    valor,
    parametro,
    soloProps,
}: {
    opciones: { valor: string; etiqueta: string; total?: number }[];
    valor: string;
    parametro: string;
    soloProps?: string[];
}) {
    const cambiar = (nuevo: string) => {
        const url = new URL(window.location.href);
        const consulta = Object.fromEntries(url.searchParams.entries());
        delete consulta.page;

        if (nuevo === '') {
            delete consulta[parametro];
        } else {
            consulta[parametro] = nuevo;
        }

        router.get(url.pathname, consulta, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
            only: soloProps,
        });
    };

    return (
        <div
            role="radiogroup"
            className="inline-flex items-center gap-0.5 rounded-lg bg-muted/70 p-0.5"
        >
            {opciones.map((o) => {
                const activo = o.valor === valor;

                return (
                    <button
                        key={o.valor}
                        type="button"
                        role="radio"
                        aria-checked={activo}
                        onClick={() => cambiar(o.valor)}
                        className={cn(
                            'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium whitespace-nowrap transition-colors',
                            activo
                                ? 'bg-surface text-foreground shadow-sm'
                                : 'text-muted-foreground hover:text-foreground',
                        )}
                    >
                        {o.etiqueta}
                        {o.total !== undefined && (
                            <span className="cifras text-xs text-muted-foreground">
                                {o.total}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}
