import type {
    BloquePagina,
    CampoEsquema,
    DefinicionBloque,
    PresetAnimacion,
} from '@/components/comercial/bloques/tipos';

export function nuevoId(): string {
    return (
        'b' +
        Math.random().toString(36).slice(2, 10) +
        Date.now().toString(36).slice(-3)
    );
}

export function clonar<T>(valor: T): T {
    return typeof structuredClone === 'function'
        ? structuredClone(valor)
        : JSON.parse(JSON.stringify(valor));
}

/** Valor vacío de un campo del esquema (para elementos nuevos de una lista). */
export function valorInicial(campo: CampoEsquema): unknown {
    switch (campo.tipo) {
        case 'texto':
        case 'textoLargo':
            return '';
        case 'imagen':
            return null;
        case 'enlace':
            return { texto: '', href: '' };
        case 'color':
            return campo.opciones?.[0] ?? '';
        case 'seleccion':
            return campo.opciones[0]?.valor ?? '';
        case 'interruptor':
            return false;
        case 'lista':
            return [];
    }
}

export function elementoInicial(
    campos: CampoEsquema[],
): Record<string, unknown> {
    return Object.fromEntries(campos.map((c) => [c.clave, valorInicial(c)]));
}

export function crearBloque(
    tipo: string,
    definicion: DefinicionBloque,
): BloquePagina {
    return {
        id: nuevoId(),
        tipo,
        contenido: clonar(definicion.porDefecto ?? {}) as Record<
            string,
            unknown
        >,
        animacion: definicion.animacionPorDefecto ?? 'revelar',
        visible: true,
    };
}

/** Misma regla que el servidor (ValidadorBloques::enlaceSeguro). */
export function enlaceValido(valor: string): boolean {
    const v = valor.trim();

    if (v === '') {
        return true;
    }

    if (/[\s<>"'\\]/.test(v)) {
        return false;
    }

    return (
        /^(\/(?!\/)|#)/.test(v) ||
        /^https?:\/\/[^/\s]+/i.test(v) ||
        /^mailto:[^@\s]+@[^@\s]+$/i.test(v) ||
        /^tel:\+?[0-9 ()-]{6,20}$/i.test(v) ||
        /^wa\.me\/[0-9]{8,15}(\?\S*)?$/i.test(v)
    );
}

/** Texto corto que identifica un bloque en la lista (su título si lo tiene). */
export function resumenBloque(bloque: BloquePagina): string | null {
    const c = bloque.contenido ?? {};

    for (const clave of ['titulo', 'encabezado', 'texto', 'nombre', 'marca']) {
        const v = c[clave];

        if (typeof v === 'string' && v.trim() !== '') {
            return v.trim();
        }
    }

    return null;
}

export const animacionesPorDefecto: PresetAnimacion[] = [
    'ninguna',
    'revelar',
    'escalonado',
];

export function formatoBytes(bytes: number): string {
    if (bytes < 1024) {
        return `${bytes} B`;
    }

    if (bytes < 1024 * 1024) {
        return `${Math.round(bytes / 1024)} KB`;
    }

    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
