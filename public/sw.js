/*
 * Service worker de Aulora.
 *
 * Reglas:
 * - Solo se cachean recursos estáticos públicos: /build/* (con hash), /iconos/*, /fonts/*, favicons y la página sin conexión.
 *   Estrategia stale-while-revalidate.
 * - NUNCA se cachean respuestas HTML ni JSON (Inertia) de la aplicación: pueden contener datos de una sesión.
 *   Tampoco /instituciones/{slug}/logo ni archivos privados.
 * - Navegación: network-first. Si no hay red, se muestra /offline.html.
 *   Si el servidor responde 503 (modo mantenimiento), se muestra esa respuesta tal cual
 *   y se guarda como última página de mantenimiento conocida.
 */

const VERSION = 'aulora-v1';
const CACHE_ESTATICOS = `${VERSION}-estaticos`;
const CACHE_PAGINAS = `${VERSION}-paginas`;
const OFFLINE = '/offline.html';
const MANTENIMIENTO = '/__mantenimiento';

const PRECACHE = [
    OFFLINE,
    '/favicon.svg',
    '/favicon.ico',
    '/iconos/icono-192.png',
    '/manifest.webmanifest',
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(CACHE_ESTATICOS)
            .then((cache) => cache.addAll(PRECACHE))
            .then(() => self.skipWaiting()),
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((claves) =>
                Promise.all(
                    claves
                        .filter((c) => !c.startsWith(VERSION))
                        .map((c) => caches.delete(c)),
                ),
            )
            .then(() => self.clients.claim()),
    );
});

function esEstatico(url) {
    if (url.origin !== self.location.origin) {
        return false;
    }

    if (url.pathname.startsWith('/instituciones/')) {
        return false;
    }

    return (
        url.pathname.startsWith('/build/') ||
        url.pathname.startsWith('/iconos/') ||
        url.pathname.startsWith('/fonts/') ||
        url.pathname === '/favicon.svg' ||
        url.pathname === '/favicon.ico' ||
        url.pathname === '/apple-touch-icon.png' ||
        url.pathname === '/manifest.webmanifest'
    );
}

async function staleWhileRevalidate(request) {
    const cache = await caches.open(CACHE_ESTATICOS);
    const guardada = await cache.match(request);
    const red = fetch(request)
        .then((respuesta) => {
            const tipo = respuesta.headers.get('content-type') || '';

            if (
                respuesta.ok &&
                respuesta.type === 'basic' &&
                !tipo.includes('text/html') &&
                !tipo.includes('application/json')
            ) {
                cache.put(request, respuesta.clone());
            }

            return respuesta;
        })
        .catch(() => guardada);

    return guardada || red;
}

async function navegar(request) {
    try {
        const respuesta = await fetch(request);

        if (respuesta.status === 503) {
            // Modo mantenimiento: la página de Laravel no tiene datos de sesión; se guarda para mostrarla sin red.
            const cache = await caches.open(CACHE_PAGINAS);
            await cache.put(MANTENIMIENTO, respuesta.clone());
        } else if (respuesta.ok) {
            const cache = await caches.open(CACHE_PAGINAS);
            await cache.delete(MANTENIMIENTO);
        }

        return respuesta;
    } catch {
        const cache = await caches.open(CACHE_PAGINAS);
        const mantenimiento = await cache.match(MANTENIMIENTO);

        if (mantenimiento) {
            return mantenimiento;
        }

        return (
            (await caches.match(OFFLINE)) ||
            new Response('Sin conexión', {
                status: 503,
                headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
        );
    }
}

self.addEventListener('fetch', (event) => {
    const { request } = event;

    if (request.method !== 'GET') {
        return;
    }

    const url = new URL(request.url);

    // Navegaciones de documento (no visitas Inertia, que llevan X-Inertia y JSON).
    if (request.mode === 'navigate' && !request.headers.has('X-Inertia')) {
        event.respondWith(navegar(request));

        return;
    }

    if (esEstatico(url)) {
        event.respondWith(staleWhileRevalidate(request));
    }

    // Todo lo demás (Inertia JSON, archivos privados, logos, API) pasa directo a la red sin cache.
});
