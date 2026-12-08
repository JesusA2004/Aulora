import type { ComponentType } from 'react';

/**
 * CONTRATO entre la página comercial (bloques) y el módulo Studio (editor).
 * La landing define los bloques; Studio genera formularios a partir de
 * `esquema` y guarda `BloquePagina[]` por página.
 */

export type PresetAnimacion =
    | 'ninguna'
    | 'revelar'
    | 'escalonado'
    | 'parallax'
    | 'marquesina'
    | 'contador'
    | 'flotar'
    | 'zoom-suave';

export type CampoEsquema =
    | {
          tipo: 'texto';
          clave: string;
          etiqueta: string;
          ayuda?: string;
          maximo?: number;
      }
    | {
          tipo: 'textoLargo';
          clave: string;
          etiqueta: string;
          ayuda?: string;
          maximo?: number;
      }
    | { tipo: 'imagen'; clave: string; etiqueta: string; ayuda?: string }
    | { tipo: 'enlace'; clave: string; etiqueta: string; ayuda?: string }
    | { tipo: 'color'; clave: string; etiqueta: string; opciones?: string[] }
    | {
          tipo: 'seleccion';
          clave: string;
          etiqueta: string;
          opciones: { valor: string; etiqueta: string }[];
      }
    | { tipo: 'interruptor'; clave: string; etiqueta: string }
    | {
          tipo: 'lista';
          clave: string;
          etiqueta: string;
          elemento: CampoEsquema[];
          maximo?: number;
      };

/** Imagen editable: url pública (medios del Studio) + texto alternativo. */
export type ImagenBloque = { url: string; alt: string } | null;

/** Enlace editable. */
export type EnlaceBloque = { texto: string; href: string };

export type PropsBloque<C = Record<string, unknown>> = {
    contenido: C;
    animacion: PresetAnimacion;
    /** true dentro del editor del Studio: sin enlaces activos ni scroll-jacking. */
    enEditor?: boolean;
};

export type DefinicionBloque<C = any> = {
    etiqueta: string;
    descripcion?: string;
    categoria:
        | 'Estructura'
        | 'Presentación'
        | 'Producto'
        | 'Conversión'
        | 'Contenido';
    componente: ComponentType<PropsBloque<C>>;
    esquema: CampoEsquema[];
    porDefecto: C;
    animacionPorDefecto: PresetAnimacion;
    /** Animaciones que tienen sentido para este bloque. */
    animaciones: PresetAnimacion[];
};

export type BloquePagina = {
    id: string;
    tipo: string;
    contenido: Record<string, unknown>;
    animacion: PresetAnimacion;
    visible: boolean;
};

export type PaginaSitio = {
    titulo: string;
    slug: string;
    descripcion_seo: string | null;
    imagen_social: string | null;
    bloques: BloquePagina[];
};
