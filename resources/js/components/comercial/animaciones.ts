import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { RefObject } from 'react';
import type { PresetAnimacion } from '@/components/comercial/bloques/tipos';

gsap.registerPlugin(ScrollTrigger, useGSAP);

/**
 * Presets de animación de la página comercial (GSAP + ScrollTrigger).
 *
 * Cada bloque llama `useAnimacionBloque(ref, animacion)` y marca dentro de su
 * marcado qué se anima con atributos de datos:
 *
 * - `data-animar`              elementos que aparecen (revelar, escalonado). Si no hay, se anima el bloque completo.
 * - `data-parallax="0.12"`     capas que se desplazan a otra velocidad (fracción de su alto).
 * - `data-marquesina="40"`     pista que se desliza sin fin; su contenido debe ir duplicado (segundos por vuelta).
 * - `data-contador="1200"`     cifra que cuenta desde 0 (con `data-prefijo` / `data-sufijo` opcionales).
 * - `data-flotar`              elementos que flotan con suavidad.
 * - `data-zoom`                imagen que se acerca al hacer scroll.
 *
 * Con `prefers-reduced-motion: reduce` no se ejecuta nada: el contenido queda visible y quieto.
 */

export const etiquetasAnimacion: Record<PresetAnimacion, string> = {
    ninguna: 'Sin animación',
    revelar: 'Aparecer al hacer scroll',
    escalonado: 'Aparecer en secuencia',
    parallax: 'Profundidad (parallax)',
    marquesina: 'Desplazamiento continuo',
    contador: 'Cifras que cuentan',
    flotar: 'Flotar suave',
    'zoom-suave': 'Acercamiento suave',
};

const sinMovimiento = '(prefers-reduced-motion: reduce)';

export function prefiereMenosMovimiento(): boolean {
    return (
        typeof window !== 'undefined' &&
        window.matchMedia(sinMovimiento).matches
    );
}

function objetivos(raiz: HTMLElement, selector: string): HTMLElement[] {
    return Array.from(raiz.querySelectorAll<HTMLElement>(selector));
}

function revelar(
    raiz: HTMLElement,
    enEditor: boolean,
    escalonar: boolean,
): void {
    const elementos = objetivos(raiz, '[data-animar]');
    const lista = elementos.length > 0 ? elementos : [raiz];

    if (escalonar) {
        gsap.from(lista, {
            autoAlpha: 0,
            y: 26,
            duration: 0.75,
            ease: 'power3.out',
            stagger: 0.08,
            scrollTrigger: enEditor
                ? undefined
                : { trigger: raiz, start: 'top 82%', once: true },
        });

        return;
    }

    lista.forEach((el) => {
        gsap.from(el, {
            autoAlpha: 0,
            y: 22,
            duration: 0.9,
            ease: 'power3.out',
            scrollTrigger: enEditor
                ? undefined
                : { trigger: el, start: 'top 88%', once: true },
        });
    });
}

function contador(raiz: HTMLElement, enEditor: boolean): boolean {
    const cifras = objetivos(raiz, '[data-contador]');
    const formato = new Intl.NumberFormat('es-MX', {
        maximumFractionDigits: 0,
    });

    cifras.forEach((el) => {
        const destino = Number(el.dataset.contador);

        if (!Number.isFinite(destino)) {
            return;
        }

        const prefijo = el.dataset.prefijo ?? '';
        const sufijo = el.dataset.sufijo ?? '';
        const estado = { valor: 0 };

        gsap.to(estado, {
            valor: destino,
            duration: 1.6,
            ease: 'power2.out',
            scrollTrigger: enEditor
                ? undefined
                : { trigger: el, start: 'top 90%', once: true },
            onUpdate: () => {
                el.textContent = `${prefijo}${formato.format(estado.valor)}${sufijo}`;
            },
        });
    });

    return cifras.length > 0;
}

function aplicar(
    raiz: HTMLElement,
    preset: PresetAnimacion,
    enEditor: boolean,
): void {
    switch (preset) {
        case 'ninguna':
            return;
        case 'revelar':
            revelar(raiz, enEditor, false);

            return;
        case 'escalonado':
            revelar(raiz, enEditor, true);

            return;
        case 'parallax': {
            objetivos(raiz, '[data-parallax]').forEach((el) => {
                const velocidad = Number(el.dataset.parallax || '0.12');
                gsap.fromTo(
                    el,
                    { yPercent: -velocidad * 100 },
                    {
                        yPercent: velocidad * 100,
                        ease: 'none',
                        scrollTrigger: {
                            trigger: raiz,
                            start: 'top bottom',
                            end: 'bottom top',
                            scrub: true,
                        },
                    },
                );
            });
            revelar(raiz, enEditor, false);

            return;
        }
        case 'marquesina': {
            const pistas = objetivos(raiz, '[data-marquesina]');
            pistas.forEach((el) => {
                const tween = gsap.to(el, {
                    xPercent: -50,
                    repeat: -1,
                    ease: 'none',
                    duration: Number(el.dataset.marquesina || '40'),
                });
                el.addEventListener('mouseenter', () => tween.timeScale(0.25));
                el.addEventListener('mouseleave', () => tween.timeScale(1));
            });

            if (pistas.length === 0) {
                revelar(raiz, enEditor, false);
            }

            return;
        }
        case 'contador':
            if (!contador(raiz, enEditor)) {
                revelar(raiz, enEditor, true);
            }

            return;
        case 'flotar': {
            const elementos = objetivos(raiz, '[data-flotar]');
            elementos.forEach((el, i) => {
                gsap.to(el, {
                    y: -10,
                    duration: 2.8 + i * 0.45,
                    yoyo: true,
                    repeat: -1,
                    ease: 'sine.inOut',
                });
            });

            if (elementos.length === 0) {
                revelar(raiz, enEditor, false);
            }

            return;
        }
        case 'zoom-suave': {
            const elementos = objetivos(raiz, '[data-zoom]');
            elementos.forEach((el) => {
                gsap.fromTo(
                    el,
                    { scale: 1.1 },
                    {
                        scale: 1,
                        ease: 'none',
                        scrollTrigger: {
                            trigger: raiz,
                            start: 'top bottom',
                            end: 'bottom 40%',
                            scrub: true,
                        },
                    },
                );
            });
            revelar(raiz, enEditor, false);

            return;
        }
    }
}

/**
 * Aplica un preset de animación al bloque. Los tweens se revierten al
 * desmontar o al cambiar de preset (útil en el editor del Studio).
 */
export function useAnimacionBloque(
    alcance: RefObject<HTMLElement | null>,
    preset: PresetAnimacion,
    enEditor = false,
): void {
    useGSAP(
        () => {
            const raiz = alcance.current;

            if (!raiz || preset === 'ninguna') {
                return;
            }

            const mm = gsap.matchMedia();
            mm.add('(prefers-reduced-motion: no-preference)', () => {
                aplicar(raiz, preset, enEditor);
            });

            return () => mm.revert();
        },
        {
            scope: alcance,
            dependencies: [preset, enEditor],
            revertOnUpdate: true,
        },
    );
}

export { gsap, ScrollTrigger };
