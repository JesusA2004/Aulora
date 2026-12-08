import { useCallback, useRef, useState } from 'react';

const LIMITE = 120;
const VENTANA_AGRUPAR_MS = 800;

/**
 * Estado con deshacer/rehacer. Los cambios con la misma `agrupar` dentro de
 * una ventana corta (escribir en un campo) cuentan como un solo paso.
 */
export function useHistorial<T>(inicial: T) {
    const [estado, setEstado] = useState<{
        pasado: T[];
        presente: T;
        futuro: T[];
    }>({ pasado: [], presente: inicial, futuro: [] });
    const ultimo = useRef<{ clave: string | null; momento: number }>({
        clave: null,
        momento: 0,
    });

    const cambiar = useCallback(
        (siguiente: T | ((actual: T) => T), agrupar?: string) => {
            setEstado((e) => {
                const valor =
                    typeof siguiente === 'function'
                        ? (siguiente as (actual: T) => T)(e.presente)
                        : siguiente;

                if (Object.is(valor, e.presente)) {
                    return e;
                }

                const ahora = Date.now();
                const fusionar =
                    agrupar !== undefined &&
                    ultimo.current.clave === agrupar &&
                    ahora - ultimo.current.momento < VENTANA_AGRUPAR_MS;
                ultimo.current = { clave: agrupar ?? null, momento: ahora };

                return {
                    pasado: fusionar
                        ? e.pasado
                        : [...e.pasado, e.presente].slice(-LIMITE),
                    presente: valor,
                    futuro: [],
                };
            });
        },
        [],
    );

    const deshacer = useCallback(() => {
        ultimo.current = { clave: null, momento: 0 };
        setEstado((e) =>
            e.pasado.length === 0
                ? e
                : {
                      pasado: e.pasado.slice(0, -1),
                      presente: e.pasado[e.pasado.length - 1],
                      futuro: [e.presente, ...e.futuro],
                  },
        );
    }, []);

    const rehacer = useCallback(() => {
        ultimo.current = { clave: null, momento: 0 };
        setEstado((e) =>
            e.futuro.length === 0
                ? e
                : {
                      pasado: [...e.pasado, e.presente],
                      presente: e.futuro[0],
                      futuro: e.futuro.slice(1),
                  },
        );
    }, []);

    /** Sustituye el estado sin historial (al restaurar una versión). */
    const reiniciar = useCallback((valor: T) => {
        ultimo.current = { clave: null, momento: 0 };
        setEstado({ pasado: [], presente: valor, futuro: [] });
    }, []);

    return {
        valor: estado.presente,
        cambiar,
        deshacer,
        rehacer,
        reiniciar,
        puedeDeshacer: estado.pasado.length > 0,
        puedeRehacer: estado.futuro.length > 0,
    };
}
