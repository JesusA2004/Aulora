import { Camera, CameraOff, LoaderCircle, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';

type Detector = {
    detect: (fuente: CanvasImageSource) => Promise<{ rawValue: string }[]>;
};
type DetectorCtor = new (opciones: { formats: string[] }) => Detector;

const FORMATOS = [
    'qr_code',
    'ean_13',
    'ean_8',
    'code_128',
    'code_39',
    'upc_a',
    'upc_e',
    'itf',
];

/** Pitido corto y vibración al leer un código. */
export function avisoLectura(ok = true): void {
    try {
        navigator.vibrate?.(ok ? 60 : [40, 60, 40]);
        const Contexto =
            window.AudioContext ??
            (window as unknown as { webkitAudioContext: typeof AudioContext })
                .webkitAudioContext;
        const audio = new Contexto();
        const osc = audio.createOscillator();
        const vol = audio.createGain();
        osc.frequency.value = ok ? 1320 : 330;
        vol.gain.setValueAtTime(0.12, audio.currentTime);
        vol.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.12);
        osc.connect(vol).connect(audio.destination);
        osc.start();
        osc.stop(audio.currentTime + 0.13);
        osc.onended = () => void audio.close();
    } catch {
        // Sin audio disponible: no pasa nada.
    }
}

/**
 * Escáner con la cámara del teléfono o tableta. Usa la Barcode Detection API
 * nativa cuando existe y, si no, ZXing (se carga solo al abrir). Lee QR y
 * códigos de barras (EAN, UPC, Code 128/39). Sigue leyendo hasta cerrarlo:
 * ideal para pasar varios productos seguidos.
 */
