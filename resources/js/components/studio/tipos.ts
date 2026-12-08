import type { BloquePagina } from '@/components/comercial/bloques/tipos';

export type PaginaEditor = {
    id: number;
    titulo: string;
    slug: string;
    url: string;
    es_inicio: boolean;
    descripcion_seo: string | null;
    imagen_social: string | null;
    en_menu: boolean;
    estado: 'borrador' | 'publicada';
    publicada_en: string | null;
    actualizada_en: string | null;
    cambios_sin_publicar: boolean;
    bloques: BloquePagina[];
};

export type PaginaResumen = {
    id: number;
    titulo: string;
    es_inicio: boolean;
    url: string;
};

export type Medio = {
    id: number;
    url: string;
    nombre: string;
    mime: string;
    ancho: number | null;
    alto: number | null;
    tamano: number;
    alt: string | null;
    creado: string | null;
};

export type VersionResumen = {
    id: number;
    nota: string | null;
    bloques: number;
    autor: string | null;
    creada_en: string | null;
};

export type EstadoGuardado = 'guardado' | 'pendiente' | 'guardando' | 'error';

export type Dispositivo = 'escritorio' | 'tableta' | 'movil';

export const anchoDispositivo: Record<Dispositivo, number> = {
    escritorio: 1280,
    tableta: 820,
    movil: 390,
};
