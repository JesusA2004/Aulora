import { router } from '@inertiajs/react';
import { Command } from 'cmdk';
import {
    CornerDownLeft,
    GraduationCap,
    LoaderCircle,
    Search,
    UsersRound,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useNavegacionVisible } from '@/components/sistema/shell/barra-lateral';

type Resultado = {
    tipo: 'alumno' | 'tutor';
    id: number;
    titulo: string;
    detalle: string;
    href: string;
};

/**
 * Paleta de comandos (Ctrl/⌘ + K): ir a cualquier sección y buscar alumnos o
 * tutores por nombre o matrícula sin soltar el teclado.
 */
export function PaletaComandos({
    abierta,
    alCambiar,
}: {
    abierta: boolean;
    alCambiar: (abierta: boolean) => void;
}) {
    const { secciones } = useNavegacionVisible();
    const [consulta, setConsulta] = useState('');
    const [resultados, setResultados] = useState<Resultado[]>([]);
    const [buscando, setBuscando] = useState(false);

    useEffect(() => {
        const atajo = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                alCambiar(!abierta);
            }
        };

        window.addEventListener('keydown', atajo);

        return () => window.removeEventListener('keydown', atajo);
    }, [abierta, alCambiar]);

    useEffect(() => {
        if (consulta.trim().length < 2) {
            setResultados([]);

            return;
        }

        const control = new AbortController();
        const id = window.setTimeout(async () => {
            setBuscando(true);

            try {
                const respuesta = await fetch(
                    `/buscar?q=${encodeURIComponent(consulta.trim())}`,
                    {
                        headers: { Accept: 'application/json' },
                        signal: control.signal,
                    },
                );

                if (respuesta.ok) {
                    setResultados((await respuesta.json()) as Resultado[]);
                }
            } catch {
                // Búsqueda cancelada o sin conexión: se conservan los resultados previos.
            } finally {
                setBuscando(false);
            }
        }, 180);

        return () => {
            control.abort();
            window.clearTimeout(id);
        };
    }, [consulta]);

    const ir = (href: string) => {
        alCambiar(false);
        setConsulta('');
        router.visit(href);
    };

    return (
        <Dialog open={abierta} onOpenChange={alCambiar}>
            <DialogContent
                className="top-[18%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl"
                aria-describedby={undefined}
            >
                <DialogTitle className="sr-only">Buscar o ir a</DialogTitle>
                <Command
                    shouldFilter
                    label="Buscar o ir a"
                    className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground"
                >
                    <div className="flex items-center gap-2 border-b border-border px-4">
                        {buscando ? (
                            <LoaderCircle
                                className="size-4 animate-spin text-muted-foreground"
                                aria-hidden="true"
                            />
                        ) : (
                            <Search
                                className="size-4 text-muted-foreground"
                                aria-hidden="true"
                            />
                        )}
                        <Command.Input
                            value={consulta}
                            onValueChange={setConsulta}
                            placeholder="Busca un alumno, tutor o sección…"
                            className="h-12 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground/70"
                        />
                    </div>
                    <Command.List className="scroll-fino max-h-[min(60vh,420px)] overflow-y-auto p-1.5">
                        <Command.Empty className="px-3 py-8 text-center text-sm text-muted-foreground">
                            {buscando
                                ? 'Buscando…'
                                : 'Sin resultados. Prueba con el apellido o la matrícula.'}
                        </Command.Empty>
                        {resultados.length > 0 && (
                            <Command.Group heading="Personas">
                                {resultados.map((r) => (
                                    <Elemento
                                        key={`${r.tipo}-${r.id}`}
                                        valor={`${r.titulo} ${r.detalle}`}
                                        alElegir={() => ir(r.href)}
                                    >
                                        {r.tipo === 'alumno' ? (
                                            <GraduationCap
                                                className="size-4 text-muted-foreground"
                                                aria-hidden="true"
                                            />
                                        ) : (
                                            <UsersRound
                                                className="size-4 text-muted-foreground"
                                                aria-hidden="true"
                                            />
                                        )}
                                        <span className="min-w-0 flex-1 truncate">
                                            {r.titulo}
                                        </span>
                                        <span className="truncate text-xs text-muted-foreground">
                                            {r.detalle}
                                        </span>
                                    </Elemento>
                                ))}
                            </Command.Group>
                        )}
                        {secciones.map((seccion, i) => (
                            <Command.Group
                                key={seccion.titulo ?? i}
                                heading={seccion.titulo ?? 'General'}
                            >
                                {seccion.entradas.map((e) => (
                                    <Elemento
                                        key={e.titulo}
                                        valor={`${e.titulo} ${seccion.titulo ?? ''}`}
                                        alElegir={() => ir(e.href!)}
                                    >
                                        <e.icono
                                            className="size-4 text-muted-foreground"
                                            aria-hidden="true"
                                        />
                                        <span className="flex-1">
                                            {e.titulo}
                                        </span>
                                    </Elemento>
                                ))}
                            </Command.Group>
                        ))}
                    </Command.List>
                    <div className="flex items-center gap-3 border-t border-border bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                            <CornerDownLeft
                                className="size-3"
                                aria-hidden="true"
                            />{' '}
                            abrir
                        </span>
                        <span>↑↓ moverse</span>
                        <span>Esc cerrar</span>
                    </div>
                </Command>
            </DialogContent>
        </Dialog>
    );
}

function Elemento({
    valor,
    alElegir,
    children,
}: {
    valor: string;
    alElegir: () => void;
    children: React.ReactNode;
}) {
    return (
        <Command.Item
            value={valor}
            onSelect={alElegir}
            className="flex h-10 cursor-default items-center gap-2.5 rounded-md px-3 text-sm outline-none data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground"
        >
            {children}
        </Command.Item>
    );
}
