import { router } from '@inertiajs/react';

/**
 * Cambia parámetros de la URL actual (filtros) conservando los demás y
 * regresando a la primera página. `null` o '' quita el parámetro.
 */
export function aplicarFiltros(
    cambios: Record<string, string | number | null | undefined>,
    soloProps?: string[],
): void {
    const url = new URL(window.location.href);
    const consulta = Object.fromEntries(url.searchParams.entries());
    delete consulta.page;

    for (const [clave, valor] of Object.entries(cambios)) {
        if (valor === null || valor === undefined || valor === '') {
            delete consulta[clave];
        } else {
            consulta[clave] = String(valor);
        }
    }

    router.get(url.pathname, consulta, {
        preserveState: true,
        preserveScroll: true,
        replace: true,
        only: soloProps,
    });
}

/** GET JSON de la propia aplicación (sesión incluida). */
export async function obtenerJson<T>(
    url: string,
    senal?: AbortSignal,
): Promise<T> {
    const respuesta = await fetch(url, {
        headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'same-origin',
        signal: senal,
    });

    if (!respuesta.ok) {
        throw new Error(`Error ${respuesta.status}`);
    }

    return (await respuesta.json()) as T;
}

export const urlsEscolar = {
    alumnos: '/alumnos',
    alumno: (id: number) => `/alumnos/${id}`,
    resumen: (id: number) => `/alumnos/${id}/resumen`,
    nuevoAlumno: '/alumnos/nuevo',
    exportar: (ids: number[]) =>
        `/alumnos/exportar?${ids.map((id) => `ids[]=${id}`).join('&')}`,
    exportarFiltrado: () => `/alumnos/exportar${window.location.search}`,
    buscarAlumnos: (q: string) => `/alumnos/buscar?q=${encodeURIComponent(q)}`,
    cambiarGrupo: '/alumnos/cambiar-grupo',
    baja: (id: number) => `/alumnos/${id}/baja`,
    reactivar: (id: number) => `/alumnos/${id}/reactivar`,
    tutoresDeAlumno: (id: number) => `/alumnos/${id}/tutores`,
    vinculo: (alumno: number, tutor: number) =>
        `/alumnos/${alumno}/tutores/${tutor}`,
    tutores: '/tutores',
    tutor: (id: number) => `/tutores/${id}`,
    buscarTutores: (q: string) => `/tutores/buscar?q=${encodeURIComponent(q)}`,
    inscripciones: '/inscripciones',
    reinscripcion: '/inscripciones/reinscripcion',
    alumnosDeGrupo: (grupo: number) => `/inscripciones/grupos/${grupo}/alumnos`,
    bajaInscripcion: (id: number) => `/inscripciones/${id}/baja`,
    estadoCuenta: (id: number) => `/finanzas/estado-cuenta/${id}`,
    planteles: '/estructura/planteles',
    plantel: (id: number) => `/estructura/planteles/${id}`,
    ciclos: '/estructura/ciclos',
    ciclo: (id: number) => `/estructura/ciclos/${id}`,
    cicloActual: (id: number) => `/estructura/ciclos/${id}/actual`,
    grupos: '/estructura/grupos',
    grupo: (id: number) => `/estructura/grupos/${id}`,
    grados: '/estructura/grados',
    grado: (id: number) => `/estructura/grados/${id}`,
};
