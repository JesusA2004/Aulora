<?php

namespace App\Services\Finanzas;

/**
 * Aritmética de importes con bcmath (nunca float).
 */
final class Importe
{
    /**
     * Porcentaje de un importe, redondeado a centavos (mitad hacia arriba).
     */
    public static function porcentaje(string $base, string $porcentaje): string
    {
        $exacto = bcdiv(bcmul($base, $porcentaje, 6), '100', 6);

        return self::redondear($exacto);
    }

    public static function redondear(string $valor): string
    {
        $ajuste = str_starts_with($valor, '-') ? '-0.005' : '0.005';

        return bcadd(bcadd($valor, $ajuste, 6), '0', 2);
    }

    public static function minimo(string $a, string $b): string
    {
        return bccomp($a, $b, 2) <= 0 ? $a : $b;
    }
}
