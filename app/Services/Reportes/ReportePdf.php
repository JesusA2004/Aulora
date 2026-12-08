<?php

namespace App\Services\Reportes;

use App\Services\Pdf\DatosMembrete;
use App\Services\Pdf\GeneradorPdf;
use App\Services\Pdf\PdfNoDisponibleException;
use App\Support\Export\Pdf\GraficaSvg;

/**
 * PDF de un reporte ejecutado: arma la vista con la identidad de la
 * institución (DatosMembrete) y la imprime con Chrome (GeneradorPdf). Si
 * Chrome no está disponible, GeneradorPdf lanza PdfNoDisponibleException con
 * un mensaje legible.
 *
 * @phpstan-import-type Resultado from MotorReportes
 */
class ReportePdf
{
    public function __construct(
        private readonly GeneradorPdf $generador,
        private readonly DatosMembrete $membrete,
    ) {}

    /**
     * @param  Resultado  $resultado
     *
     * @throws PdfNoDisponibleException
     */
    public function generar(array $resultado, ?string $autor = null): string
    {
        $diseno = $resultado['diseno'];
        $institucion = $this->membrete->obtener()['institucion'];

        return $this->generador->desdeHtml($this->html($resultado, $autor), [
            'formato' => MotorReportes::TAMANOS[$diseno['tamano'] ?? 'carta'] ?? 'Letter',
            'horizontal' => ($diseno['orientacion'] ?? 'horizontal') === 'horizontal',
            'pie' => trim(sprintf('%s · %s', $institucion?->nombre ?? 'Aulora', $resultado['titulo']), ' ·'),
            'numerar' => true,
        ]);
    }

    /**
     * HTML del reporte (también sirve para revisar el diseño sin Chrome).
     *
     * @param  Resultado  $resultado
     */
    public function html(array $resultado, ?string $autor = null): string
    {
        $diseno = $resultado['diseno'];
        $colores = (array) config('reportes.colores', []);
        $elegido = $colores[$diseno['color'] ?? 'bosque'] ?? reset($colores) ?: ['hex' => '#193F35', 'texto' => '#FFFFFF'];
        $tipos = array_column($resultado['columnas'], 'tipo');
        $numerica = fn (string $tipo): bool => in_array($tipo, ['numero', 'moneda', 'porcentaje'], true);
        $limite = (int) config('reportes.limites.filas_pdf', 5000);
        $filas = $resultado['filas'];
        $avisos = $resultado['avisos'];

        if (count($filas) > $limite) {
            $filas = array_slice($filas, 0, $limite);
            $avisos[] = sprintf('El PDF muestra los primeros %s de %s registros. Descarga el Excel para verlos todos.', number_format($limite), number_format($resultado['total']));
        }

        $formatoFila = fn (array $fila): array => array_map(fn ($v, int $i): string => MotorReportes::formatear($v, $tipos[$i] ?? 'texto'), $fila, array_keys($fila));
        $formatoTotales = fn (array $totales): array => array_map(fn ($v, int $i): string => $v === null ? '' : (is_string($v) ? $v : MotorReportes::formatear($v, $tipos[$i] ?? 'numero')), $totales, array_keys($totales));

        $grafica = $resultado['grafica'];
        $tamano = ['carta' => 'letter', 'a4' => 'A4', 'oficio' => 'legal'][$diseno['tamano'] ?? 'carta'] ?? 'letter';
        $orientacion = ($diseno['orientacion'] ?? 'horizontal') === 'horizontal' ? 'landscape' : 'portrait';

        return view('pdf.reportes.reporte', [
            ...$this->membrete->obtener(),
            'titulo' => $resultado['titulo'],
            'subtitulo' => $resultado['subtitulo'],
            'fuente' => $resultado['fuente_etiqueta'],
            'total' => $resultado['total'],
            'agrupadoPor' => $resultado['agrupado_por'],
            'columnas' => array_map(fn (array $c): array => ['etiqueta' => $c['etiqueta'], 'numerica' => $numerica($c['tipo'])], $resultado['columnas']),
            'filas' => array_map($formatoFila, $filas),
            'grupos' => $resultado['grupos'] === null ? null : array_map(fn (array $g): array => [
                'etiqueta' => $g['etiqueta'],
                'conteo' => $g['conteo'],
                'subtotales' => $formatoTotales($g['subtotales']),
                'conSubtotal' => array_filter($g['subtotales'], fn ($v) => $v !== null) !== [],
            ], $resultado['grupos']),
            'etiquetaSubtotal' => in_array('suma', array_column($resultado['columnas'], 'agregado'), true) ? 'Subtotal' : 'Promedio',
            'totales' => $resultado['totales'] === null ? null : $formatoTotales($resultado['totales']),
            'destacados' => $this->destacados($resultado),
            'filtrosTexto' => ($diseno['mostrar_filtros'] ?? true) ? $resultado['filtros_texto'] : [],
            'avisos' => $avisos,
            'graficaSvg' => $grafica === null ? null : GraficaSvg::render($grafica['tipo'], $grafica['puntos'], (string) $elegido['hex'], $grafica['moneda'], $orientacion === 'landscape' ? 960 : 720),
            'graficaTitulo' => $grafica['titulo'] ?? '',
            'color' => (string) $elegido['hex'],
            'colorTexto' => (string) ($elegido['texto'] ?? '#FFFFFF'),
            'tonos' => (array) config('reportes.tonos'),
            'densidad' => (string) ($diseno['densidad'] ?? 'normal'),
            'encabezado' => (bool) ($diseno['encabezado'] ?? true),
            'pagina' => sprintf('%s %s', $tamano, $orientacion),
            'generado' => $resultado['generado'],
            'autor' => $autor,
        ])->render();
    }

    /**
     * Hasta dos totales de dinero para la línea de cifras clave.
     *
     * @param  Resultado  $resultado
     * @return list<array{etiqueta: string, valor: string}>
     */
    private function destacados(array $resultado): array
    {
        if ($resultado['totales'] === null) {
            return [];
        }

        $destacados = [];

        foreach ($resultado['columnas'] as $i => $columna) {
            if ($columna['tipo'] === 'moneda' && is_numeric($resultado['totales'][$i] ?? null)) {
                $destacados[] = ['etiqueta' => $columna['etiqueta'], 'valor' => MotorReportes::formatear($resultado['totales'][$i], 'moneda')];
            }
        }

        return array_slice($destacados, 0, 2);
    }
}
