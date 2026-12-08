/**
 * Peticiones JSON del punto de venta (sin recargar la vista Inertia) y
 * aritmética de importes en centavos (nunca sumar flotantes de pesos).
 */

function tokenXsrf(): string {
    const coincidencia = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);

    return coincidencia ? decodeURIComponent(coincidencia[1]) : '';
}

export class ErrorCaja extends Error {
    constructor(
        message: string,
        public estado: number,
        public errores: Record<string, string[]> = {},
    ) {
        super(message);
    }
}

export async function peticion<T>(
    url: string,
    opciones: {
        metodo?: 'GET' | 'POST';
        cuerpo?: unknown;
        senal?: AbortSignal;
    } = {},
): Promise<T> {
    let respuesta: Response;

    try {
        respuesta = await fetch(url, {
            method: opciones.metodo ?? 'GET',
            credentials: 'same-origin',
            signal: opciones.senal,
            headers: {
                Accept: 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                'X-XSRF-TOKEN': tokenXsrf(),
                ...(opciones.cuerpo === undefined
                    ? {}
                    : { 'Content-Type': 'application/json' }),
            },
            body:
                opciones.cuerpo === undefined
                    ? undefined
                    : JSON.stringify(opciones.cuerpo),
        });
    } catch (e) {
        if ((e as Error).name === 'AbortError') {
            throw e;
        }

        throw new ErrorCaja(
            'Sin conexión con el servidor. Revisa la red e intenta de nuevo.',
            0,
        );
    }

    const datos = await respuesta.json().catch(() => ({}));

    if (!respuesta.ok) {
        const errores = (datos?.errors ?? {}) as Record<string, string[]>;
        const primero = Object.values(errores)[0]?.[0];

        throw new ErrorCaja(
            primero ??
                datos?.message ??
                (respuesta.status === 419
                    ? 'Tu sesión expiró. Recarga la página.'
                    : respuesta.status === 403
                      ? 'No tienes permiso para esta acción.'
                      : 'No se pudo completar la acción.'),
            respuesta.status,
            errores,
        );
    }

    return datos as T;
}

/** Envía un POST y abre el PDF devuelto en otra pestaña. */
export async function abrirPdfPost(
    url: string,
    cuerpo: unknown,
): Promise<void> {
    const ventana = window.open('', '_blank');
    const respuesta = await fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': tokenXsrf(),
            'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify(cuerpo),
    });

    if (
        !respuesta.ok ||
        !respuesta.headers.get('Content-Type')?.includes('pdf')
    ) {
        ventana?.close();
        const datos = await respuesta.json().catch(() => ({}));
        throw new ErrorCaja(
            datos?.message ?? 'No se pudo generar el PDF.',
            respuesta.status,
        );
    }

    const blob = await respuesta.blob();
    const enlace = URL.createObjectURL(blob);

    if (ventana) {
        ventana.location.href = enlace;
    } else {
        window.location.href = enlace;
    }
}

export const urlsCaja = {
    caja: '/caja',
    escanear: (codigo: string) =>
        `/caja/escanear?codigo=${encodeURIComponent(codigo)}`,
    buscarProductos: (q: string) =>
        `/caja/productos/buscar?q=${encodeURIComponent(q)}`,
    buscarAlumnos: (q: string) =>
        `/caja/alumnos/buscar?q=${encodeURIComponent(q)}`,
    pendientes: (alumno: number) => `/caja/alumnos/${alumno}/pendientes`,
    cobrar: '/caja/cobrar',
    comprobante: (clave: string) => `/caja/comprobantes/${clave}`,
    comprobantePdf: (clave: string, formato: 'ticket' | 'carta' = 'ticket') =>
        `/caja/comprobantes/${clave}/pdf?formato=${formato}`,
    turnos: '/caja/turnos',
    turno: (id: number) => `/caja/turnos/${id}`,
    cerrarTurno: (id: number) => `/caja/turnos/${id}/cerrar`,
    corte: (id: number) => `/caja/turnos/${id}/corte`,
    ventas: '/caja/ventas',
    venta: (id: number) => `/caja/ventas/${id}`,
    cancelarVenta: (id: number) => `/caja/ventas/${id}/cancelar`,
    ficha: (cargo: number) => `/caja/fichas/${cargo}`,
    fichas: '/caja/fichas',
    fichasResumen: (consulta: string) => `/caja/fichas/resumen?${consulta}`,
    fichasImprimir: (consulta: string) => `/caja/fichas/imprimir?${consulta}`,
    fichasColegiaturas: '/caja/fichas/colegiaturas',
    ingresos: '/caja/ingresos',
};

