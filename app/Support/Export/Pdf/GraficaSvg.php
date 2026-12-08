<?php

namespace App\Support\Export\Pdf;

/**
 * Gráficas SVG que se dibujan en el servidor para el PDF (Chrome las imprime
 * vectoriales): barras horizontales, dona y líneas. Trazos finos, extremos
 * redondeados, rejilla recesiva y texto siempre en tinta (nunca en el color de
 * la serie). Los colores llegan de config/reportes.php.
 */
final class GraficaSvg
{
    private const TINTA = '#17251F';

    private const TENUE = '#5B6A62';

    private const REJILLA = '#E2E6DF';

    private static int $ancho = 720;

    /**
     * @param  list<array{etiqueta: string, valor: float}>  $puntos
     */
    public static function render(string $tipo, array $puntos, string $acento, bool $moneda = false, int $ancho = 720): string
    {
        // Lienzo más ancho en hojas horizontales para que el texto conserve su tamaño.
        self::$ancho = max(560, $ancho);

        $valores = array_map(fn (array $p): float => (float) $p['valor'], $puntos);

        if ($puntos === [] || array_sum(array_map('abs', $valores)) == 0) {
            return '<p class="grafica-vacia">Sin datos para graficar con los filtros actuales.</p>';
        }

        return match ($tipo) {
            'pastel' => self::dona($puntos, $moneda),
            'lineas' => self::lineas($puntos, $acento, $moneda),
            default => self::barras($puntos, $acento, $moneda),
        };
    }

    /**
     * @param  list<array{etiqueta: string, valor: float}>  $puntos
     */
    private static function barras(array $puntos, string $color, bool $moneda): string
    {
        $alto = count($puntos) > 12 ? 18 : 22;
        $grosor = count($puntos) > 12 ? 10 : 12;
        $margen = 190;
        $reserva = 96;
        $util = self::$ancho - $margen - $reserva;
        $maximo = max(1.0, ...array_map(fn ($p) => (float) $p['valor'], $puntos));
        $total = count($puntos) * $alto + 8;
        $svg = self::abrir(self::$ancho, $total, 'Gráfica de barras');
        $svg .= sprintf('<line x1="%d" x2="%d" y1="2" y2="%d" stroke="%s" stroke-width="1"/>', $margen, $margen, $total - 4, self::REJILLA);

        foreach ($puntos as $i => $punto) {
            $y = $i * $alto + 6;
            $valor = (float) $punto['valor'];
            $largo = $valor > 0 ? max($valor / $maximo * $util, 3.0) : 0.0;
            $svg .= sprintf('<text x="%d" y="%.1F" text-anchor="end" font-size="10.5" fill="%s">%s</text>', $margen - 10, $y + $grosor - 2, self::TINTA, e(self::corta($punto['etiqueta'], 30)));

            if ($largo > 0) {
                // Extremo de datos redondeado, anclado a la línea base.
                $tono = $punto['etiqueta'] === 'Otros' ? (string) config('reportes.grafica_otros', '#9AA59F') : $color;
                $svg .= sprintf('<path d="%s" fill="%s"/>', self::barraRedondeada($margen, $y, $largo, $grosor, 4), e($tono));
            }

            $svg .= sprintf('<text x="%.1F" y="%.1F" font-size="10.5" font-weight="600" fill="%s">%s</text>', $margen + $largo + 6, $y + $grosor - 2, self::TINTA, e(self::cifra($valor, $moneda)));
        }

        return $svg.'</svg>';
    }

