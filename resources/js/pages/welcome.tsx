import { Head } from '@inertiajs/react';
import type { PaginaSitio } from '@/components/comercial/bloques/tipos';
import { paginaPorDefecto } from '@/components/comercial/pagina-por-defecto';
import type { PlanPublico } from '@/components/comercial/bloques/conversion';
import { RenderizadorPagina } from '@/components/comercial/renderizador-pagina';
import type { ModuloCatalogo } from '@/types/auth';

type Props = {
    /** Planes y catálogo: los leen los bloques «planes» y «modulos» con usePage(). */
    planes: PlanPublico[];
    modulos: ModuloCatalogo[];
    /** Página publicada desde el Studio; si no hay, se usa la página por defecto. */
    pagina?: PaginaSitio | null;
};

export default function Welcome({ pagina }: Props) {
    const actual =
        pagina && pagina.bloques.length > 0 ? pagina : paginaPorDefecto;
    const titulo = actual.titulo;
    const descripcion =
        actual.descripcion_seo ?? paginaPorDefecto.descripcion_seo ?? '';
    const origen = typeof window !== 'undefined' ? window.location.origin : '';
    const imagen =
        actual.imagen_social ??
        paginaPorDefecto.imagen_social ??
        '/iconos/og-aulora.png';
    const imagenAbsoluta = imagen.startsWith('http')
        ? imagen
        : `${origen}${imagen}`;

    return (
        <>
            <Head title={titulo}>
                <meta
                    head-key="description"
                    name="description"
                    content={descripcion}
                />
                <meta
                    head-key="theme-color"
                    name="theme-color"
                    content="#193F35"
                />
                <meta head-key="og:type" property="og:type" content="website" />
                <meta
                    head-key="og:locale"
                    property="og:locale"
                    content="es_MX"
                />
                <meta
                    head-key="og:site_name"
                    property="og:site_name"
                    content="Aulora"
                />
                <meta
                    head-key="og:title"
                    property="og:title"
                    content={`${titulo} · Aulora`}
                />
                <meta
                    head-key="og:description"
                    property="og:description"
                    content={descripcion}
                />
                <meta
                    head-key="og:image"
                    property="og:image"
                    content={imagenAbsoluta}
                />
                <meta
                    head-key="og:image:width"
                    property="og:image:width"
                    content="1200"
                />
                <meta
                    head-key="og:image:height"
                    property="og:image:height"
                    content="630"
                />
                <meta
                    head-key="twitter:card"
                    name="twitter:card"
                    content="summary_large_image"
                />
                <meta
                    head-key="twitter:title"
                    name="twitter:title"
                    content={`${titulo} · Aulora`}
                />
                <meta
                    head-key="twitter:description"
                    name="twitter:description"
                    content={descripcion}
                />
                <meta
                    head-key="twitter:image"
                    name="twitter:image"
                    content={imagenAbsoluta}
                />
            </Head>
            <RenderizadorPagina bloques={actual.bloques} />
        </>
    );
}
