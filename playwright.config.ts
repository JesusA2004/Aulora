import { defineConfig, devices } from '@playwright/test';

/**
 * Pruebas de interfaz en escritorio y móvil contra la app compilada
 * (`npm run build`) servida por `php artisan serve` con la BD demo.
 */
export default defineConfig({
    testDir: './tests/e2e',
    outputDir: './storage/e2e/resultados',
    fullyParallel: false,
    workers: 1,
    retries: 0,
    timeout: 45_000,
    reporter: [['list']],
    use: {
        baseURL: 'http://127.0.0.1:8123',
        locale: 'es-MX',
        timezoneId: 'America/Mexico_City',
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
    },
    projects: [
        {
            name: 'escritorio',
            use: {
                ...devices['Desktop Chrome'],
                viewport: { width: 1440, height: 900 },
            },
        },
        { name: 'movil', use: { ...devices['Pixel 7'] } },
    ],
    webServer: {
        command: 'php artisan serve --host=127.0.0.1 --port=8123',
        url: 'http://127.0.0.1:8123/up',
        reuseExistingServer: true,
        timeout: 60_000,
    },
});