/** '1,234.50' | 12.5 → 1250 centavos. */
export function aCentavos(valor: string | number | null | undefined): number {
    if (valor === null || valor === undefined || valor === '') {
        return 0;
    }

    return Math.round(Number(valor) * 100);
}

/** 1250 → '12.50' (para enviar al servidor). */
export function dePesos(centavos: number): string {
    return (centavos / 100).toFixed(2);
}

export type ProductoCaja = {
    id: number;
    nombre: string;
    codigo: string;
    sku: string | null;
    precio: string;
    existencia: number;
    controla_inventario: boolean;
    categoria: string | null;
};

export type CargoCaja = {
    id: number;
    descripcion: string;
    concepto: string;
    periodo: string | null;
    periodo_etiqueta: string | null;
    monto: string;
    descuento: string;
    recargo: string;
    pagado: string;
    total: string;
    saldo: string;
    vence_en: string;
    vencido: boolean;
    estado: string;
    estado_etiqueta: string;
    cobrable: boolean;
    alumno: { id: number; nombre: string; matricula: string };
    ciclo: string | null;
    nivel: string | null;
    grado: string | null;
    grupo: string | null;
};

export type ResultadoEscaneo =
    | { tipo: 'producto'; producto: ProductoCaja }
    | { tipo: 'colegiatura'; cargo: CargoCaja };

export type ResumenTurno = {
    fondo_inicial: string;
    por_metodo: {
        metodo: string;
        etiqueta: string;
        ventas: string;
        colegiaturas: string;
        total: string;
    }[];
    esperado_al_cierre?: { metodo: string; etiqueta: string; total: string }[];
    efectivo_esperado: string;
    total_ventas: string;
    total_colegiaturas: string;
    total: string;
    ventas: number;
    ventas_canceladas: number;
    cobros: number;
};

export type ComprobanteCaja = {
    clave: string;
    fecha: string | null;
    cajero: string | null;
    turno_id: number | null;
    repetido?: boolean;
    venta: {
        id: number;
        folio: string;
        estado: string;
        cancelada: boolean;
        motivo_cancelacion: string | null;
        cliente: string | null;
        subtotal: string;
        descuento: string;
        total: string;
        detalles: {
            descripcion: string;
            cantidad: number;
            precio_unitario: string;
            descuento: string;
            importe: string;
        }[];
    } | null;
    colegiaturas: (CargoCaja & {
        importe: string;
        folios: string[];
        cancelado: boolean;
    })[];
    metodos: { metodo: string; etiqueta: string; monto: string }[];
    referencias: string[];
    recibido: string | null;
    cambio: string;
    total_venta: string;
    total_colegiaturas: string;
    total: string;
};

export type DetalleTurno = {
    id: number;
    cajero: string;
    estado: 'abierto' | 'cerrado';
    abierto_en: string;
    cerrado_en: string | null;
    cerrado_por: string | null;
    efectivo_contado: string | null;
    diferencia: string | null;
    notas: string | null;
    resumen: ResumenTurno;
    ventas: {
        id: number;
        folio: string;
        clave: string;
        hora: string;
        total: string;
        estado: string;
        metodos: string;
    }[];
    cobros: {
        folio: string;
        clave: string;
        hora: string;
        alumno: string | null;
        descripcion: string | null;
        monto: string;
        metodo: string;
        cancelado: boolean;
    }[];
};
