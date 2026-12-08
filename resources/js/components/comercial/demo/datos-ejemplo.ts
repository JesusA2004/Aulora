/**
 * Datos ficticios de la demostración interactiva de la página comercial.
 * Se muestran siempre con la leyenda «Datos de ejemplo»: no son clientes ni cifras reales.
 */

export type DocumentoEjemplo = {
    nombre: string;
    estado: 'entregado' | 'pendiente' | 'firmado';
    detalle?: string;
};

export type CargoEjemplo = {
    id: string;
    concepto: string;
    monto: number;
    vence: string;
    pagado?: boolean;
};

export type AlumnoEjemplo = {
    id: number;
    nombre: string;
    apellidos: string;
    matricula: string;
    grupo: string;
    tutor: string;
    parentesco: string;
    documentos: DocumentoEjemplo[];
    cargos: CargoEjemplo[];
};

export const alumnosEjemplo: AlumnoEjemplo[] = [
    {
        id: 1,
        nombre: 'Valeria',
        apellidos: 'Ortiz Medina',
        matricula: 'VA-2026-014',
        grupo: '4.º A · Primaria',
        tutor: 'Laura Medina',
        parentesco: 'Madre',
        documentos: [
            { nombre: 'Acta de nacimiento', estado: 'entregado' },
            { nombre: 'CURP', estado: 'entregado' },
            {
                nombre: 'Fotografía',
                estado: 'entregado',
                detalle: 'Tomada desde el celular',
            },
            {
                nombre: 'Consentimiento de uso de imagen',
                estado: 'firmado',
                detalle: 'Firmado por Laura Medina',
            },
        ],
        cargos: [
            {
                id: 'v1',
                concepto: 'Colegiatura noviembre',
                monto: 3850,
                vence: '10 nov',
            },
            {
                id: 'v2',
                concepto: 'Colegiatura diciembre',
                monto: 3850,
                vence: '10 dic',
            },
            {
                id: 'v3',
                concepto: 'Material didáctico',
                monto: 620,
                vence: '15 dic',
            },
        ],
    },
    {
        id: 2,
        nombre: 'Diego',
        apellidos: 'Ramírez Soto',
        matricula: 'VA-2025-102',
        grupo: '1.º B · Secundaria',
        tutor: 'Ernesto Ramírez',
        parentesco: 'Padre',
        documentos: [
            { nombre: 'Acta de nacimiento', estado: 'entregado' },
            { nombre: 'CURP', estado: 'entregado' },
            { nombre: 'Certificado de primaria', estado: 'pendiente' },
            {
                nombre: 'Consentimiento de uso de imagen',
                estado: 'firmado',
                detalle: 'Firmado por Ernesto Ramírez',
            },
        ],
        cargos: [
            {
                id: 'd1',
                concepto: 'Colegiatura diciembre',
                monto: 4200,
                vence: '10 dic',
            },
        ],
    },
    {
        id: 3,
        nombre: 'Ximena',
        apellidos: 'López Aguilar',
        matricula: 'VA-2024-077',
        grupo: '6.º A · Primaria',
        tutor: 'Patricia Aguilar',
        parentesco: 'Madre',
        documentos: [
            { nombre: 'Acta de nacimiento', estado: 'entregado' },
            { nombre: 'CURP', estado: 'entregado' },
            { nombre: 'Fotografía', estado: 'pendiente' },
            {
                nombre: 'Consentimiento de uso de imagen',
                estado: 'pendiente',
                detalle: 'Enlace de firma enviado',
            },
        ],
        cargos: [],
    },
    {
        id: 4,
        nombre: 'Mateo',
        apellidos: 'Hernández Ruiz',
        matricula: 'VA-2026-031',
        grupo: '2.º C · Preescolar',
        tutor: 'Andrea Ruiz',
        parentesco: 'Madre',
        documentos: [
            { nombre: 'Acta de nacimiento', estado: 'entregado' },
            { nombre: 'CURP', estado: 'entregado' },
            {
                nombre: 'Cartilla de vacunación',
                estado: 'entregado',
                detalle: 'Escaneada desde el celular',
            },
            {
                nombre: 'Consentimiento de uso de imagen',
                estado: 'firmado',
                detalle: 'Firmado por Andrea Ruiz',
            },
        ],
        cargos: [
            {
                id: 'm1',
                concepto: 'Colegiatura diciembre',
                monto: 3100,
                vence: '10 dic',
            },
            {
                id: 'm2',
                concepto: 'Festival de invierno',
                monto: 350,
                vence: '12 dic',
            },
        ],
    },
    {
        id: 5,
        nombre: 'Sofía',
        apellidos: 'Castillo Vega',
        matricula: 'VA-2023-009',
        grupo: '3.º A · Secundaria',
        tutor: 'Jorge Castillo',
        parentesco: 'Padre',
        documentos: [
            { nombre: 'Acta de nacimiento', estado: 'entregado' },
            { nombre: 'CURP', estado: 'entregado' },
            { nombre: 'Certificado de primaria', estado: 'entregado' },
            {
                nombre: 'Consentimiento de uso de imagen',
                estado: 'firmado',
                detalle: 'Firmado por Jorge Castillo',
            },
        ],
        cargos: [],
    },
];

export function nombreCompleto(a: AlumnoEjemplo): string {
    return `${a.nombre} ${a.apellidos}`;
}

export function inicialesDe(a: AlumnoEjemplo): string {
    return `${a.nombre[0]}${a.apellidos[0]}`;
}

export const moneda = new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 0,
});

export type EventoEjemplo = {
    dia: number;
    titulo: string;
    tipo: 'pago' | 'evaluacion' | 'evento' | 'suspension';
};

/** Eventos relativos al mes en curso para que el calendario nunca se vea viejo. */
export function eventosDelMes(diasDelMes: number): EventoEjemplo[] {
    const d = (n: number) => Math.min(n, diasDelMes);

    return [
        {
            dia: d(5),
            titulo: 'Junta de Consejo Técnico (sin clases)',
            tipo: 'suspension',
        },
        { dia: d(10), titulo: 'Vence colegiatura', tipo: 'pago' },
        {
            dia: d(14),
            titulo: 'Evaluación del segundo periodo',
            tipo: 'evaluacion',
        },
        {
            dia: d(15),
            titulo: 'Evaluación del segundo periodo',
            tipo: 'evaluacion',
        },
        { dia: d(19), titulo: 'Festival escolar', tipo: 'evento' },
        { dia: d(26), titulo: 'Entrega de boletas', tipo: 'evento' },
    ];
}
