import { Head } from '@inertiajs/react';
import type { PaginaSitio } from '@/components/comercial/bloques/tipos';
import { RenderizadorPagina } from '@/components/comercial/renderizador-pagina';

/**
 * Página adicional del sitio comercial creada en el Studio (/p/{slug}).
 * Recibe también `planes`, `modulos` (bloques que leen datos del sistema) y `menu`.
 */
export default function PaginaPublica({
    pagina,
}: {
    pagina: PaginaSitio;
    menu: { titulo: string; href: string }[];
}) {
    const origen = typeof window !== 'undefined' ? window.location.origin : '';
    const imagen = pagina.imagen_social ?? '/iconos/og-aulora.png';
    const imagenAbsoluta = imagen.startsWith('http')
        ? imagen
        : `${origen}${imagen}`;

    return (
        <>
            <Head title={pagina.titulo}>
                {pagina.descripcion_seo && (
                    <meta
                        head-key="description"
                        name="description"
                        content={pagina.descripcion_seo}
                    />
                )}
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
                    head-key="og:title"
                    property="og:title"
                    content={`${pagina.titulo} · Aulora`}
                />
                {pagina.descripcion_seo && (
                    <meta
                        head-key="og:description"
                        property="og:description"
                        content={pagina.descripcion_seo}
                    />
                )}
                <meta
                    head-key="og:image"
                    property="og:image"
                    content={imagenAbsoluta}
                />
                <meta
                    head-key="twitter:card"
                    name="twitter:card"
                    content="summary_large_image"
                />
            </Head>
            <RenderizadorPagina bloques={pagina.bloques} />
        </>
    );
}
