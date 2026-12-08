import { usePage } from '@inertiajs/react';

/**
 * Permisos del usuario en su institución. Solo deciden qué se MUESTRA: el
 * backend vuelve a verificar cada acción.
 */
export function usePermisos() {
    const { auth, institucion } = usePage().props;
    const permisos = new Set(auth.permisos);
    const modulos = new Set(institucion?.modulos ?? []);

    return {
        puede: (permiso: string) => permisos.has(permiso),
        puedeAlguno: (...lista: string[]) => lista.some((p) => permisos.has(p)),
        tieneModulo: (modulo: string) => modulos.has(modulo),
    };
}
