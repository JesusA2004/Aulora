import type {
    DefinicionBloque,
    PresetAnimacion,
} from '@/components/comercial/bloques/tipos';
import {
    BloqueContacto,
    BloquePlanes,
    BloquePreguntas,
    BloqueSolicitudDemo,
    contactoEsquema,
    contactoPorDefecto,
    planesEsquema,
    planesPorDefecto,
    preguntasEsquema,
    preguntasPorDefecto,
    solicitudDemoEsquema,
    solicitudDemoPorDefecto,
} from '@/components/comercial/bloques/conversion';
import {
    BloqueNavegacion,
    BloquePie,
    navegacionEsquema,
    navegacionPorDefecto,
    pieEsquema,
    piePorDefecto,
} from '@/components/comercial/bloques/estructura';
import {
    BloqueCifras,
    BloqueGaleria,
    BloqueHero,
    BloqueLlamada,
    BloqueTextoImagen,
    BloqueVideo,
    cifrasEsquema,
    cifrasPorDefecto,
    galeriaEsquema,
    galeriaPorDefecto,
    heroEsquema,
    heroPorDefecto,
    llamadaEsquema,
    llamadaPorDefecto,
    textoImagenEsquema,
    textoImagenPorDefecto,
    videoEsquema,
    videoPorDefecto,
} from '@/components/comercial/bloques/presentacion';
import {
    BloqueBeneficios,
    BloqueDemostraciones,
    BloqueExpedientes,
    BloqueModulos,
    BloqueMultiInstitucion,
    beneficiosEsquema,
    beneficiosPorDefecto,
    demostracionesEsquema,
    demostracionesPorDefecto,
    expedientesEsquema,
    expedientesPorDefecto,
    modulosEsquema,
    modulosPorDefecto,
    multiInstitucionEsquema,
    multiInstitucionPorDefecto,
} from '@/components/comercial/bloques/producto';

const deSeccion: PresetAnimacion[] = ['ninguna', 'revelar', 'escalonado'];

/**
 * Registro de bloques de la página comercial. El Studio genera sus
 * formularios a partir de `esquema` y guarda `BloquePagina[]`; el
 * renderizador combina `porDefecto` con el `contenido` guardado.
 *
 * Bloques que leen datos del backend (no editables en el contenido):
 * - `modulos` y `planes` usan las props de página `modulos` / `planes`
 *   (o `catalogoModulos` compartido). Quien renderice una página del Studio
 *   que los incluya debe enviar esas props.
 */
