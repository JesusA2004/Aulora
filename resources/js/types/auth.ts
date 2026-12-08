export type User = {
    id: number;
    name: string;
    apellidos: string | null;
    email: string;
    email_verified_at: string | null;
    two_factor_enabled: boolean;
    es_plataforma: boolean;
    roles: string[];
    avatar?: string;
    [key: string]: unknown;
};

export type Auth = {
    user: User;
    permisos: string[];
};

export type InstitucionCompartida = {
    id: number;
    nombre: string;
    nombre_corto: string;
    logo_url: string | null;
    color_primario: string;
    color_acento: string;
    estado: 'prueba' | 'activa' | 'suspendida' | 'cancelada';
    prueba_hasta: string | null;
    modulos: string[];
    ciclo_actual: { id: number; nombre: string } | null;
};

export type ModuloCatalogo = {
    clave: string;
    etiqueta: string;
    descripcion: string;
    disponible: boolean;
};

/** Aviso de suscripción por vencer o vencida (solo para quien administra la institución). */
export type AvisoSuscripcion = {
    estado: 'por_vencer' | 'vencida';
    vigente_hasta: string;
    dias: number;
};