export function Escaner({
    abierto,
    alCambiar,
    alLeer,
}: {
    abierto: boolean;
    alCambiar: (v: boolean) => void;
    alLeer: (codigo: string) => void;
}) {
    const video = useRef<HTMLVideoElement>(null);
    const [estado, setEstado] = useState<'iniciando' | 'leyendo' | 'error'>(
        'iniciando',
    );
    const [error, setError] = useState('');
    const [ultimo, setUltimo] = useState<string | null>(null);
    const alLeerRef = useRef(alLeer);
    alLeerRef.current = alLeer;

    useEffect(() => {
        if (!abierto) {
            return;
        }

        let activo = true;
        let flujo: MediaStream | null = null;
        let detenerZxing: (() => void) | null = null;
        let reciente = { codigo: '', en: 0 };

        const entregar = (codigo: string) => {
            const ahora = Date.now();

            // El mismo código frente a la cámara no se cuenta dos veces seguidas.
            if (codigo === reciente.codigo && ahora - reciente.en < 1800) {
                return;
            }

            reciente = { codigo, en: ahora };
            setUltimo(codigo);
            alLeerRef.current(codigo);
        };

        const iniciar = async () => {
            setEstado('iniciando');
            setError('');

            if (!navigator.mediaDevices?.getUserMedia) {
                setEstado('error');
                setError(
                    'Este navegador no permite usar la cámara. Abre Aulora con https o usa el lector USB.',
                );

                return;
            }

            try {
                const Nativo = (
                    window as unknown as {
                        BarcodeDetector?: DetectorCtor & {
                            getSupportedFormats?: () => Promise<string[]>;
                        };
                    }
                ).BarcodeDetector;
                const soportados = Nativo?.getSupportedFormats
                    ? await Nativo.getSupportedFormats()
                    : [];

                if (Nativo && soportados.includes('qr_code')) {
                    flujo = await navigator.mediaDevices.getUserMedia({
                        video: {
                            facingMode: { ideal: 'environment' },
                            width: { ideal: 1280 },
                        },
                        audio: false,
                    });

                    if (!activo || !video.current) {
                        return;
                    }

                    video.current.srcObject = flujo;
                    await video.current.play();
                    setEstado('leyendo');
                    const detector = new Nativo({
                        formats: FORMATOS.filter((f) => soportados.includes(f)),
                    });

                    const ciclo = async () => {
                        if (!activo || !video.current) {
                            return;
                        }

                        try {
                            if (video.current.readyState >= 2) {
                                const encontrados = await detector.detect(
                                    video.current,
                                );

                                if (encontrados[0]?.rawValue) {
                                    entregar(encontrados[0].rawValue);
                                }
                            }
                        } catch {
                            // Cuadro ilegible: se intenta con el siguiente.
                        }

                        window.setTimeout(
                            () => requestAnimationFrame(() => void ciclo()),
                            120,
                        );
                    };

                    void ciclo();

                    return;
                }

                const { BrowserMultiFormatReader } =
                    await import('@zxing/browser');
                const lector = new BrowserMultiFormatReader();

                if (!activo || !video.current) {
                    return;
                }

                const controles = await lector.decodeFromConstraints(
                    {
                        video: { facingMode: { ideal: 'environment' } },
                        audio: false,
                    },
                    video.current,
                    (resultado) => {
                        if (resultado) {
                            entregar(resultado.getText());
                        }
                    },
                );
                detenerZxing = () => controles.stop();
                setEstado('leyendo');
            } catch (e) {
                setEstado('error');
                setError(
                    (e as Error).name === 'NotAllowedError'
                        ? 'El permiso de la cámara está bloqueado. Actívalo en la configuración del navegador para escanear.'
                        : 'No se pudo abrir la cámara. Revisa que ninguna otra app la esté usando.',
                );
            }
        };

        void iniciar();

        return () => {
            activo = false;
            detenerZxing?.();
            flujo?.getTracks().forEach((t) => t.stop());
            setUltimo(null);
        };
    }, [abierto]);

    return (
        <Dialog open={abierto} onOpenChange={alCambiar}>
            <DialogContent className="gap-0 overflow-hidden border-0 bg-tinta p-0 text-white sm:max-w-md [&>button]:hidden">
                <DialogTitle className="sr-only">Escanear código</DialogTitle>
                <DialogDescription className="sr-only">
                    Apunta la cámara al QR de la ficha de pago o al código del
                    producto.
                </DialogDescription>
                <div className="relative aspect-[3/4] w-full sm:aspect-square">
                    <video
                        ref={video}
                        className="absolute inset-0 size-full object-cover"
                        muted
                        playsInline
                    />
                    {estado === 'leyendo' && (
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 grid place-items-center"
                        >
                            <div className="size-[62%] rounded-2xl border-2 border-brass shadow-[0_0_0_100vmax_rgb(0_0_0/0.45)]" />
                        </div>
                    )}
                    {estado === 'iniciando' && (
                        <div className="absolute inset-0 grid place-items-center">
                            <LoaderCircle
                                className="size-8 animate-spin text-white/70"
                                aria-label="Abriendo cámara"
                            />
                        </div>
                    )}
                    {estado === 'error' && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-8 text-center">
                            <CameraOff
                                className="size-8 text-white/70"
                                aria-hidden="true"
                            />
                            <p className="text-sm text-white/85">{error}</p>
                        </div>
                    )}
                    <button
                        type="button"
                        onClick={() => alCambiar(false)}
                        className="absolute top-3 right-3 grid size-11 place-items-center rounded-full bg-black/50 text-white"
                        aria-label="Cerrar escáner"
                    >
                        <X className="size-5" aria-hidden="true" />
                    </button>
                </div>
                <div
                    className="flex min-h-16 items-center gap-3 px-4 py-3 text-sm"
                    aria-live="polite"
                >
                    <Camera
                        className="size-4 shrink-0 text-brass"
                        aria-hidden="true"
                    />
                    {ultimo ? (
                        <span className="truncate">
                            Leído:{' '}
                            <span className="font-mono text-white/80">
                                {ultimo.startsWith('AUL:F:')
                                    ? 'ficha de pago'
                                    : ultimo}
                            </span>
                        </span>
                    ) : (
                        <span className="text-white/75">
                            Apunta al QR de la ficha o al código del producto.
                            Puedes escanear varios seguidos.
                        </span>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
