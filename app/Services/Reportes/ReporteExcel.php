<?php

namespace App\Services\Reportes;

use App\Support\Export\Excel\EstiloExcel;
use App\Support\Tenancy\InstitucionActual;
use Carbon\CarbonImmutable;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Shared\Date;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Throwable;

/**
 * Excel de un reporte: hoja «Reporte» con los datos planos (listos para
 * filtrar o hacer tablas dinámicas) con formatos de moneda, fecha y número, y
 * hoja «Resumen» con filtros aplicados, totales, subtotales por grupo y la
 * tabla de la gráfica. El texto se escribe siempre como texto explícito: un
 * dato que empiece con = + - @ nunca se interpreta como fórmula.
 *
 * @phpstan-import-type Resultado from MotorReportes
 */
class ReporteExcel
{
    public function __construct(private readonly InstitucionActual $contexto) {}

    /**
     * @param  Resultado  $resultado
     */
    public function generar(array $resultado): Spreadsheet
    {
        $libro = new Spreadsheet;
        $libro->getDefaultStyle()->getFont()->setName('Calibri')->setSize(10);
        $libro->getProperties()->setCreator('Aulora')->setTitle($resultado['titulo']);

        $colores = (array) config('reportes.colores', []);
        $elegido = $colores[$resultado['diseno']['color'] ?? 'bosque'] ?? ['hex' => '#193F35', 'texto' => '#FFFFFF'];
        $fondo = ltrim((string) $elegido['hex'], '#');
        $texto = ltrim((string) ($elegido['texto'] ?? '#FFFFFF'), '#');

        $this->hojaDatos($libro->getActiveSheet(), $resultado, $fondo, $texto);
        $this->hojaResumen($libro->createSheet(), $resultado, $fondo, $texto);
        $libro->setActiveSheetIndex(0);

        return $libro;
    }

    public function escritor(Spreadsheet $libro): Xlsx
    {
        return new Xlsx($libro);
    }

    /**
     * @param  Resultado  $resultado
     */
    private function hojaDatos(Worksheet $hoja, array $resultado, string $fondo, string $texto): void
    {
        $hoja->setTitle('Reporte');
        $columnas = $resultado['columnas'];
        $total = max(count($columnas), 1);
        $institucion = $this->contexto->obtener()?->nombre ?? 'Aulora';

        EstiloExcel::titulo($hoja, $resultado['titulo'], sprintf('%s · %s · Generado el %s · %s registros', $institucion, $resultado['fuente_etiqueta'], $resultado['generado'], number_format($resultado['total'])), $total, $fondo);

        $filaEncabezado = 4;
        $largos = [];

        foreach ($columnas as $i => $columna) {
            $hoja->setCellValueExplicit(EstiloExcel::letra($i + 1).$filaEncabezado, $columna['etiqueta'], DataType::TYPE_STRING);
            $largos[$i] = mb_strlen($columna['etiqueta']);
        }

        EstiloExcel::encabezado($hoja, $filaEncabezado, $total, $fondo, $texto);

        $limite = (int) config('reportes.limites.filas_excel', 60000);
        $filas = array_slice($resultado['filas'], 0, $limite);

        foreach ($filas as $n => $renglon) {
            $f = $filaEncabezado + 1 + $n;

            foreach ($renglon as $i => $valor) {
                $this->escribir($hoja, EstiloExcel::letra($i + 1).$f, $valor, $columnas[$i]['tipo'] ?? 'texto');

                if ($n < 400) {
                    $largos[$i] = max($largos[$i] ?? 0, mb_strlen(MotorReportes::formatear($valor, $columnas[$i]['tipo'] ?? 'texto')));
                }
            }
        }

        $ultimaFila = $filaEncabezado + count($filas);

        // Formatos por columna completa: una sola llamada por columna.
        foreach ($columnas as $i => $columna) {
            $rango = sprintf('%2$s%1$d:%2$s%3$d', $filaEncabezado + 1, EstiloExcel::letra($i + 1), max($ultimaFila + 1, $filaEncabezado + 1));
            $formato = match ($columna['tipo']) {
                'moneda' => EstiloExcel::FORMATO_MONEDA,
                'fecha' => EstiloExcel::FORMATO_FECHA,
                'numero' => '#,##0.##',
                'porcentaje' => '0.0"%"',
                default => null,
            };

            if ($formato !== null) {
                $hoja->getStyle($rango)->getNumberFormat()->setFormatCode($formato);
            }

            if (in_array($columna['tipo'], ['moneda', 'numero', 'porcentaje'], true)) {
                $hoja->getStyle(EstiloExcel::letra($i + 1).$filaEncabezado)->getAlignment()->setHorizontal('right');
            }
        }

        EstiloExcel::cuerpo($hoja, $filaEncabezado, $total, count($filas));

        if ($resultado['totales'] !== null && $filas !== []) {
            $filaTotales = $ultimaFila + 1;

            foreach ($resultado['totales'] as $i => $valor) {
                $this->escribir($hoja, EstiloExcel::letra($i + 1).$filaTotales, $valor, is_string($valor) ? 'texto' : ($columnas[$i]['tipo'] ?? 'numero'));
            }

            $hoja->getStyle(sprintf('A%d:%s%d', $filaTotales, EstiloExcel::letra($total), $filaTotales))->applyFromArray([
                'font' => ['bold' => true],
                'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => EstiloExcel::BANDA]],
                'borders' => ['top' => ['borderStyle' => Border::BORDER_MEDIUM, 'color' => ['rgb' => $fondo]]],
            ]);
        }

        EstiloExcel::anchos($hoja, array_values($largos));

        $hoja->getPageSetup()
            ->setOrientation(($resultado['diseno']['orientacion'] ?? 'horizontal') === 'horizontal' ? 'landscape' : 'portrait')
            ->setFitToWidth(1)->setFitToHeight(0)
            ->setRowsToRepeatAtTopByStartAndEnd($filaEncabezado, $filaEncabezado);
        $hoja->getHeaderFooter()->setOddFooter('&L'.$resultado['titulo'].'&RPágina &P de &N');
    }

