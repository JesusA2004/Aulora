import type {
    BloquePagina,
    PaginaSitio,
} from '@/components/comercial/bloques/tipos';
import { bloques } from '@/components/comercial/bloques/registro';

function bloque(tipo: string, id = tipo): BloquePagina {
    const definicion = bloques[tipo];

    return {
        id,
        tipo,
        contenido: structuredClone(definicion.porDefecto) as Record<
            string,
            unknown
        >,
        animacion: definicion.animacionPorDefecto,
        visible: true,
    };
}

/** La página comercial de Aulora tal como se publica si el Studio no ha guardado otra. */
export const paginaPorDefecto: PaginaSitio = {
    titulo: 'Sistema de gestión escolar para colegios en México',
    slug: 'inicio',
    descripcion_seo:
        'Aulora es el sistema de gestión escolar para colegios particulares en México: alumnos, expedientes digitales con firma de tutores, colegiaturas, caja y reportes en PDF y Excel, para uno o varios planteles.',
    imagen_social: '/iconos/og-aulora.png',
    bloques: [
        bloque('navegacion'),
        bloque('hero'),
        bloque('demostraciones'),
        bloque('expedientes'),
        bloque('beneficios'),
        bloque('multi-institucion'),
        bloque('modulos'),
        bloque('planes'),
        bloque('solicitud-demo'),
        bloque('preguntas'),
        bloque('contacto'),
        bloque('pie'),
    ],
};

/** Crea un bloque nuevo con su contenido por defecto (útil para el Studio). */
export function nuevoBloque(tipo: string): BloquePagina {
    return bloque(tipo, `${tipo}-${Math.random().toString(36).slice(2, 9)}`);
}
