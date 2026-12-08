import { LoaderCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { obtenerJson } from '@/components/escolar/url';
import { CampoBusqueda } from '@/components/sistema/busqueda';
import { cn } from '@/lib/utils';

/**
 * Busca en un endpoint JSON (alumnos, tutores) y muestra resultados
 * elegibles como lista de opciones de radio. Para catálogos que no caben en
 * un Selector local.
 */
export function BuscadorRemoto<T extends { id: number }>({
    url,
    elegido,
    alElegir,
    renderizar,
    marcador = 'Escribe al menos 2 letras…',
    etiqueta,
}: {
    url: (q: string) => string;
    elegido: number | null;
    alElegir: (item: T) => void;
    renderizar: (item: T) => ReactNode;
    marcador?: string;
    etiqueta: string;
}) {
    const [q, setQ] = useState('');
    const [resultados, setResultados] = useState<T[]>([]);
    const [cargando, setCargando] = useState(false);
    const [error, setError] = useState(false);

    useEffect(() => {
        if (q.trim().length < 2) {
            setResultados([]);

            return;
        }

        const control = new AbortController();
        const id = window.setTimeout(() => {
            setCargando(true);
            setError(false);
            obtenerJson<T[]>(url(q.trim()), control.signal)
                .then(setResultados)
                .catch((e: unknown) => {
                    if (
                        !(e instanceof DOMException && e.name === 'AbortError')
                    ) {
                        setError(true);
                    }
                })
                .finally(() => setCargando(false));
        }, 250);

        return () => {
            window.clearTimeout(id);
            control.abort();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [q]);

    return (
        <div className="grid gap-2">
            <CampoBusqueda
                valor={q}
                alCambiar={setQ}
                marcador={marcador}
                cargando={cargando}
                className="max-w-none"
            />
            <div
                role="radiogroup"
                aria-label={etiqueta}
                className="scroll-fino grid max-h-64 gap-1 overflow-y-auto"
            >
                {error && (
                    <p className="px-1 py-2 text-sm text-danger">
                        No se pudo buscar. Revisa tu conexión e intenta de
                        nuevo.
                    </p>
                )}
                {!error &&
                    q.trim().length >= 2 &&
                    !cargando &&
                    resultados.length === 0 && (
                        <p className="px-1 py-2 text-sm text-muted-foreground">
                            Sin coincidencias para «{q.trim()}».
                        </p>
                    )}
                {cargando && resultados.length === 0 && (
                    <p className="flex items-center gap-2 px-1 py-2 text-sm text-muted-foreground">
                        <LoaderCircle
                            className="size-4 animate-spin"
                            aria-hidden="true"
                        />{' '}
                        Buscando…
                    </p>
                )}
                {resultados.map((r) => {
                    const activo = r.id === elegido;

                    return (
                        <button
                            key={r.id}
                            type="button"
                            role="radio"
                            aria-checked={activo}
                            onClick={() => alElegir(r)}
                            className={cn(
                                'flex min-h-10 w-full items-center gap-3 rounded-md border px-3 py-2 text-left text-sm transition-colors',
                                activo
                                    ? 'border-primary bg-secondary/60'
                                    : 'border-transparent hover:bg-accent',
                            )}
                        >
                            <span
                                aria-hidden="true"
                                className={cn(
                                    'grid size-4 shrink-0 place-items-center rounded-full border',
                                    activo
                                        ? 'border-primary'
                                        : 'border-border-strong',
                                )}
                            >
                                {activo && (
                                    <span className="size-2 rounded-full bg-primary" />
                                )}
                            </span>
                            <span className="min-w-0 flex-1">
                                {renderizar(r)}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
