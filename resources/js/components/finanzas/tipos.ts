/** Tipos compartidos del módulo de finanzas (reflejan lo que envía el backend). */

export type EstadoCargo =
    | 'pendiente'
    | 'parcial'
    | 'pagado'
    | 'vencido'
    | 'cancelado';

export type AlumnoBreve = {
    id: number;
    nombre: string;
    matricula: string | null;
    grupo?: string | null;
};

export type CargoFila = {
    id: number;
    descripcion: string;
    concepto: string | null;
    periodo: string | null;
    monto: string;
    descuento: string;
    recargo: string;
    total: string;
    pagado: string;
    saldo: string;
    vence_en: string;
    estado: EstadoCargo;
    estado_etiqueta: string;
    motivo_cancelacion: string | null;
    alumno?: AlumnoBreve;
};

export type PagoFila = {
    id: number;
    folio: string;
    monto: string;
    metodo: string;
    metodo_etiqueta: string;
    referencia: string | null;
    pagado_en: string;
    cancelado: boolean;
    alumno: AlumnoBreve;
    registrado_por: string | null;
};

export type PagoDetalle = Omit<PagoFila, 'alumno'> & {
    alumno: AlumnoBreve;
    motivo_cancelacion: string | null;
    cancelado_en: string | null;
    cancelado_por: string | null;
    aplicaciones: { cargo: string | null; monto: string }[];
};

export type PuntoSerie = {
    mes: string;
    recaudado: number;
    ventas: number;
    emitido: number;
};

export type Tramo = {
    clave: 'd30' | 'd60' | 'd90' | 'd90mas';
    etiqueta: string;
    total: string;
    cargos: number;
};

export type Cartera = {
    total: string;
    cargos?: number;
    alumnos: number;
    tramos: Tramo[];
};

export type Recaudacion = { total: string; pagos: number };

export type Ventas = { total: string; ventas: number };

export type Corriente = {
    activos: number;
    conAdeudo: number;
    alCorriente: number;
};

export type Proximos = {
    total: string;
    cargos: number;
    dias: { fecha: string; total: string; cargos: number }[];
};

/** Ficha de pago (la genera el módulo de punto de venta). */
export const urlFichaPago = (cargoId: number) => `/caja/fichas/${cargoId}`;
export const urlFichasMasivas = '/caja/fichas';
