<?php

namespace App\Services\Pdf;

use Spatie\Browsershot\Browsershot;
use Symfony\Component\Process\ExecutableFinder;
use Throwable;

/**
 * Único punto para producir PDF (reportes, recibos, consentimientos). El
 * tamaño y los márgenes salen del `@page` del HTML; aquí solo el motor.
 */
class GeneradorPdf
{
    /**
     * @param  array{formato?: 'Letter'|'A4'|'Legal', horizontal?: bool, pie?: string|null, numerar?: bool}  $opciones
     *
     * @throws PdfNoDisponibleException
     */
    public function desdeVista(string $vista, array $datos, array $opciones = []): string
    {
        return $this->desdeHtml(view($vista, $datos)->render(), $opciones);
    }

    /**
     * @param  array{formato?: 'Letter'|'A4'|'Legal', horizontal?: bool, pie?: string|null, numerar?: bool}  $opciones
     *
     * @throws PdfNoDisponibleException
     */
    public function desdeHtml(string $html, array $opciones = []): string
    {
        try {
            $navegador = $this->navegador($html)
                ->showBackground()
                ->emulateMedia('print')
                ->format($opciones['formato'] ?? 'Letter')
                ->landscape($opciones['horizontal'] ?? false)
                ->setOption('preferCSSPageSize', true);

            $pie = $opciones['pie'] ?? null;
            $numerar = $opciones['numerar'] ?? true;

            if ($numerar || $pie) {
                $navegador->showBrowserHeaderAndFooter()
                    ->headerHtml('<span></span>')
                    ->footerHtml(sprintf(
                        '<div style="width:100%%;padding:0 12mm;font:7.5px Helvetica,Arial,sans-serif;color:#5b6a62;display:flex;justify-content:space-between;"><span>%s</span><span>%s</span></div>',
                        e((string) $pie),
                        $numerar ? 'Página <span class="pageNumber"></span> de <span class="totalPages"></span>' : '',
                    ));
            }

            return $navegador->pdf();
        } catch (Throwable $e) {
            report($e);

            throw new PdfNoDisponibleException('El servicio de impresión no está disponible en este momento. Intenta de nuevo en unos minutos.', 0, $e);
        }
    }

    /**
     * Imagen PNG de un HTML (miniaturas, firmas compuestas).
     */
    public function imagen(string $html, int $ancho = 1200, int $alto = 800): string
    {
        return $this->navegador($html)->windowSize($ancho, $alto)->screenshot();
    }

    public function navegador(string $html): Browsershot
    {
        $navegador = Browsershot::html($html)->timeout((int) config('pdf.timeout', 60));

        foreach (['node_binary' => 'setNodeBinary', 'npm_binary' => 'setNpmBinary', 'node_modules_path' => 'setNodeModulePath'] as $clave => $metodo) {
            $valor = config("pdf.{$clave}");

            if (is_string($valor) && $valor !== '') {
                $navegador->{$metodo}($valor);
            }
        }

        $chrome = config('pdf.chrome_path');
        $ruta = is_string($chrome) && $chrome !== '' ? $chrome : $this->chromeDisponible();

        if ($ruta !== null) {
            $navegador->setChromePath($ruta);
        }

        if ((bool) config('pdf.no_sandbox', true)) {
            $navegador->noSandbox();
        }

        return $navegador;
    }

    /**
     * Chrome del sistema o el chrome-headless-shell que descargó Puppeteer.
     */
    private function chromeDisponible(): ?string
    {
        $buscador = new ExecutableFinder;

        foreach (['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'] as $nombre) {
            if (($ruta = $buscador->find($nombre)) !== null) {
                return $ruta;
            }
        }

        $cache = (string) config('pdf.puppeteer_cache_dir');

        foreach (['chrome-headless-shell', 'chrome'] as $producto) {
            $versiones = glob($cache.DIRECTORY_SEPARATOR.$producto.DIRECTORY_SEPARATOR.'*', GLOB_ONLYDIR) ?: [];
            rsort($versiones);

            foreach ($versiones as $version) {
                foreach (glob($version.DIRECTORY_SEPARATOR.'*', GLOB_ONLYDIR) ?: [] as $sub) {
                    foreach ([$producto, $producto.'.exe'] as $ejecutable) {
                        if (is_file($sub.DIRECTORY_SEPARATOR.$ejecutable)) {
                            return $sub.DIRECTORY_SEPARATOR.$ejecutable;
                        }
                    }
                }
            }
        }

        return null;
    }
}