export const bloques: Record<string, DefinicionBloque> = {
    navegacion: {
        etiqueta: 'Navegación',
        descripcion: 'Barra superior con logo, enlaces y botones de acceso.',
        categoria: 'Estructura',
        componente: BloqueNavegacion,
        esquema: navegacionEsquema,
        porDefecto: navegacionPorDefecto,
        animacionPorDefecto: 'ninguna',
        animaciones: ['ninguna'],
    },
    hero: {
        etiqueta: 'Portada',
        descripcion:
            'Título principal con la demostración interactiva del sistema o una imagen.',
        categoria: 'Presentación',
        componente: BloqueHero,
        esquema: heroEsquema,
        porDefecto: heroPorDefecto,
        animacionPorDefecto: 'escalonado',
        animaciones: ['ninguna', 'escalonado', 'revelar', 'parallax'],
    },
    demostraciones: {
        etiqueta: 'Demostraciones por módulo',
        descripcion:
            'Escenas con texto y una mini demostración que cambia al hacer scroll.',
        categoria: 'Producto',
        componente: BloqueDemostraciones,
        esquema: demostracionesEsquema,
        porDefecto: demostracionesPorDefecto,
        animacionPorDefecto: 'revelar',
        animaciones: deSeccion,
    },
    modulos: {
        etiqueta: 'Catálogo de módulos',
        descripcion:
            'Módulos disponibles y en preparación, tomados del sistema.',
        categoria: 'Producto',
        componente: BloqueModulos,
        esquema: modulosEsquema,
        porDefecto: modulosPorDefecto,
        animacionPorDefecto: 'escalonado',
        animaciones: deSeccion,
    },
    beneficios: {
        etiqueta: 'Beneficios por área',
        descripcion:
            'Pestañas con beneficios para dirección, administración, docentes…',
        categoria: 'Producto',
        componente: BloqueBeneficios,
        esquema: beneficiosEsquema,
        porDefecto: beneficiosPorDefecto,
        animacionPorDefecto: 'revelar',
        animaciones: deSeccion,
    },
    'multi-institucion': {
        etiqueta: 'Varias instituciones y planteles',
        descripcion:
            'Muestra el sistema con el logo y los colores de distintos colegios.',
        categoria: 'Producto',
        componente: BloqueMultiInstitucion,
        esquema: multiInstitucionEsquema,
        porDefecto: multiInstitucionPorDefecto,
        animacionPorDefecto: 'parallax',
        animaciones: ['ninguna', 'revelar', 'parallax'],
    },
    expedientes: {
        etiqueta: 'Expedientes digitales',
        descripcion: 'Foto desde el celular y firma del tutor, con pasos.',
        categoria: 'Producto',
        componente: BloqueExpedientes,
        esquema: expedientesEsquema,
        porDefecto: expedientesPorDefecto,
        animacionPorDefecto: 'escalonado',
        animaciones: deSeccion,
    },
    'texto-imagen': {
        etiqueta: 'Texto con imagen',
        categoria: 'Contenido',
        componente: BloqueTextoImagen,
        esquema: textoImagenEsquema,
        porDefecto: textoImagenPorDefecto,
        animacionPorDefecto: 'revelar',
        animaciones: [
            'ninguna',
            'revelar',
            'escalonado',
            'parallax',
            'zoom-suave',
        ],
    },
    galeria: {
        etiqueta: 'Galería',
        categoria: 'Contenido',
        componente: BloqueGaleria,
        esquema: galeriaEsquema,
        porDefecto: galeriaPorDefecto,
        animacionPorDefecto: 'escalonado',
        animaciones: ['ninguna', 'revelar', 'escalonado'],
    },
    cifras: {
        etiqueta: 'Cifras y hechos',
        descripcion: 'Datos comprobables. No inventes métricas.',
        categoria: 'Contenido',
        componente: BloqueCifras,
        esquema: cifrasEsquema,
        porDefecto: cifrasPorDefecto,
        animacionPorDefecto: 'contador',
        animaciones: ['ninguna', 'revelar', 'escalonado', 'contador'],
    },
    video: {
        etiqueta: 'Video',
        categoria: 'Contenido',
        componente: BloqueVideo,
        esquema: videoEsquema,
        porDefecto: videoPorDefecto,
        animacionPorDefecto: 'revelar',
        animaciones: ['ninguna', 'revelar', 'zoom-suave'],
    },
    'llamada-accion': {
        etiqueta: 'Llamada a la acción',
        categoria: 'Conversión',
        componente: BloqueLlamada,
        esquema: llamadaEsquema,
        porDefecto: llamadaPorDefecto,
        animacionPorDefecto: 'revelar',
        animaciones: ['ninguna', 'revelar', 'flotar'],
    },
    planes: {
        etiqueta: 'Planes y precios',
        descripcion:
            'Planes activos del sistema; sin precio se muestra «Precio a cotizar».',
        categoria: 'Conversión',
        componente: BloquePlanes,
        esquema: planesEsquema,
        porDefecto: planesPorDefecto,
        animacionPorDefecto: 'escalonado',
        animaciones: deSeccion,
    },
    'solicitud-demo': {
        etiqueta: 'Solicitud de demostración',
        descripcion: 'Formulario que crea una solicitud de demo en el sistema.',
        categoria: 'Conversión',
        componente: BloqueSolicitudDemo,
        esquema: solicitudDemoEsquema,
        porDefecto: solicitudDemoPorDefecto,
        animacionPorDefecto: 'revelar',
        animaciones: deSeccion,
    },
    preguntas: {
        etiqueta: 'Preguntas frecuentes',
        categoria: 'Contenido',
        componente: BloquePreguntas,
        esquema: preguntasEsquema,
        porDefecto: preguntasPorDefecto,
        animacionPorDefecto: 'revelar',
        animaciones: deSeccion,
    },
    contacto: {
        etiqueta: 'Contacto',
        categoria: 'Conversión',
        componente: BloqueContacto,
        esquema: contactoEsquema,
        porDefecto: contactoPorDefecto,
        animacionPorDefecto: 'escalonado',
        animaciones: deSeccion,
    },
    pie: {
        etiqueta: 'Pie de página',
        categoria: 'Estructura',
        componente: BloquePie,
        esquema: pieEsquema,
        porDefecto: piePorDefecto,
        animacionPorDefecto: 'ninguna',
        animaciones: ['ninguna'],
    },
};

export type TipoBloque = keyof typeof bloques;
