import { LoaderCircle } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Campo, claseControl } from '@/components/sistema/campo';
import { Selector } from '@/components/sistema/selector';
import type { Opcion } from '@/components/sistema/selector';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { abrirPdfPost, urlsCaja } from './api';

export type GrupoFicha = {
    id: number;
    etiqueta: string;
    nivel: string;
    nivel_etiqueta: string;
};

/**
 * «Generar fichas del mes»: PDF con una ficha por alumno (dos por hoja) de
 * las colegiaturas pendientes del periodo, por grupo o por nivel.
 */
export function FichasDialogo({
    abierto,
    alCambiar,
    grupos,
    periodo,
}: {
    abierto: boolean;
    alCambiar: (v: boolean) => void;
    grupos: GrupoFicha[];
    periodo: string;
}) {
    const [alcance, setAlcance] = useState<'grupo' | 'nivel' | 'todos'>(
        'grupo',
    );
    const [grupo, setGrupo] = useState<number | null>(null);
    const [nivel, setNivel] = useState<string | null>(null);
    const [mes, setMes] = useState(periodo);
    const [generando, setGenerando] = useState(false);

    const niveles = [
        ...new Map(grupos.map((g) => [g.nivel, g.nivel_etiqueta])).entries(),
    ].map(([valor, etiqueta]) => ({ valor, etiqueta }));
    const opcionesGrupo: Opcion[] = grupos.map((g) => ({
        valor: g.id,
        etiqueta: g.etiqueta,
        grupo: g.nivel_etiqueta,
    }));
    const listo =
        /^\d{4}-\d{2}$/.test(mes) &&
        (alcance === 'todos' ||
            (alcance === 'grupo' ? grupo !== null : nivel !== null));

    const generar = async () => {
        setGenerando(true);

        try {
            await abrirPdfPost(urlsCaja.fichas, {
                periodo: mes,
                grupo_id: alcance === 'grupo' ? grupo : null,
                nivel: alcance === 'nivel' ? nivel : null,
            });
            alCambiar(false);
        } catch (e) {
            toast.error((e as Error).message);
        } finally {
            setGenerando(false);
        }
    };

    return (
        <Dialog open={abierto} onOpenChange={alCambiar}>
            <DialogContent className="bg-surface sm:max-w-md">
                <div>
                    <DialogTitle className="font-display text-lg font-bold">
                        Generar fichas de pago
                    </DialogTitle>
                    <DialogDescription className="mt-1 text-sm text-muted-foreground">
                        Una ficha por colegiatura pendiente, con su QR para
                        cobrar en caja. Dos por hoja carta.
                    </DialogDescription>
                </div>
                <div className="grid gap-4">
                    <Campo etiqueta="Mes" requerido>
                        {(p) => (
                            <input
                                {...p}
                                type="month"
                                className={cn(claseControl, 'h-11')}
                                value={mes}
                                onChange={(e) => setMes(e.target.value)}
                            />
                        )}
                    </Campo>
                    <div
                        role="radiogroup"
                        aria-label="Para quién"
                        className="inline-flex gap-0.5 justify-self-start rounded-lg bg-muted/70 p-0.5"
                    >
                        {(
                            [
                                ['grupo', 'Un grupo'],
                                ['nivel', 'Un nivel'],
                                ['todos', 'Toda la escuela'],
                            ] as const
                        ).map(([valor, etiqueta]) => (
                            <button
                                key={valor}
                                type="button"
                                role="radio"
                                aria-checked={alcance === valor}
                                onClick={() => setAlcance(valor)}
                                className={cn(
                                    'h-9 rounded-md px-3 text-sm font-medium',
                                    alcance === valor
                                        ? 'bg-surface shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground',
                                )}
                            >
                                {etiqueta}
                            </button>
                        ))}
                    </div>
                    {alcance === 'grupo' && (
                        <Campo etiqueta="Grupo">
                            {(p) => (
                                <Selector
                                    id={p.id}
                                    opciones={opcionesGrupo}
                                    valor={grupo}
                                    alCambiar={(v) =>
                                        setGrupo(v === null ? null : Number(v))
                                    }
                                    marcador="Elige un grupo"
                                    vacioTexto="No hay grupos en el ciclo actual."
                                />
                            )}
                        </Campo>
                    )}
                    {alcance === 'nivel' && (
                        <Campo etiqueta="Nivel">
                            {(p) => (
                                <Selector
                                    id={p.id}
                                    opciones={niveles}
                                    valor={nivel}
                                    alCambiar={(v) =>
                                        setNivel(v === null ? null : String(v))
                                    }
                                    marcador="Elige un nivel"
                                />
                            )}
                        </Campo>
                    )}
                </div>
                <button
                    type="button"
                    onClick={() => void generar()}
                    disabled={!listo || generando}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-primary font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                    {generando && (
                        <LoaderCircle
                            className="size-4 animate-spin"
                            aria-hidden="true"
                        />
                    )}
                    {generando ? 'Generando PDF…' : 'Generar fichas'}
                </button>
            </DialogContent>
        </Dialog>
    );
}
