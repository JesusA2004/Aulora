import type { TonoEstado } from '@/components/sistema/estado';

export type TipoDueno = 'alumno' | 'empleado';

export type DocumentoExpediente = {
    id: number;
    nombre: string;
    tipo_documento_id: number | null;
    tipo: string | null;
    mime: string;
    es_imagen: boolean;
    es_pdf: boolean;
    tamano: number;
    hash: string;
    origen: 'archivo' | 'camara' | 'firma';
    estado: 'pendiente' | 'validado' | 'rechazado';
    vencido: boolean;
    observaciones: string | null;
    vence_en: string | null;
    subido_por: string | null;
    subido_en: string | null;
    revisado_en: string | null;
    url_ver: string;
    url_descargar: string;
};

export type EstadoRequisito =
    | 'falta'
    | 'pendiente'
    | 'validado'
    | 'rechazado'
    | 'vencido';

export type Requisito = {
    id: number;
    nombre: string;
    descripcion: string | null;
    obligatorio: boolean;
    requiere_vigencia: boolean;
    estado: EstadoRequisito;
    documento_id: number | null;
    vence_en: string | null;
    total: number;
};

export type Expediente = {
    requisitos: Requisito[];
    documentos: DocumentoExpediente[];
    resumen: {
        obligatorios: number;
        cumplidos: number;
        pendientes: number;
        vencidos: number;
        completo: boolean;
    };
    permisos: { subir: boolean; validar: boolean; eliminar: boolean };
    limites: { mb: number; fotos: number };
};

export const ETIQUETA_ESTADO: Record<EstadoRequisito, string> = {
    falta: 'Falta',
    pendiente: 'Por validar',
    validado: 'Validado',
    rechazado: 'Rechazado',
    vencido: 'Vencido',
};

export const TONO_ESTADO: Record<EstadoRequisito, TonoEstado> = {
    falta: 'neutro',
    pendiente: 'info',
    validado: 'exito',
    rechazado: 'peligro',
    vencido: 'aviso',
};

export function estadoDocumento(
    d: Pick<DocumentoExpediente, 'estado' | 'vencido'>,
): EstadoRequisito {
    return d.vencido && d.estado !== 'rechazado' ? 'vencido' : d.estado;
}

export type ResumenConsentimiento = {
    id: number;
    estado: 'pendiente' | 'firmado' | 'revocado' | 'expirado';
    canal: 'presencial' | 'remoto';
    aviso_version: string | null;
    firmante: string | null;
    parentesco: string | null;
    acepta_uso_imagen: boolean;
    firmado_en: string | null;
    expira_en: string | null;
    revocado_en: string | null;
    motivo_revocacion: string | null;
    creado_en: string | null;
    url_pdf: string | null;
    url_revocar: string | null;
};

export type TutorBreve = {
    id: number;
    nombre: string;
    parentesco: string | null;
    telefono: string | null;
};

export type EnlaceFirma = {
    url: string;
    expira_en: string | null;
    tutor: string | null;
    texto: string;
    whatsapp: string;
    consentimiento: ResumenConsentimiento;
};

export const ETIQUETA_CONSENTIMIENTO: Record<
    string,
    { texto: string; tono: TonoEstado }
> = {
    firmado: { texto: 'Firmado', tono: 'exito' },
    pendiente: { texto: 'Enlace enviado', tono: 'info' },
    revocado: { texto: 'Revocado', tono: 'peligro' },
    expirado: { texto: 'Enlace sin usar', tono: 'neutro' },
    sin: { texto: 'Sin consentimiento', tono: 'aviso' },
};