    /**
     * @param  Resultado  $resultado
     */
    private function hojaResumen(Worksheet $hoja, array $resultado, string $fondo, string $texto): void
    {
        $hoja->setTitle('Resumen');
        EstiloExcel::titulo($hoja, 'Resumen', $resultado['titulo'], 4, $fondo);
        $f = 4;

        $datos = [
            ['Fuente', $resultado['fuente_etiqueta']],
            ['Registros', $resultado['total']],
            ['Generado', $resultado['generado']],
        ];

        if ($resultado['agrupado_por'] !== null) {
            $datos[] = ['Agrupado por', $resultado['agrupado_por']];
        }

        foreach ($datos as [$etiqueta, $valor]) {
            $hoja->setCellValueExplicit('A'.$f, $etiqueta, DataType::TYPE_STRING);
            is_int($valor) ? $hoja->setCellValue('B'.$f, $valor) : $hoja->setCellValueExplicit('B'.$f, (string) $valor, DataType::TYPE_STRING);
            $hoja->getStyle('A'.$f)->getFont()->getColor()->setRGB(EstiloExcel::TENUE);
            $f++;
        }

        $f++;
        $this->seccion($hoja, $f, 'Filtros aplicados', $fondo);
        $f++;

        foreach ($resultado['filtros_texto'] === [] ? ['Sin filtros: incluye todos los registros.'] : $resultado['filtros_texto'] as $filtro) {
            $hoja->setCellValueExplicit('A'.$f, $filtro, DataType::TYPE_STRING);
            $hoja->mergeCells(sprintf('A%d:D%d', $f, $f));
            $f++;
        }

        foreach ($resultado['avisos'] as $aviso) {
            $hoja->setCellValueExplicit('A'.$f, $aviso, DataType::TYPE_STRING);
            $hoja->mergeCells(sprintf('A%d:D%d', $f, $f));
            $hoja->getStyle('A'.$f)->getFont()->getColor()->setRGB('8A5A1E');
            $f++;
        }

        $columnas = $resultado['columnas'];
        $sumables = array_keys(array_filter($columnas, fn (array $c): bool => ($c['agregado'] ?? null) !== null));

        if ($resultado['totales'] !== null && $sumables !== []) {
            $f++;
            $this->seccion($hoja, $f, 'Totales', $fondo);
            $f++;

            foreach ($sumables as $i) {
                $hoja->setCellValueExplicit('A'.$f, $columnas[$i]['etiqueta'].(($columnas[$i]['agregado'] ?? null) === 'promedio' ? ' (promedio)' : ''), DataType::TYPE_STRING);
                $this->escribir($hoja, 'B'.$f, $resultado['totales'][$i] ?? null, $columnas[$i]['tipo']);
                $this->formato($hoja, 'B'.$f, $columnas[$i]['tipo']);
                $f++;
            }
        }

        if ($resultado['grupos'] !== null && $resultado['grupos'] !== []) {
            $f++;
            $this->seccion($hoja, $f, 'Por '.mb_strtolower((string) $resultado['agrupado_por']), $fondo);
            $f++;
            $encabezados = [(string) $resultado['agrupado_por'], 'Registros', ...array_map(fn (int $i): string => $columnas[$i]['etiqueta'], $sumables)];

            foreach ($encabezados as $c => $etiqueta) {
                $hoja->setCellValueExplicit(EstiloExcel::letra($c + 1).$f, $etiqueta, DataType::TYPE_STRING);
            }

            EstiloExcel::encabezado($hoja, $f, count($encabezados), $fondo, $texto);
            $inicio = $f;

            foreach ($resultado['grupos'] as $grupo) {
                $f++;
                $hoja->setCellValueExplicit('A'.$f, $grupo['etiqueta'], DataType::TYPE_STRING);
                $hoja->setCellValue('B'.$f, $grupo['conteo']);

                foreach ($sumables as $k => $i) {
                    $celda = EstiloExcel::letra($k + 3).$f;
                    $this->escribir($hoja, $celda, $grupo['subtotales'][$i] ?? null, $columnas[$i]['tipo']);
                    $this->formato($hoja, $celda, $columnas[$i]['tipo']);
                }
            }

            $hoja->getStyle(sprintf('A%d:%s%d', $inicio + 1, EstiloExcel::letra(count($encabezados)), $f))->getBorders()->getBottom()->setBorderStyle(Border::BORDER_HAIR)->getColor()->setRGB(EstiloExcel::LINEA);
        }

        if ($resultado['grafica'] !== null) {
            $f += 2;
            $this->seccion($hoja, $f, $resultado['grafica']['titulo'], $fondo);
            $f++;

            foreach ($resultado['grafica']['puntos'] as $punto) {
                $hoja->setCellValueExplicit('A'.$f, $punto['etiqueta'], DataType::TYPE_STRING);
                $hoja->setCellValue('B'.$f, $punto['valor']);
                $this->formato($hoja, 'B'.$f, $resultado['grafica']['moneda'] ? 'moneda' : 'numero');
                $f++;
            }
        }

        $hoja->getColumnDimension('A')->setWidth(42);

        foreach (['B', 'C', 'D', 'E', 'F', 'G', 'H'] as $letra) {
            $hoja->getColumnDimension($letra)->setWidth(18);
        }
    }

