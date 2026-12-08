<?php

namespace App\Support\Export\Excel;

use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Conditional;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

/**
 * Estilo compartido de las hojas de Excel de reportes: título, encabezado con
 * el color del reporte, bandas alternas por formato condicional (no por celda,
 * para que libros grandes se generen rápido), bordes finos, autofiltro y panel
 * congelado. Los colores llegan como hex sin '#'.
 */
final class EstiloExcel
{
    public const TINTA = '17251F';

    public const TENUE = '5B6A62';

    public const LINEA = 'E2E6DF';

    public const BANDA = 'F7F8F5';

    public const SALVIA = 'DDE9E1';

    public const FORMATO_MONEDA = '"$"#,##0.00;[Red]-"$"#,##0.00';

    public const FORMATO_FECHA = 'dd/mm/yyyy';

    public static function titulo(Worksheet $hoja, string $titulo, string $detalle, int $columnas, string $color): void
    {
        $ultima = self::letra(max($columnas, 4));
        $hoja->setCellValueExplicit('A1', $titulo, 's');
        $hoja->mergeCells("A1:{$ultima}1");
        $hoja->getStyle('A1')->applyFromArray([
            'font' => ['bold' => true, 'size' => 15, 'color' => ['rgb' => $color]],
            'alignment' => ['vertical' => Alignment::VERTICAL_CENTER],
        ]);
        $hoja->getRowDimension(1)->setRowHeight(26);

        $hoja->setCellValueExplicit('A2', $detalle, 's');
        $hoja->mergeCells("A2:{$ultima}2");
        $hoja->getStyle('A2')->getFont()->setSize(9)->getColor()->setRGB(self::TENUE);
    }

    public static function encabezado(Worksheet $hoja, int $fila, int $columnas, string $fondo, string $texto): void
    {
        $rango = sprintf('A%d:%s%d', $fila, self::letra($columnas), $fila);
        $hoja->getStyle($rango)->applyFromArray([
            'font' => ['bold' => true, 'color' => ['rgb' => $texto]],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => $fondo]],
            'alignment' => ['vertical' => Alignment::VERTICAL_CENTER, 'wrapText' => true],
        ]);
        $hoja->getRowDimension($fila)->setRowHeight(24);
    }

    /**
     * Bandas, bordes, autofiltro y congelado para un bloque de datos.
     */
    public static function cuerpo(Worksheet $hoja, int $filaEncabezado, int $columnas, int $filas): void
    {
        $ultima = self::letra($columnas);
        $fin = $filaEncabezado + max($filas, 0);

        if ($filas > 0) {
            $datos = sprintf('A%d:%s%d', $filaEncabezado + 1, $ultima, $fin);
            $banda = new Conditional;
            $banda->setConditionType(Conditional::CONDITION_EXPRESSION)->addCondition('MOD(ROW(),2)=0');
            $banda->getStyle()->getFill()->setFillType(Fill::FILL_SOLID)->getEndColor()->setRGB(self::BANDA);
            $hoja->getStyle($datos)->setConditionalStyles([$banda]);
            $hoja->getStyle($datos)->getBorders()->getBottom()->setBorderStyle(Border::BORDER_HAIR)->getColor()->setRGB(self::LINEA);
            $hoja->setAutoFilter(sprintf('A%d:%s%d', $filaEncabezado, $ultima, $fin));
        }

        $hoja->freezePane('A'.($filaEncabezado + 1));
    }

    /**
     * Ancho según el contenido más largo (con tope), sin el costoso autoSize.
     *
     * @param  list<int>  $largos
     */
    public static function anchos(Worksheet $hoja, array $largos): void
    {
        foreach ($largos as $i => $largo) {
            $hoja->getColumnDimension(self::letra($i + 1))->setWidth(min(max($largo + 3, 10), 60));
        }
    }

    public static function letra(int $numero): string
    {
        return Coordinate::stringFromColumnIndex($numero);
    }
}
