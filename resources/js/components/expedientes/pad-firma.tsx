import { Eraser, Type } from 'lucide-react';
import {
    useCallback,
    useEffect,
    useImperativeHandle,
    useRef,
    useState,
} from 'react';
import type { Ref } from 'react';
import { cn } from '@/lib/utils';

type Punto = { x: number; y: number; p: number };
type Trazo = Punto[];

export type PadFirmaRef = {
    vacio: () => boolean;
    limpiar: () => void;
    /** PNG con fondo transparente, listo para enviar como data URI. */
    aPng: () => string | null;
};

/**
 * Pad de firma propio (sin librerías): eventos de puntero para dedo, lápiz y
 * ratón, trazo suavizado con curvas cuadráticas y grosor según velocidad y
 * presión. Guarda los trazos en coordenadas relativas para redibujar al
 * cambiar el tamaño (girar el teléfono). Alternativa accesible: firmar con
 * el nombre escrito.
 */
export function PadFirma({
    ref,
    nombre,
    alCambiar,
    invalido,
    color = '#17251F',
    idDescripcion,
}: {
    ref?: Ref<PadFirmaRef>;
    /** Nombre del firmante, para la alternativa de firma escrita. */
    nombre?: string;
    alCambiar?: (vacio: boolean) => void;
    invalido?: boolean;
    color?: string;
    idDescripcion?: string;
}) {
    const lienzo = useRef<HTMLCanvasElement>(null);
    const contenedor = useRef<HTMLDivElement>(null);
    const trazos = useRef<Trazo[]>([]);
    const actual = useRef<Trazo | null>(null);
    const texto = useRef<string | null>(null);
    const [vacio, setVacio] = useState(true);

    const marcar = useCallback(
        (v: boolean) => {
            setVacio(v);
            alCambiar?.(v);
        },
        [alCambiar],
    );

    const ancho = (a: Punto, b: Punto, w: number) => {
        const distancia = Math.hypot(b.x - a.x, b.y - a.y) * w;
        const base = Math.max(1.4, Math.min(3.6, 3.6 - distancia / 18));

        return base * (0.6 + 0.8 * (b.p || 0.5));
    };

    const dibujar = useCallback(() => {
        const c = lienzo.current;

        if (!c) {
            return;
        }

        const ctx = c.getContext('2d');

        if (!ctx) {
            return;
        }

        const dpr = window.devicePixelRatio || 1;
        const w = c.width / dpr;
        const h = c.height / dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        if (texto.current) {
            const tam = Math.min(
                h * 0.42,
                (w * 1.6) / Math.max(8, texto.current.length),
            );
            ctx.font = `italic 500 ${tam}px "Segoe Script", "Brush Script MT", "Snell Roundhand", cursive`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'alphabetic';
            ctx.fillText(texto.current, w / 2, h * 0.68, w * 0.92);

            return;
        }

        for (const trazo of [
            ...trazos.current,
            ...(actual.current ? [actual.current] : []),
        ]) {
            if (trazo.length === 1) {
                ctx.beginPath();
                ctx.arc(trazo[0].x * w, trazo[0].y * h, 1.8, 0, Math.PI * 2);
                ctx.fill();
                continue;
            }

            for (let i = 1; i < trazo.length; i++) {
                const a = trazo[i - 1];
                const b = trazo[i];
                const anterior = trazo[i - 2] ?? a;
                ctx.beginPath();
                ctx.lineWidth = ancho(a, b, w);
                ctx.moveTo(
                    ((anterior.x + a.x) / 2) * w,
                    ((anterior.y + a.y) / 2) * h,
                );
                ctx.quadraticCurveTo(
                    a.x * w,
                    a.y * h,
                    ((a.x + b.x) / 2) * w,
                    ((a.y + b.y) / 2) * h,
                );
                ctx.stroke();
            }
        }
    }, [color]);

    // Tamaño nítido en pantallas de alta densidad; redibuja al girar el teléfono.
    useEffect(() => {
        const c = lienzo.current;
        const caja = contenedor.current;

        if (!c || !caja) {
            return;
        }

        const ajustar = () => {
            const dpr = window.devicePixelRatio || 1;
            const { width, height } = caja.getBoundingClientRect();
            c.width = Math.round(width * dpr);
            c.height = Math.round(height * dpr);
            dibujar();
        };

        ajustar();
        const observador = new ResizeObserver(ajustar);
        observador.observe(caja);

        return () => observador.disconnect();
    }, [dibujar]);

    const punto = (e: React.PointerEvent<HTMLCanvasElement>): Punto => {
        const r = e.currentTarget.getBoundingClientRect();

        return {
            x: (e.clientX - r.left) / r.width,
            y: (e.clientY - r.top) / r.height,
            p: e.pointerType === 'pen' ? e.pressure : 0.5,
        };
    };

    const limpiar = useCallback(() => {
        trazos.current = [];
        actual.current = null;
        texto.current = null;
        dibujar();
        marcar(true);
    }, [dibujar, marcar]);

    useImperativeHandle(
        ref,
        () => ({
            vacio: () => trazos.current.length === 0 && !texto.current,
            limpiar,
            aPng: () =>
                trazos.current.length === 0 && !texto.current
                    ? null
                    : (lienzo.current?.toDataURL('image/png') ?? null),
        }),
        [limpiar],
    );

    return (
        <div className="grid gap-2">
            <div
                ref={contenedor}
                className={cn(
                    'relative h-48 w-full touch-none overflow-hidden rounded-xl border-2 border-dashed bg-surface select-none sm:h-52',
                    invalido
                        ? 'border-danger'
                        : vacio
                          ? 'border-border-strong'
                          : 'border-primary/50',
                )}
            >
                {/* Línea de firma con marca de latón */}
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-6 bottom-12 border-b border-foreground/25"
                />
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-[2.6rem] left-6 font-display text-lg leading-none text-brass"
                >
                    ×
                </span>
                {vacio && (
                    <p
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-sm text-muted-foreground"
                    >
                        Firma aquí con el dedo o el ratón
                    </p>
                )}
                <canvas
                    ref={lienzo}
                    role="img"
                    aria-label={
                        vacio ? 'Recuadro de firma vacío' : 'Firma capturada'
                    }
                    aria-describedby={idDescripcion}
                    className="absolute inset-0 size-full cursor-crosshair"
                    onPointerDown={(e) => {
                        if (e.button !== 0 && e.pointerType === 'mouse') {
                            return;
                        }

                        e.currentTarget.setPointerCapture(e.pointerId);
                        texto.current = null;
                        actual.current = [punto(e)];
                        dibujar();
                    }}
                    onPointerMove={(e) => {
                        if (!actual.current) {
                            return;
                        }

                        const eventos =
                            e.nativeEvent.getCoalescedEvents?.() ?? [
                                e.nativeEvent,
                            ];
                        const r = e.currentTarget.getBoundingClientRect();

                        for (const ev of eventos) {
                            actual.current.push({
                                x: (ev.clientX - r.left) / r.width,
                                y: (ev.clientY - r.top) / r.height,
                                p: ev.pointerType === 'pen' ? ev.pressure : 0.5,
                            });
                        }

                        dibujar();
                    }}
                    onPointerUp={() => {
                        if (actual.current) {
                            trazos.current.push(actual.current);
                            actual.current = null;
                            dibujar();
                            marcar(false);
                        }
                    }}
                    onPointerCancel={() => {
                        actual.current = null;
                        dibujar();
                    }}
                />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                    type="button"
                    disabled={!nombre || nombre.trim().length < 3}
                    onClick={() => {
                        trazos.current = [];
                        texto.current = nombre?.trim() ?? null;
                        dibujar();
                        marcar(false);
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-md px-2 text-[13px] text-muted-foreground hover:text-foreground disabled:opacity-40"
                >
                    <Type className="size-4" aria-hidden="true" />
                    Usar mi nombre escrito como firma
                </button>
                <button
                    type="button"
                    onClick={limpiar}
                    disabled={vacio}
                    className="inline-flex h-10 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-foreground hover:bg-accent disabled:opacity-40"
                >
                    <Eraser className="size-4" aria-hidden="true" />
                    Borrar firma
                </button>
            </div>
        </div>
    );
}