    /**
     * @param  list<array{etiqueta: string, valor: float}>  $puntos
     */
    private static function dona(array $puntos, bool $moneda): string
    {
        $paleta = array_values((array) config('reportes.grafica', []));
        $otros = (string) config('reportes.grafica_otros', '#9AA59F');
        $total = array_sum(array_map(fn ($p) => max(0.0, (float) $p['valor']), $puntos)) ?: 1.0;
        [$cx, $cy, $exterior, $interior] = [104.0, 104.0, 96.0, 62.0];
        $alto = max(212, count($puntos) * 24 + 16);
        $svg = self::abrir(self::$ancho, $alto, 'Gráfica de dona');
        $angulo = -M_PI / 2;

        foreach ($puntos as $i => $punto) {
            $fraccion = max(0.0, (float) $punto['valor']) / $total;
            $tono = $punto['etiqueta'] === 'Otros' ? $otros : ($paleta[$i] ?? $otros);

            if ($fraccion > 0) {
                $fin = $angulo + $fraccion * 2 * M_PI;
                $svg .= $fraccion >= 0.9999
                    ? sprintf('<circle cx="%.1F" cy="%.1F" r="%.1F" fill="none" stroke="%s" stroke-width="%.1F"/>', $cx, $cy, ($exterior + $interior) / 2, e($tono), $exterior - $interior)
                    : sprintf('<path d="%s" fill="%s" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round"/>', self::sector($cx, $cy, $exterior, $interior, $angulo, $fin), e($tono));
                $angulo = $fin;
            }

            $y = $i * 24 + 22;
            $svg .= sprintf('<rect x="250" y="%d" width="10" height="10" rx="2.5" fill="%s"/>', $y - 9, e($tono));
            $svg .= sprintf('<text x="268" y="%d" font-size="10.5" fill="%s">%s</text>', $y, self::TINTA, e(self::corta($punto['etiqueta'], 46)));
            $svg .= sprintf('<text x="%d" y="%d" text-anchor="end" font-size="10.5" font-weight="600" fill="%s">%s</text>', min(self::$ancho, 720) - 80, $y, self::TINTA, e(self::cifra((float) $punto['valor'], $moneda)));
            $svg .= sprintf('<text x="%d" y="%d" text-anchor="end" font-size="10" fill="%s">%s %%</text>', min(self::$ancho, 720) - 8, $y, self::TENUE, number_format($fraccion * 100, 1));
        }

        $svg .= sprintf('<text x="%.1F" y="%.1F" text-anchor="middle" font-size="%d" font-weight="700" fill="%s">%s</text>', $cx, $cy + 3, $moneda ? 14 : 20, self::TINTA, e(self::cifra($total, $moneda, true)));
        $svg .= sprintf('<text x="%.1F" y="%.1F" text-anchor="middle" font-size="9" fill="%s">total</text>', $cx, $cy + 17, self::TENUE);

        return $svg.'</svg>';
    }

    /**
     * @param  list<array{etiqueta: string, valor: float}>  $puntos
     */
    private static function lineas(array $puntos, string $color, bool $moneda): string
    {
        $alto = 220;
        [$izquierda, $derecha, $arriba, $abajo] = [64, 24, 18, 30];
        $valores = array_map(fn ($p) => (float) $p['valor'], $puntos);
        $maximo = self::techo(max(1.0, ...$valores));
        $cantidad = max(count($valores) - 1, 1);
        $x = fn (int $i): float => count($valores) === 1 ? (self::$ancho + $izquierda - $derecha) / 2 : $izquierda + ($i / $cantidad) * (self::$ancho - $izquierda - $derecha);
        $y = fn (float $v): float => $arriba + (1 - $v / $maximo) * ($alto - $arriba - $abajo);
        $svg = self::abrir(self::$ancho, $alto, 'Gráfica de líneas');

        foreach ([0, 0.25, 0.5, 0.75, 1] as $paso) {
            $ly = $y($maximo * $paso);
            $svg .= sprintf('<line x1="%d" x2="%d" y1="%.1F" y2="%.1F" stroke="%s" stroke-width="%s"/>', $izquierda, self::$ancho - $derecha, $ly, $ly, self::REJILLA, $paso === 0 ? '1.2' : '0.8');
            $svg .= sprintf('<text x="%d" y="%.1F" text-anchor="end" font-size="9.5" fill="%s">%s</text>', $izquierda - 8, $ly + 3, self::TENUE, e(self::cifra($maximo * $paso, $moneda, true)));
        }

        $trazo = [];

        foreach ($valores as $i => $valor) {
            $trazo[] = sprintf('%s%.1F,%.1F', $i === 0 ? 'M' : 'L', $x($i), $y($valor));
        }

        $svg .= sprintf('<path d="%s" fill="none" stroke="%s" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>', implode(' ', $trazo), e($color));
        $salto = max((int) ceil(count($valores) / 12), 1);
        $mayor = array_search(max($valores), $valores, true);

        foreach ($valores as $i => $valor) {
            $svg .= sprintf('<circle cx="%.1F" cy="%.1F" r="4" fill="%s" stroke="#FFFFFF" stroke-width="2"/>', $x($i), $y($valor), e($color));

            if ($i % $salto === 0 || $i === count($valores) - 1) {
                $svg .= sprintf('<text x="%.1F" y="%d" text-anchor="middle" font-size="9.5" fill="%s">%s</text>', $x($i), $alto - 10, self::TENUE, e(self::corta($puntos[$i]['etiqueta'], 14)));
            }

            // Etiquetas directas selectivas: el máximo y el último punto.
            if ($i === $mayor || $i === count($valores) - 1) {
                $ancla = match (true) {
                    count($valores) > 1 && $i === count($valores) - 1 => 'end',
                    count($valores) > 1 && $i === 0 => 'start',
                    default => 'middle',
                };
                $svg .= sprintf('<text x="%.1F" y="%.1F" text-anchor="%s" font-size="10" font-weight="600" fill="%s">%s</text>', $x($i) + ($ancla === 'end' ? 4 : ($ancla === 'start' ? -4 : 0)), $y($valor) - 9, $ancla, self::TINTA, e(self::cifra($valor, $moneda)));
            }
        }

        return $svg.'</svg>';
    }

