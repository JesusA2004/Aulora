/**
 * Preparación de fotos en el navegador antes de subirlas: corrige la
 * orientación, aplica el giro elegido, reduce a 2000 px como máximo y
 * comprime a JPEG 0.85. Una foto de 4–8 MB del celular queda en ~400–900 KB.
 */

const LADO_MAXIMO = 2000;
const CALIDAD = 0.85;

async function decodificar(
    archivo: Blob,
): Promise<ImageBitmap | HTMLImageElement> {
    if ('createImageBitmap' in window) {
        try {
            return await createImageBitmap(archivo, {
                imageOrientation: 'from-image',
            });
        } catch {
            // Formato no soportado por createImageBitmap (HEIC fuera de Safari): se intenta con <img>.
        }
    }

    const url = URL.createObjectURL(archivo);

    try {
        return await new Promise<HTMLImageElement>((resolver, rechazar) => {
            const img = new Image();
            img.onload = () => resolver(img);
            img.onerror = () =>
                rechazar(new Error('No se pudo leer la imagen'));
            img.src = url;
        });
    } finally {
        URL.revokeObjectURL(url);
    }
}

/**
 * Devuelve un JPEG optimizado. Si el navegador no puede leer el formato
 * (p. ej. HEIC en Chrome de escritorio) devuelve el original: el servidor lo acepta.
 */
export async function prepararImagen(
    archivo: File,
    giro: 0 | 90 | 180 | 270 = 0,
): Promise<File> {
    if (
        !archivo.type.startsWith('image/') &&
        !/\.(heic|heif)$/i.test(archivo.name)
    ) {
        return archivo;
    }

    let imagen: ImageBitmap | HTMLImageElement;

    try {
        imagen = await decodificar(archivo);
    } catch {
        return archivo;
    }

    const ancho = 'naturalWidth' in imagen ? imagen.naturalWidth : imagen.width;
    const alto =
        'naturalHeight' in imagen ? imagen.naturalHeight : imagen.height;
    const escala = Math.min(1, LADO_MAXIMO / Math.max(ancho, alto));
    const w = Math.round(ancho * escala);
    const h = Math.round(alto * escala);
    const rota = giro === 90 || giro === 270;

    const lienzo = document.createElement('canvas');
    lienzo.width = rota ? h : w;
    lienzo.height = rota ? w : h;
    const ctx = lienzo.getContext('2d');

    if (!ctx) {
        return archivo;
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, lienzo.width, lienzo.height);
    ctx.translate(lienzo.width / 2, lienzo.height / 2);
    ctx.rotate((giro * Math.PI) / 180);
    ctx.drawImage(imagen, -w / 2, -h / 2, w, h);

    if ('close' in imagen) {
        imagen.close();
    }

    const blob = await new Promise<Blob | null>((resolver) =>
        lienzo.toBlob(resolver, 'image/jpeg', CALIDAD),
    );

    if (!blob) {
        return archivo;
    }

    // Si por alguna razón el resultado pesa más (imagen ya optimizada) y no hay giro, se queda el original.
    if (
        giro === 0 &&
        blob.size >= archivo.size &&
        archivo.type === 'image/jpeg'
    ) {
        return archivo;
    }

    const base = archivo.name.replace(/\.[^.]+$/, '') || 'foto';

    return new File([blob], `${base}.jpg`, {
        type: 'image/jpeg',
        lastModified: Date.now(),
    });
}

export function tamanoLegible(bytes: number): string {
    if (bytes < 1024) {
        return `${bytes} B`;
    }

    if (bytes < 1024 * 1024) {
        return `${Math.round(bytes / 1024)} KB`;
    }

    return `${(bytes / 1024 / 1024).toLocaleString('es-MX', { maximumFractionDigits: 1 })} MB`;
}
