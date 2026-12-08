import { Component, useEffect } from 'react';
import type { CSSProperties, ErrorInfo, ReactNode } from 'react';
import { ScrollTrigger } from '@/components/comercial/animaciones';
import { bloques as registro } from '@/components/comercial/bloques/registro';
import type { BloquePagina } from '@/components/comercial/bloques/tipos';

/**
 * Tokens claros fijos: la página comercial siempre se ve con la paleta de
 * marca, aunque el sistema operativo esté en modo oscuro.
 */
const temaClaro = {
    '--background': '#f7f8f5',
    '--foreground': '#17251f',
    '--surface': '#ffffff',
    '--card': '#ffffff',
    '--card-foreground': '#17251f',
    '--popover': '#ffffff',
    '--popover-foreground': '#17251f',
    '--primary': '#193f35',
    '--primary-foreground': '#f7f8f5',
    '--muted': '#eef1ec',
    '--muted-foreground': '#5b6a62',
    '--brass': '#d7a76b',
    '--danger': '#b4442f',
    '--border': '#e2e6df',
    '--border-strong': '#cbd2c8',
    '--input': '#d6dcd3',
    '--ring': '#43836a',
    colorScheme: 'light',
} as CSSProperties;

class LimiteError extends Component<
    { tipo: string; enEditor?: boolean; children: ReactNode },
    { error: boolean }
> {
    state = { error: false };

    static getDerivedStateFromError() {
        return { error: true };
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error(
            `Bloque «${this.props.tipo}» falló al mostrarse`,
            error,
            info.componentStack,
        );
    }

    render() {
        if (this.state.error) {
            return this.props.enEditor ? (
                <div className="mx-auto my-6 max-w-[1200px] rounded-xl border border-dashed border-ladrillo-500 p-6 text-sm text-ladrillo-500">
                    El bloque «{this.props.tipo}» no se pudo mostrar. Revisa su
                    contenido.
                </div>
            ) : null;
        }

        return this.props.children;
    }
}

function Bloque({
    bloque,
    enEditor,
}: {
    bloque: BloquePagina;
    enEditor?: boolean;
}) {
    const definicion = registro[bloque.tipo];

    if (!definicion) {
        return enEditor ? (
            <div className="mx-auto my-6 max-w-[1200px] rounded-xl border border-dashed border-tinta/30 p-6 text-sm text-tinta/60">
                Tipo de bloque desconocido: «{bloque.tipo}».
            </div>
        ) : null;
    }

    const Componente = definicion.componente;
    const contenido = {
        ...(definicion.porDefecto as Record<string, unknown>),
        ...bloque.contenido,
    };
    const animacion = definicion.animaciones.includes(bloque.animacion)
        ? bloque.animacion
        : definicion.animacionPorDefecto;

    return (
        <LimiteError tipo={bloque.tipo} enEditor={enEditor}>
            <Componente
                contenido={contenido}
                animacion={animacion}
                enEditor={enEditor}
            />
        </LimiteError>
    );
}

/**
 * Pinta una página de bloques. La navegación va antes de <main> y el pie
 * después; el resto, en orden, dentro de <main>. Los bloques ocultos no se
 * pintan (en el editor tampoco: el Studio los marca en su lista).
 */
export function RenderizadorPagina({
    bloques,
    enEditor = false,
}: {
    bloques: BloquePagina[];
    enEditor?: boolean;
}) {
    const visibles = bloques.filter((b) => b.visible !== false);
    const encabezado = visibles.filter((b) => b.tipo === 'navegacion');
    const pie = visibles.filter((b) => b.tipo === 'pie');
    const cuerpo = visibles.filter(
        (b) => b.tipo !== 'navegacion' && b.tipo !== 'pie',
    );

    useEffect(() => {
        // Las imágenes y fuentes cambian alturas: recalcula los disparadores al cargar.
        const recalcular = () => ScrollTrigger.refresh();
        window.addEventListener('load', recalcular);
        document.fonts?.ready.then(recalcular).catch(() => undefined);

        return () => window.removeEventListener('load', recalcular);
    }, [bloques]);

    return (
        <div
            style={temaClaro}
            className="min-h-svh bg-papel font-sans text-tinta antialiased"
        >
            {!enEditor && (
                <a
                    href="#contenido"
                    className="sr-only z-50 rounded-md bg-bosque-800 px-4 py-2 text-sm font-semibold text-papel focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
                >
                    Saltar al contenido
                </a>
            )}
            {encabezado.map((b) => (
                <Bloque key={b.id} bloque={b} enEditor={enEditor} />
            ))}
            <main id="contenido" tabIndex={-1} className="outline-none">
                {cuerpo.map((b) => (
                    <Bloque key={b.id} bloque={b} enEditor={enEditor} />
                ))}
            </main>
            {pie.map((b) => (
                <Bloque key={b.id} bloque={b} enEditor={enEditor} />
            ))}
        </div>
    );
}
