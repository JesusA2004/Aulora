import { expect, test } from '@playwright/test';
import {
    captura,
    iniciarSesion,
    sinDesbordeHorizontal,
    vigilarConsola,
} from './utilidades';

test.describe('Página pública', () => {
    test('la landing carga, no tiene rastro del framework y es responsive', async ({
        page,
    }) => {
        const errores = vigilarConsola(page);
        await page.goto('/');
        await expect(page).toHaveTitle(/Aulora/);
        await expect(page.locator('body')).not.toContainText(/laravel/i);
        await sinDesbordeHorizontal(page);
        await captura(page, 'landing');
        expect(errores).toEqual([]);
    });

    test('manifest de la PWA disponible', async ({ request }) => {
        const respuesta = await request.get('/manifest.webmanifest');
        expect(respuesta.ok()).toBeTruthy();
        const manifest = await respuesta.json();
        expect(manifest.name).toContain('Aulora');
    });

    test('login con la marca', async ({ page }) => {
        await page.goto('/login');
        await expect(page.locator('body')).not.toContainText(/laravel/i);
        await sinDesbordeHorizontal(page);
        await captura(page, 'login');
    });
});

const pantallasInstitucion = [
    '/inicio',
    '/alumnos',
    '/inscripciones',
    '/tutores',
    '/expedientes',
    '/consentimientos',
    '/personal',
    '/estructura/planteles',
    '/estructura/ciclos',
    '/estructura/grupos',
    '/finanzas',
    '/finanzas/pagos',
    '/finanzas/cargos',
    '/finanzas/becas',
    '/finanzas/conceptos',
    '/reportes',
    '/reportes/constructor',
    '/caja',
    '/caja/ventas',
    '/caja/turnos',
    '/caja/ingresos',
    '/inventario',
    '/expedientes/tipos',
    '/consentimientos/aviso',
    '/administracion/usuarios',
    '/administracion/roles',
    '/administracion/institucion',
    '/administracion/auditoria',
    '/settings/profile',
    '/settings/security',
];

test('recorrido de Dirección por todas las pantallas', async ({ page }) => {
    test.setTimeout(240_000);
    const errores = vigilarConsola(page);
    await iniciarSesion(page, 'direccion@vallealto.test');

    for (const ruta of pantallasInstitucion) {
        const respuesta = await page.goto(ruta);
        expect(
            respuesta?.status(),
            `${ruta} respondió ${respuesta?.status()}`,
        ).toBeLessThan(400);
        await page.waitForLoadState('networkidle');
        await sinDesbordeHorizontal(page);
        await captura(page, ruta.replaceAll('/', '_').replace(/^_/, ''));
    }

    expect(errores).toEqual([]);
});

test('ficha de alumno con expediente y consentimiento', async ({ page }) => {
    const errores = vigilarConsola(page);
    await iniciarSesion(page, 'direccion@vallealto.test');
    await page.goto('/alumnos');
    await page.locator('tbody tr').first().click();
    await page.waitForTimeout(600);
    await captura(page, 'alumnos-panel');
    await page.goto('/alumnos/1');
    await page.waitForLoadState('networkidle');
    await sinDesbordeHorizontal(page);
    await captura(page, 'alumno-detalle');
    expect(errores).toEqual([]);
});

test('aislamiento: Bosque Norte no ve alumnos de Valle Alto', async ({
    page,
}) => {
    await iniciarSesion(page, 'direccion@bosquenorte.test');
    const respuesta = await page.goto('/alumnos/1');
    expect(respuesta?.status()).toBe(404);
});

test('administración global', async ({ page }) => {
    test.setTimeout(120_000);
    const errores = vigilarConsola(page);
    await iniciarSesion(page, 'plataforma@aulora.test');

    for (const ruta of [
        '/plataforma',
        '/plataforma/instituciones',
        '/plataforma/planes',
        '/plataforma/solicitudes',
        '/plataforma/studio',
    ]) {
        const respuesta = await page.goto(ruta);
        expect(
            respuesta?.status(),
            `${ruta} respondió ${respuesta?.status()}`,
        ).toBeLessThan(400);
        await page.waitForLoadState('networkidle');
        await sinDesbordeHorizontal(page);
        await captura(page, ruta.replaceAll('/', '_').replace(/^_/, ''));
    }

    expect(errores).toEqual([]);
});