    private function seccion(Worksheet $hoja, int $fila, string $titulo, string $color): void
    {
        $hoja->setCellValueExplicit('A'.$fila, $titulo, DataType::TYPE_STRING);
        $hoja->getStyle('A'.$fila)->getFont()->setBold(true)->setSize(11)->getColor()->setRGB($color);
    }

    private function formato(Worksheet $hoja, string $celda, string $tipo): void
    {
        $formato = match ($tipo) {
            'moneda' => EstiloExcel::FORMATO_MONEDA,
            'porcentaje' => '0.0"%"',
            default => '#,##0.##',
        };
        $hoja->getStyle($celda)->getNumberFormat()->setFormatCode($formato);
    }

    private function escribir(Worksheet $hoja, string $celda, mixed $valor, string $tipo): void
    {
        if ($valor === null || $valor === '') {
            return;
        }

        if ($tipo === 'fecha') {
            try {
                $hoja->setCellValue($celda, Date::PHPToExcel(CarbonImmutable::parse((string) $valor)->startOfDay()));

                return;
            } catch (Throwable) {
                // Si no es fecha válida, se escribe como texto.
            }
        }

        if ($tipo === 'mes') {
            $hoja->setCellValueExplicit($celda, MotorReportes::mes((string) $valor), DataType::TYPE_STRING);

            return;
        }

        if (in_array($tipo, ['numero', 'moneda', 'porcentaje'], true) && is_numeric($valor)) {
            $hoja->setCellValueExplicit($celda, (float) $valor, DataType::TYPE_NUMERIC);

            return;
        }

        $hoja->setCellValueExplicit($celda, (string) $valor, DataType::TYPE_STRING);
    }
}
