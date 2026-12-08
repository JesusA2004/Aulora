# Aulora

Sistema de gestión escolar para colegios en México. Una sola plataforma atiende a muchas instituciones; cada una tiene sus datos, sus archivos, su logo y sus colores, y puede tener varios planteles.

Módulos disponibles: control escolar (alumnos, tutores, expedientes digitales, consentimientos firmados), estructura académica (planteles, ciclos, grados, grupos), finanzas y cobranza, reportes (PDF y Excel) y personal. El resto del catálogo aparece como «En preparación».

Documentación interna:

- [`DESIGN.md`](DESIGN.md): sistema de diseño (color, tipografía, movimiento, componentes).
- [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md): multi-institución, permisos, finanzas, reportes.
- [`docs/ESTADO-ACTUAL.md`](docs/ESTADO-ACTUAL.md): qué está hecho, bugs conocidos y qué falta.

## Requisitos

- PHP 8.3 o superior con `bcmath`, `intl`, `gd` y `pdo_mysql`
- Composer 2
- Node.js 22 o superior
- MariaDB 10.6+ (o MySQL 8)

## Instalación local

```bash
composer install
npm install                    # también descarga Chrome headless en .cache/puppeteer (PDF)
cp .env.example .env
php artisan key:generate
```

Configura la base de datos en `.env` (`DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`) y luego:

```bash
php artisan migrate --seed     # crea la plataforma y dos colegios de demostración
php artisan storage:link
composer run dev               # servidor de PHP, cola, logs y Vite
```

Abre `http://localhost:8000`.

## Usuarios de demostración

Todos con la contraseña `password` (solo en local).

| Usuario                       | Acceso                                                                       |
| ----------------------------- | ---------------------------------------------------------------------------- |
| `plataforma@aulora.test`      | Administración de la plataforma (instituciones, planes, solicitudes de demo) |
| `direccion@vallealto.test`    | Colegio Valle Alto: Dirección                                                |
| `escolar@vallealto.test`      | Colegio Valle Alto: Control escolar                                          |
| `caja@vallealto.test`         | Colegio Valle Alto: Caja                                                     |
| `contabilidad@vallealto.test` | Colegio Valle Alto: Contabilidad                                             |
| `direccion@bosquenorte.test`  | Instituto Bosque Norte: Dirección                                            |

## Pruebas y calidad

```bash
php artisan test --compact     # pruebas de PHP
npm run types:check            # TypeScript
vendor/bin/pint --dirty        # formato de PHP
npm run check                  # lint y formato del frontend
```

## Producción

```bash
composer install --no-dev --optimize-autoloader
npm ci && npm run build
php artisan migrate --force
php artisan optimize
```

La aplicación se instala como app (PWA) en computadora y celular: `public/manifest.webmanifest` y `public/sw.js`. El service worker solo guarda recursos estáticos (`/build`, íconos); nunca páginas ni datos de una sesión. Sin conexión muestra `public/offline.html`.

### Modo mantenimiento

La página de mantenimiento tiene la marca de Aulora (`resources/views/errors/503.blade.php`) y se recarga sola cada minuto. Se pre-renderiza para que funcione aunque la aplicación no arranque:

```bash
php artisan down --render="errors::503" --retry=60 --secret="clave-del-equipo"
```

- Con `--secret`, el equipo entra a `https://tu-dominio/clave-del-equipo` y navega normalmente mientras el resto ve la página de mantenimiento.
- La PWA también la muestra: el service worker deja pasar la respuesta 503 y la recuerda si se pierde la conexión durante el mantenimiento.
- Para terminar: `php artisan up`.

Las demás páginas de error (403, 404, 419, 500) están en `resources/views/errors/` con la misma marca.

## Página comercial

La página pública (`/`) se arma con bloques (`resources/js/components/comercial/bloques/`). Sin una página publicada desde el Studio, se usa `paginaPorDefecto` (`resources/js/components/comercial/pagina-por-defecto.ts`). Las solicitudes de demostración llegan a la administración de la plataforma.
