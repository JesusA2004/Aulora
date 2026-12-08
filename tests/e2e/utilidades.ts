import { expect, type Page } from '@playwright/test';

export async function iniciarSesion(
    page: Page,
    correo: string,
    contrasena = 'password',
) {
    await page.goto('/login');
    await page.getByLabel(/correo/i).fill(correo);
    await page
        .getByLabel(/contraseña/i)
        .first()
        .fill(contrasena);
    await page.getByRole('button', { name: /iniciar sesión|entrar/i }).click();
    await page.waitForURL(/\/(inicio|plataforma)/);
}

/** Sin desbordamiento horizontal (el responsive no se rompe). */
export async function sinDesbordeHorizontal(page: Page) {
    const desborde = await page.evaluate(
        () => document.documentElement.scrollWidth,
    );
    // En móvil el emulador ensancha la ventana hasta que cabe el contenido:
    // se compara contra el ancho configurado, no contra innerWidth.
    const ancho = page.viewportSize()?.width ?? 0;
    expect(
        desborde - ancho,
        'la página se desborda horizontalmente',
    ).toBeLessThanOrEqual(1);
}

/** Registra errores de consola de la página para fallar si aparecen. */
export function vigilarConsola(page: Page): string[] {
    const errores: string[] = [];
    page.on('pageerror', (e) => errores.push(e.message));
    page.on('console', (m) => {
        if (m.type() === 'error' && !/favicon|DevTools/.test(m.text())) {
            errores.push(m.text());
        }
    });

    return errores;
}

export async function captura(page: Page, nombre: string) {
    const proyecto = test_info_proyecto(page);
    await page.screenshot({
        path: `storage/e2e/capturas/${proyecto}-${nombre}.png`,
        fullPage: true,
    });
}

function test_info_proyecto(page: Page): string {
    return (page.viewportSize()?.width ?? 0) < 600 ? 'movil' : 'escritorio';
}
