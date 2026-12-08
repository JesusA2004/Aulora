import {
    CircleAlert,
    FileDown,
    LoaderCircle,
    Printer,
    Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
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
import { abrirPdfPost, peticion, urlsCaja } from './api';

type Alcance = 'todos' | 'nivel' | 'grupo';

type Resumen = {
    alumnos: number;
    fichas: number;
    pagadas: number;
    sin_cargo: number;
};

type DatosFichas = {
    periodo: string;
    periodo_etiqueta: string | null;
    resumen: Resumen;
    puede_generar: boolean;
    generacion_automatica: boolean;
    conceptos: (Opcion & { monto: string })[];
    grupos: Opcion[];
    niveles: { valor: string; etiqueta: string }[];
};

/** AAAA-MM del mes siguiente (hora local). */
export function mesSiguiente(): string {
    const hoy = new Date();
    const siguiente = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 1);

    return `${siguiente.getFullYear()}-${String(siguiente.getMonth() + 1).padStart(2, '0')}`;
}

function nombreMes(periodo: string): string {
    const [anio, mes] = periodo.split('-').map(Number);

    if (!anio || !mes) {
        return periodo;
    }

    return new Date(anio, mes - 1, 1).toLocaleDateString('es-MX', {
        month: 'long',
        year: 'numeric',
    });
}

function plural(n: number, uno: string, varios: string): string {
    return `${n.toLocaleString('es-MX')} ${n === 1 ? uno : varios}`;
}

/**
 * «Fichas del mes»: elige mes y alcance, avisa si faltan colegiaturas por
 * generar y abre la vista de impresión rápida (tres por hoja, con QR).
 * El PDF queda como descarga opcional.
 */
