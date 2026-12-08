import type { Transition, Variants } from 'motion/react';

/**
 * Presets de movimiento del sistema administrativo: rápidos y discretos.
 * Motion respeta prefers-reduced-motion mediante <MotionConfig reducedMotion="user">
 * (configurado en app.tsx).
 */
export const transicion = {
    rapida: { duration: 0.14, ease: [0.22, 1, 0.36, 1] } satisfies Transition,
    base: { duration: 0.22, ease: [0.22, 1, 0.36, 1] } satisfies Transition,
    resorte: {
        type: 'spring',
        stiffness: 520,
        damping: 38,
        mass: 0.8,
    } satisfies Transition,
    resorteSuave: {
        type: 'spring',
        stiffness: 260,
        damping: 30,
    } satisfies Transition,
};

export const aparecer: Variants = {
    oculto: { opacity: 0, y: 4 },
    visible: { opacity: 1, y: 0, transition: transicion.base },
    salida: { opacity: 0, y: -2, transition: transicion.rapida },
};

/** Lista escalonada corta: solo para bloques de pocos elementos, nunca en tablas. */
export const escalonado: Variants = {
    visible: { transition: { staggerChildren: 0.035 } },
};
