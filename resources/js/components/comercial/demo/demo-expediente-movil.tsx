import { AnimatePresence, motion } from 'motion/react';
import { Camera, Check, FileSignature, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as EventoPuntero } from 'react';
import { cn } from '@/lib/utils';

type Paso = 'foto' | 'firma' | 'listo';

/** Teléfono con el flujo real: foto del documento → firma del tutor → expediente actualizado. */
export function DemoExpedienteMovil({ className }: { className?: string }) {
    const [paso, setPaso] = useState<Paso>('foto');
    const [destello, setDestello] = useState(false);
    const [trazos, setTrazos] = useState(0);
    const lienzo = useRef<HTMLCanvasElement>(null);
    const dibujando = useRef(false);

    const capturar = () => {
        setDestello(true);
        window.setTimeout(() => {
            setDestello(false);
            setPaso('firma');
        }, 380);
    };

    useEffect(() => {
        if (paso !== 'firma' || !lienzo.current) {
            return;
        }

        const c = lienzo.current;
        const escala = window.devicePixelRatio || 1;
        c.width = c.clientWidth * escala;
        c.height = c.clientHeight * escala;
        const ctx = c.getContext('2d');

        if (ctx) {
            ctx.scale(escala, escala);
            ctx.lineWidth = 2.2;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.strokeStyle = '#193F35';
        }

        setTrazos(0);
    }, [paso]);

    const punto = (e: EventoPuntero<HTMLCanvasElement>) => {
        const r = e.currentTarget.getBoundingClientRect();

        return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    const iniciar = (e: EventoPuntero<HTMLCanvasElement>) => {
        const ctx = e.currentTarget.getContext('2d');

        if (!ctx) {
            return;
        }

        e.currentTarget.setPointerCapture(e.pointerId);
        dibujando.current = true;
        const { x, y } = punto(e);
        ctx.beginPath();
        ctx.moveTo(x, y);
    };

    const mover = (e: EventoPuntero<HTMLCanvasElement>) => {
        if (!dibujando.current) {
            return;
        }

        const ctx = e.currentTarget.getContext('2d');
        const { x, y } = punto(e);
        ctx?.lineTo(x, y);
        ctx?.stroke();
    };

    const terminar = () => {
        if (dibujando.current) {
            dibujando.current = false;
            setTrazos((t) => t + 1);
        }
    };

    /** Firma de ejemplo para quien navega con teclado o no quiere dibujar. */
    const firmaEjemplo = () => {
        const c = lienzo.current;
        const ctx = c?.getContext('2d');

        if (!c || !ctx) {
            return;
        }

        const w = c.clientWidth;
        const h = c.clientHeight;
        ctx.beginPath();
        ctx.moveTo(w * 0.15, h * 0.6);
        ctx.bezierCurveTo(
            w * 0.22,
            h * 0.1,
            w * 0.3,
            h * 0.9,
            w * 0.38,
            h * 0.45,
        );
        ctx.bezierCurveTo(
            w * 0.45,
            h * 0.15,
            w * 0.5,
            h * 0.75,
            w * 0.58,
            h * 0.5,
        );
        ctx.bezierCurveTo(
            w * 0.66,
            h * 0.3,
            w * 0.72,
            h * 0.7,
            w * 0.85,
            h * 0.4,
        );
        ctx.stroke();
        setTrazos((t) => t + 1);
    };

    const pasos: { clave: Paso; etiqueta: string }[] = [
        { clave: 'foto', etiqueta: 'Foto' },
        { clave: 'firma', etiqueta: 'Firma' },
        { clave: 'listo', etiqueta: 'Expediente' },
    ];
    const indice = pasos.findIndex((p) => p.clave === paso);

    return (
        <div
            className={cn(
                'relative mx-auto aspect-[9/18.5] w-[260px] rounded-[2.4rem] bg-tinta p-2.5 shadow-[0_40px_80px_-30px_rgb(14_36_30/0.55)]',
                className,
            )}
        >
            <div className="relative flex h-full flex-col overflow-hidden rounded-[1.9rem] bg-papel text-tinta">
                <div
                    className="flex items-center justify-center pt-2.5 pb-1"
                    aria-hidden="true"
                >
                    <span className="h-1.5 w-16 rounded-full bg-tinta/85" />
                </div>
                <ol
                    className="flex items-center gap-1 px-4 pt-2"
                    aria-label="Pasos"
                >
                    {pasos.map((p, i) => (
                        <li
                            key={p.clave}
                            className="flex flex-1 flex-col gap-1"
                        >
                            <span
                                className={cn(
                                    'h-1 rounded-full transition-colors duration-300',
                                    i <= indice
                                        ? 'bg-bosque-800'
                                        : 'bg-tinta/12',
                                )}
                            />
                            <span
                                className={cn(
                                    'text-[10px] font-medium',
                                    i === indice
                                        ? 'text-bosque-800'
                                        : 'text-tinta/45',
                                )}
                                aria-current={i === indice ? 'step' : undefined}
                            >
                                {p.etiqueta}
                            </span>
                        </li>
                    ))}
                </ol>

                <div className="relative min-h-0 flex-1">
                    <AnimatePresence mode="wait" initial={false}>
                        {paso === 'foto' && (
                            <motion.div
                                key="foto"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0, x: -20 }}
                                className="flex h-full flex-col px-4 pt-3 pb-4"
                            >
                                <p className="text-[13px] font-semibold">
                                    Acta de nacimiento
                                </p>
                                <p className="text-[11px] text-tinta/55">
                                    Valeria Ortiz Medina · 4.º A
                                </p>
                                <div className="relative mt-3 flex-1 overflow-hidden rounded-xl bg-bosque-950">
                                    <div className="absolute inset-x-5 top-5 bottom-6 rounded-md border-2 border-dashed border-laton-300/80" />
                                    <div
                                        className="absolute inset-x-8 top-9 space-y-2"
                                        aria-hidden="true"
                                    >
                                        <span className="block h-2 w-2/3 rounded bg-white/25" />
                                        <span className="block h-1.5 w-full rounded bg-white/15" />
                                        <span className="block h-1.5 w-5/6 rounded bg-white/15" />
                                        <span className="block h-1.5 w-full rounded bg-white/15" />
                                        <span className="block h-1.5 w-1/2 rounded bg-white/15" />
                                    </div>
                                    <p className="absolute inset-x-0 bottom-1 text-center text-[10px] text-white/70">
                                        Encuadra el documento
                                    </p>
                                    <AnimatePresence>
                                        {destello && (
                                            <motion.span
                                                initial={{ opacity: 0.9 }}
                                                animate={{ opacity: 0 }}
                                                transition={{ duration: 0.38 }}
                                                className="absolute inset-0 bg-white"
                                            />
                                        )}
                                    </AnimatePresence>
                                </div>
                                <button
                                    type="button"
                                    onClick={capturar}
                                    className="mx-auto mt-4 grid size-14 place-items-center rounded-full border-4 border-bosque-800/20 bg-bosque-800 text-papel transition-transform focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-laton-400 active:scale-95"
                                    aria-label="Tomar foto del documento"
                                >
                                    <Camera
                                        aria-hidden="true"
                                        className="size-5"
                                    />
                                </button>
                            </motion.div>
                        )}

                        {paso === 'firma' && (
                            <motion.div
                                key="firma"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                className="flex h-full flex-col px-4 pt-3 pb-4"
                            >
                                <p className="text-[13px] font-semibold">
                                    Consentimiento de uso de imagen
                                </p>
                                <p className="mt-1 text-[11px] leading-snug text-tinta/60">
                                    Autorizo al colegio a usar la fotografía de
                                    Valeria en su expediente y credencial
                                    escolar.
                                </p>
                                <p className="mt-3 text-[11px] font-medium text-tinta/70">
                                    Firma de Laura Medina (tutora)
                                </p>
                                <canvas
                                    ref={lienzo}
                                    onPointerDown={iniciar}
                                    onPointerMove={mover}
                                    onPointerUp={terminar}
                                    onPointerCancel={terminar}
                                    aria-label="Área de firma: dibuja con el dedo o el ratón"
                                    className="mt-1 h-28 w-full touch-none rounded-lg border border-dashed border-tinta/25 bg-white"
                                />
                                <div className="mt-1.5 flex items-center justify-between text-[11px]">
                                    <button
                                        type="button"
                                        onClick={firmaEjemplo}
                                        className="font-medium text-bosque-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-laton-400"
                                    >
                                        Usar firma de ejemplo
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const c = lienzo.current;
                                            c?.getContext('2d')?.clearRect(
                                                0,
                                                0,
                                                c.width,
                                                c.height,
                                            );
                                            setTrazos(0);
                                        }}
                                        className="inline-flex items-center gap-1 text-tinta/55 focus-visible:outline-2 focus-visible:outline-laton-400"
                                    >
                                        <RotateCcw
                                            aria-hidden="true"
                                            className="size-3"
                                        />
                                        Borrar
                                    </button>
                                </div>
                                <button
                                    type="button"
                                    disabled={trazos === 0}
                                    onClick={() => setPaso('listo')}
                                    className="mt-auto h-10 rounded-lg bg-bosque-800 text-[13px] font-semibold text-papel focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-laton-400 disabled:opacity-40"
                                >
                                    Firmar consentimiento
                                </button>
                            </motion.div>
                        )}

                        {paso === 'listo' && (
                            <motion.div
                                key="listo"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0 }}
                                className="flex h-full flex-col px-4 pt-3 pb-4"
                                role="status"
                            >
                                <p className="text-[13px] font-semibold">
                                    Expediente de Valeria
                                </p>
                                <ul className="mt-3 space-y-2">
                                    {[
                                        {
                                            t: 'Acta de nacimiento',
                                            d: 'Foto tomada hace un momento',
                                            i: Check,
                                        },
                                        {
                                            t: 'Consentimiento de imagen',
                                            d: 'Firmado por Laura Medina',
                                            i: FileSignature,
                                        },
                                    ].map(({ t, d, i: Icono }, n) => (
                                        <motion.li
                                            key={t}
                                            initial={{ opacity: 0, y: 8 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{
                                                delay: 0.1 + n * 0.12,
                                            }}
                                            className="flex items-start gap-2 rounded-lg border border-tinta/8 bg-white p-2.5"
                                        >
                                            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-salvia-200 text-bosque-800">
                                                <Icono
                                                    aria-hidden="true"
                                                    className="size-3.5"
                                                />
                                            </span>
                                            <span>
                                                <span className="block text-[12px] font-semibold">
                                                    {t}
                                                </span>
                                                <span className="block text-[11px] text-tinta/55">
                                                    {d}
                                                </span>
                                            </span>
                                        </motion.li>
                                    ))}
                                </ul>
                                <p className="mt-3 text-[11px] leading-snug text-tinta/55">
                                    Queda registrado quién firmó, cuándo y desde
                                    qué dispositivo.
                                </p>
                                <button
                                    type="button"
                                    onClick={() => setPaso('foto')}
                                    className="mt-auto h-10 rounded-lg border border-tinta/15 text-[13px] font-semibold text-bosque-800 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-laton-400"
                                >
                                    Repetir demostración
                                </button>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>
            <span className="absolute -bottom-8 left-1/2 -translate-x-1/2 rounded-full bg-laton-200 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-laton-700">
                Datos de ejemplo
            </span>
        </div>
    );
}
