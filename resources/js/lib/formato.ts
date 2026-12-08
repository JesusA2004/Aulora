/**
 * Formatos de México para todo el sistema. Nunca formatear cifras o fechas a mano.
 */
const LOCALE = 'es-MX';

const moneda = new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
});
const monedaCorta = new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency: 'MXN',
    notation: 'compact',
    maximumFractionDigits: 1,
});
const numero = new Intl.NumberFormat(LOCALE);
const porcentaje = new Intl.NumberFormat(LOCALE, {
    style: 'percent',
    maximumFractionDigits: 1,
});

export function formatoMoneda(
    valor: number | string | null | undefined,
): string {
    if (valor === null || valor === undefined || valor === '') {
        return '—';
    }

    return moneda.format(Number(valor));
}

export function formatoMonedaCorta(valor: number | string): string {
    return monedaCorta.format(Number(valor));
}

export function formatoNumero(
    valor: number | string | null | undefined,
): string {
    if (valor === null || valor === undefined || valor === '') {
        return '—';
    }

    return numero.format(Number(valor));
}

/** Recibe una fracción (0.25 = 25 %). */
export function formatoPorcentaje(fraccion: number): string {
    return porcentaje.format(fraccion);
}

/** Acepta 'AAAA-MM-DD' (sin desfase de zona horaria) o ISO completo. */
function aFecha(valor: string | Date): Date {
    if (valor instanceof Date) {
        return valor;
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
        const [a, m, d] = valor.split('-').map(Number);

        return new Date(a, m - 1, d);
    }

    return new Date(valor);
}

export function formatoFecha(
    valor: string | Date | null | undefined,
    estilo: 'corta' | 'media' | 'larga' = 'media',
): string {
    if (!valor) {
        return '—';
    }

    const opciones: Intl.DateTimeFormatOptions =
        estilo === 'corta'
            ? { day: '2-digit', month: '2-digit', year: 'numeric' }
            : estilo === 'media'
              ? { day: 'numeric', month: 'short', year: 'numeric' }
              : {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                };

    return new Intl.DateTimeFormat(LOCALE, opciones).format(aFecha(valor));
}

export function formatoFechaHora(
    valor: string | Date | null | undefined,
): string {
    if (!valor) {
        return '—';
    }

    return new Intl.DateTimeFormat(LOCALE, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    }).format(aFecha(valor));
}

/** «hace 3 días», «en 2 horas». */
export function formatoRelativo(valor: string | Date): string {
    const fecha = aFecha(valor);
    const segundos = Math.round((fecha.getTime() - Date.now()) / 1000);
    const rtf = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' });
    const tramos: [Intl.RelativeTimeFormatUnit, number][] = [
        ['year', 31536000],
        ['month', 2592000],
        ['week', 604800],
        ['day', 86400],
        ['hour', 3600],
        ['minute', 60],
    ];

    for (const [unidad, s] of tramos) {
        if (Math.abs(segundos) >= s) {
            return rtf.format(Math.round(segundos / s), unidad);
        }
    }

    return 'justo ahora';
}

export function iniciales(nombre: string): string {
    return nombre
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase())
        .join('');
}