    private static function abrir(int $ancho, int $alto, string $nombre): string
    {
        return sprintf('<svg viewBox="0 0 %d %d" width="100%%" role="img" aria-label="%s" xmlns="http://www.w3.org/2000/svg" font-family="inherit">', $ancho, $alto, e($nombre));
    }

    private static function barraRedondeada(float $x, float $y, float $largo, float $alto, float $radio): string
    {
        $r = min($radio, $largo, $alto / 2);

        return sprintf(
            'M%.1F,%.1F H%.1F Q%.1F,%.1F %.1F,%.1F V%.1F Q%.1F,%.1F %.1F,%.1F H%.1F Z',
            $x, $y, $x + $largo - $r, $x + $largo, $y, $x + $largo, $y + $r, $y + $alto - $r, $x + $largo, $y + $alto, $x + $largo - $r, $y + $alto, $x,
        );
    }

    private static function sector(float $cx, float $cy, float $re, float $ri, float $inicio, float $fin): string
    {
        $grande = $fin - $inicio > M_PI ? 1 : 0;
        $p = fn (float $r, float $a): string => sprintf('%.2F,%.2F', $cx + $r * cos($a), $cy + $r * sin($a));

        return sprintf('M%s A%.1F,%.1F 0 %d 1 %s L%s A%.1F,%.1F 0 %d 0 %s Z', $p($re, $inicio), $re, $re, $grande, $p($re, $fin), $p($ri, $fin), $ri, $ri, $grande, $p($ri, $inicio));
    }

    /** Siguiente número «redondo» para el eje. */
    private static function techo(float $valor): float
    {
        $magnitud = 10 ** floor(log10($valor));

        foreach ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10] as $paso) {
            if ($paso * $magnitud >= $valor) {
                return $paso * $magnitud;
            }
        }

        return 10 * $magnitud;
    }

    public static function cifra(float $valor, bool $moneda, bool $corta = false): string
    {
        $prefijo = $moneda ? '$' : '';

        if ($corta && abs($valor) >= 1_000_000) {
            return $prefijo.rtrim(rtrim(number_format($valor / 1_000_000, 1), '0'), '.').' M';
        }

        if ($corta && abs($valor) >= 10_000) {
            return $prefijo.rtrim(rtrim(number_format($valor / 1_000, 1), '0'), '.').' mil';
        }

        return $prefijo.number_format($valor, $moneda && ! $corta ? 2 : (floor($valor) === $valor ? 0 : 1));
    }

    private static function corta(string $texto, int $largo): string
    {
        return mb_strlen($texto) > $largo ? mb_substr($texto, 0, $largo - 1).'…' : $texto;
    }
}