export function FichasDialogo({
    abierto,
    alCambiar,
}: {
    abierto: boolean;
    alCambiar: (v: boolean) => void;
}) {
    const [mes, setMes] = useState(mesSiguiente);
    const [alcance, setAlcance] = useState<Alcance>('todos');
    const [grupo, setGrupo] = useState<number | null>(null);
    const [nivel, setNivel] = useState<string | null>(null);
    const [concepto, setConcepto] = useState<number | null>(null);
    const [datos, setDatos] = useState<DatosFichas | null>(null);
    const [cargando, setCargando] = useState(false);
    const [generando, setGenerando] = useState(false);
    const [descargando, setDescargando] = useState(false);
    const [version, setVersion] = useState(0);

    const mesValido = /^\d{4}-\d{2}$/.test(mes);
    const alcanceListo =
        alcance === 'todos' ||
        (alcance === 'grupo' ? grupo !== null : nivel !== null);
    const filtros = {
        periodo: mes,
        grupo_id: alcance === 'grupo' ? grupo : null,
        nivel: alcance === 'nivel' ? nivel : null,
    };
    const consulta = new URLSearchParams(
        Object.entries(filtros).flatMap(([k, v]) =>
            v === null || v === '' ? [] : [[k, String(v)]],
        ),
    ).toString();

    useEffect(() => {
        if (!abierto || !mesValido || !alcanceListo) {
            return;
        }

        const control = new AbortController();
        const espera = window.setTimeout(() => {
            setCargando(true);
            peticion<DatosFichas>(urlsCaja.fichasResumen(consulta), {
                senal: control.signal,
            })
                .then(setDatos)
                .catch((e: Error) => {
                    if (e.name !== 'AbortError') {
                        toast.error(e.message);
                    }
                })
                .finally(() => setCargando(false));
        }, 150);

        return () => {
            window.clearTimeout(espera);
            control.abort();
        };
    }, [abierto, consulta, mesValido, alcanceListo, version]);

    const resumen = alcanceListo && mesValido ? datos?.resumen : undefined;
    const etiquetaMes = nombreMes(mes);
    const hayFichas = (resumen?.fichas ?? 0) > 0;
    const automatica = datos?.generacion_automatica ?? false;

    const imprimir = () => {
        window.open(urlsCaja.fichasImprimir(consulta), '_blank');
    };

    const descargarPdf = async () => {
        setDescargando(true);

        try {
            await abrirPdfPost(urlsCaja.fichas, filtros);
        } catch (e) {
            toast.error((e as Error).message);
        } finally {
            setDescargando(false);
        }
    };

    const generar = async () => {
        setGenerando(true);

        try {
            const r = await peticion<{ message: string; resumen: Resumen }>(
                urlsCaja.fichasColegiaturas,
                {
                    metodo: 'POST',
                    cuerpo: {
                        ...filtros,
                        concepto_cobro_id: automatica ? null : concepto,
                    },
                },
            );
            toast.success(r.message);
            setVersion((v) => v + 1);
        } catch (e) {
            toast.error((e as Error).message);
        } finally {
            setGenerando(false);
        }
    };

    return (
        <Dialog open={abierto} onOpenChange={alCambiar}>
            <DialogContent className="bg-surface sm:max-w-lg">
                <div>
                    <DialogTitle className="font-display text-lg font-bold">
                        Fichas de pago
                    </DialogTitle>
                    <DialogDescription className="mt-1 text-sm text-muted-foreground">
                        Con QR para cobrar en caja. Tres por hoja carta.
                    </DialogDescription>
                </div>

                <div className="grid gap-4">
                    <Campo etiqueta="Mes">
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

                    <div className="grid gap-2">
                        <div
                            role="radiogroup"
                            aria-label="Para quién"
                            className="grid grid-cols-3 gap-0.5 rounded-lg bg-muted/70 p-0.5"
                        >
                            {(
                                [
                                    ['todos', 'Todo el colegio'],
                                    ['nivel', 'Un nivel'],
                                    ['grupo', 'Un grupo'],
                                ] as const
                            ).map(([valor, etiqueta]) => (
                                <button
                                    key={valor}
                                    type="button"
                                    role="radio"
                                    aria-checked={alcance === valor}
                                    onClick={() => setAlcance(valor)}
                                    className={cn(
                                        'h-10 rounded-md px-2 text-sm font-medium',
                                        alcance === valor
                                            ? 'bg-surface shadow-xs'
                                            : 'text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    {etiqueta}
                                </button>
                            ))}
                        </div>
                        {alcance === 'nivel' && (
                            <Selector
                                aria-label="Nivel"
                                opciones={datos?.niveles ?? []}
                                valor={nivel}
                                alCambiar={(v) =>
                                    setNivel(v === null ? null : String(v))
                                }
                                marcador="Elige un nivel"
                            />
                        )}
                        {alcance === 'grupo' && (
                            <Selector
                                aria-label="Grupo"
                                opciones={datos?.grupos ?? []}
                                valor={grupo}
                                alCambiar={(v) =>
                                    setGrupo(v === null ? null : Number(v))
                                }
                                marcador="Elige un grupo"
                                vacioTexto="No hay grupos en el ciclo actual."
                            />
                        )}
                    </div>

                    <div
                        aria-live="polite"
                        className="min-h-[4.5rem] rounded-xl border border-border px-4 py-3"
                    >
                        {!resumen ? (
                            <p className="flex h-12 items-center gap-2 text-sm text-muted-foreground">
                                {cargando ? (
                                    <>
                                        <LoaderCircle
                                            className="size-4 animate-spin"
                                            aria-hidden="true"
                                        />
                                        Contando fichas…
                                    </>
                                ) : (
                                    'Elige para quién son las fichas.'
                                )}
                            </p>
                        ) : (
                            <div
                                className={cn(
                                    'transition-opacity',
                                    cargando && 'opacity-60',
                                )}
                            >
                                <p className="cifras font-display text-2xl font-bold">
                                    {plural(resumen.fichas, 'ficha', 'fichas')}
                                </p>
                                <p className="text-sm text-muted-foreground first-letter:uppercase">
                                    {etiquetaMes} ·{' '}
                                    {plural(
                                        resumen.alumnos,
                                        'alumno',
                                        'alumnos',
                                    )}
                                    {resumen.pagadas > 0 &&
                                        ` · ${plural(resumen.pagadas, 'ya pagada', 'ya pagadas')}`}
                                </p>
                            </div>
                        )}
                    </div>

                    {resumen && resumen.sin_cargo > 0 && (
                        <div className="grid gap-3 rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning">
                            <p className="flex items-start gap-2">
                                <CircleAlert
                                    className="mt-0.5 size-4 shrink-0"
                                    aria-hidden="true"
                                />
                                <span>
                                    <b>
                                        {plural(
                                            resumen.sin_cargo,
                                            'alumno aún no tiene',
                                            'alumnos aún no tienen',
                                        )}
                                    </b>{' '}
                                    la colegiatura de {etiquetaMes}.
                                    {!datos?.puede_generar &&
                                        ' Pide a finanzas que la genere para imprimir su ficha.'}
                                </span>
                            </p>
                            {datos?.puede_generar &&
                                (datos.conceptos.length === 0 ? (
                                    <p>
                                        Crea un concepto de colegiatura en
                                        Finanzas › Conceptos.
                                    </p>
                                ) : (
                                    <div className="flex flex-wrap items-center gap-2">
                                        {!automatica && (
                                            <Selector
                                                aria-label="Colegiatura"
                                                opciones={datos.conceptos}
                                                valor={concepto}
                                                alCambiar={(v) =>
                                                    setConcepto(
                                                        v === null
                                                            ? null
                                                            : Number(v),
                                                    )
                                                }
                                                marcador="¿Qué colegiatura?"
                                                className="min-w-48 flex-1 text-foreground"
                                            />
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => void generar()}
                                            disabled={
                                                generando ||
                                                (!automatica &&
                                                    concepto === null)
                                            }
                                            className="inline-flex h-10 items-center gap-1.5 rounded-md bg-surface px-3 font-semibold text-foreground shadow-xs hover:bg-accent disabled:opacity-50"
                                        >
                                            {generando ? (
                                                <LoaderCircle
                                                    className="size-4 animate-spin"
                                                    aria-hidden="true"
                                                />
                                            ) : (
                                                <Sparkles
                                                    className="size-4"
                                                    aria-hidden="true"
                                                />
                                            )}
                                            Generar{' '}
                                            {plural(
                                                resumen.sin_cargo,
                                                'colegiatura',
                                                'colegiaturas',
                                            )}
                                        </button>
                                    </div>
                                ))}
                        </div>
                    )}
                </div>

                <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                    <button
                        type="button"
                        onClick={imprimir}
                        disabled={!hayFichas || cargando}
                        className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-primary text-base font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                    >
                        <Printer className="size-5" aria-hidden="true" />
                        Imprimir
                    </button>
                    <button
                        type="button"
                        onClick={() => void descargarPdf()}
                        disabled={!hayFichas || descargando}
                        className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-border bg-surface px-4 text-sm font-medium hover:bg-accent disabled:opacity-50"
                    >
                        {descargando ? (
                            <LoaderCircle
                                className="size-4 animate-spin"
                                aria-hidden="true"
                            />
                        ) : (
                            <FileDown className="size-4" aria-hidden="true" />
                        )}
                        Descargar PDF
                    </button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
