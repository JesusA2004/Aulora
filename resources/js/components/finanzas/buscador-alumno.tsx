import { LoaderCircle, Search, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { claseControl } from '@/components/sistema/campo';
import { formatoMoneda } from '@/lib/formato';
import { cn } from '@/lib/utils';
import { buscar } from '@/routes/finanzas/alumnos';

export type AlumnoEncontrado = {
    id: number;
    nombre: string;
    matricula: string;
    estatus: string;
    grupo: string | null;
    saldo: number;
};

/**
 * Buscador de alumnos contra el servidor (nombre, apellidos o matrícula) con
 * navegación por teclado. Muestra el saldo pendiente de cada resultado.
 */
export function BuscadorAlumno({
    alElegir,
    id,
    invalido,
    autoFocus,
    'aria-describedby': ariaDescribedBy,
}: {
    alElegir: (alumno: AlumnoEncontrado) => void;
    id?: string;
    invalido?: boolean;
    autoFocus?: boolean;
    'aria-describedby'?: string;
}) {
    const [texto, setTexto] = useState('');
    const [resultados, setResultados] = useState<AlumnoEncontrado[]>([]);
    const [cargando, setCargando] = useState(false);
    const [abierto, setAbierto] = useState(false);
    const [activo, setActivo] = useState(0);
    const idLista = useId();
    const consulta = useRef(0);

    useEffect(() => {
        const q = texto.trim();

        if (q.length < 2) {
            setResultados([]);
            setCargando(false);

            return;
        }

        const numero = ++consulta.current;
        const control = new AbortController();
        setCargando(true);

        const temporizador = window.setTimeout(() => {
            fetch(buscar.url({ query: { q } }), {
                headers: {
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                },
                credentials: 'same-origin',
                signal: control.signal,
            })
                .then((r) => (r.ok ? r.json() : { alumnos: [] }))
                .then((d: { alumnos: AlumnoEncontrado[] }) => {
                    if (numero === consulta.current) {
                        setResultados(d.alumnos);
                        setActivo(0);
                        setAbierto(true);
                    }
                })
                .catch(() => undefined)
                .finally(
                    () => numero === consulta.current && setCargando(false),
                );
        }, 220);

        return () => {
            window.clearTimeout(temporizador);
            control.abort();
        };
    }, [texto]);

    const elegir = (alumno: AlumnoEncontrado) => {
        alElegir(alumno);
        setTexto('');
        setResultados([]);
        setAbierto(false);
    };

    const teclado = (e: React.KeyboardEvent) => {
        if (!abierto || resultados.length === 0) {
            return;
        }

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActivo((i) => (i + 1) % resultados.length);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActivo((i) => (i - 1 + resultados.length) % resultados.length);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            elegir(resultados[activo]);
        } else if (e.key === 'Escape') {
            setAbierto(false);
        }
    };

    const mostrarLista = abierto && texto.trim().length >= 2;

    return (
        <div className="relative">
            <div className="relative">
                {cargando ? (
                    <LoaderCircle
                        className="absolute top-1/2 left-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
                        aria-hidden="true"
                    />
                ) : (
                    <Search
                        className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                        aria-hidden="true"
                    />
                )}
                <input
                    id={id}
                    type="search"
                    role="combobox"
                    aria-expanded={mostrarLista}
                    aria-controls={idLista}
                    aria-autocomplete="list"
                    aria-activedescendant={
                        mostrarLista && resultados[activo]
                            ? `${idLista}-${resultados[activo].id}`
                            : undefined
                    }
                    aria-invalid={invalido || undefined}
                    aria-describedby={ariaDescribedBy}
                    autoFocus={autoFocus}
                    autoComplete="off"
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    onKeyDown={teclado}
                    onFocus={() => setAbierto(true)}
                    onBlur={() =>
                        window.setTimeout(() => setAbierto(false), 120)
                    }
                    placeholder="Nombre, apellido o matrícula"
                    className={cn(
                        claseControl,
                        'h-10 pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden',
                    )}
                />
                {texto !== '' && (
                    <button
                        type="button"
                        onClick={() => setTexto('')}
                        aria-label="Limpiar búsqueda"
                        className="absolute top-1/2 right-2 grid size-6 -translate-y-1/2 place-items-center rounded text-muted-foreground hover:text-foreground"
                    >
                        <X className="size-3.5" aria-hidden="true" />
                    </button>
                )}
            </div>
            {mostrarLista && (
                <ul
                    id={idLista}
                    role="listbox"
                    aria-label="Alumnos encontrados"
                    className="scroll-fino absolute inset-x-0 top-full z-30 mt-1.5 max-h-72 overflow-auto rounded-lg border border-border bg-popover p-1 shadow-lg"
                >
                    {resultados.length === 0 && !cargando && (
                        <li className="px-3 py-6 text-center text-sm text-muted-foreground">
                            Ningún alumno coincide con «{texto.trim()}».
                        </li>
                    )}
                    {resultados.map((a, i) => (
                        <li
                            key={a.id}
                            id={`${idLista}-${a.id}`}
                            role="option"
                            aria-selected={i === activo}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => elegir(a)}
                            onMouseEnter={() => setActivo(i)}
                            className={cn(
                                'flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 text-sm',
                                i === activo &&
                                    'bg-accent text-accent-foreground',
                            )}
                        >
                            <span className="min-w-0 flex-1">
                                <span className="block truncate font-medium">
                                    {a.nombre}
                                </span>
                                <span className="block truncate text-xs text-muted-foreground">
                                    {a.matricula}
                                    {a.grupo ? ` — ${a.grupo}` : ''}
                                    {a.estatus !== 'activo'
                                        ? ' (no activo)'
                                        : ''}
                                </span>
                            </span>
                            <span
                                className={cn(
                                    'cifras shrink-0 text-xs',
                                    a.saldo > 0
                                        ? 'font-semibold text-foreground'
                                        : 'text-muted-foreground',
                                )}
                            >
                                {a.saldo > 0
                                    ? formatoMoneda(a.saldo)
                                    : 'Sin adeudo'}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
