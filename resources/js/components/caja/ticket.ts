import { aCentavos } from './api';
import type { CargoCaja, ProductoCaja } from './api';

/** Estado del ticket en curso (se guarda en el navegador por turno). */
export type LineaProducto = {
    producto: ProductoCaja;
    cantidad: number;
    descuento: number;
};

export type Ticket = {
    clave: string;
    productos: LineaProducto[];
    cargos: CargoCaja[];
    /** Descuento global a los productos, en centavos. */
    descuento: number;
};

/** UUID v4 (también fuera de contextos seguros, donde no existe randomUUID). */
export function uuid(): string {
    if (typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }

    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function ticketNuevo(): Ticket {
    return { clave: uuid(), productos: [], cargos: [], descuento: 0 };
}

export function totales(t: Ticket) {
    const subtotal = t.productos.reduce(
        (s, l) => s + aCentavos(l.producto.precio) * l.cantidad - l.descuento,
        0,
    );
    const venta = Math.max(0, subtotal - t.descuento);
    const colegiaturas = t.cargos.reduce((s, c) => s + aCentavos(c.saldo), 0);
    const articulos = t.productos.reduce((s, l) => s + l.cantidad, 0);

    return {
        subtotal,
        venta,
        colegiaturas,
        total: venta + colegiaturas,
        articulos,
        renglones: t.productos.length + t.cargos.length,
    };
}

const PREFIJO = 'aulora:caja:ticket:';

export function leerTicket(turno: number): Ticket {
    try {
        const crudo = localStorage.getItem(PREFIJO + turno);

        if (crudo) {
            const t = JSON.parse(crudo) as Ticket;

            if (
                t.clave &&
                Array.isArray(t.productos) &&
                Array.isArray(t.cargos)
            ) {
                return t;
            }
        }
    } catch {
        // Ticket guardado ilegible: se empieza uno nuevo.
    }

    return ticketNuevo();
}

export function guardarTicket(turno: number, t: Ticket): void {
    try {
        if (t.productos.length === 0 && t.cargos.length === 0) {
            localStorage.removeItem(PREFIJO + turno);
        } else {
            localStorage.setItem(PREFIJO + turno, JSON.stringify(t));
        }
    } catch {
        // Almacenamiento lleno o privado: el ticket vive solo en memoria.
    }
}
