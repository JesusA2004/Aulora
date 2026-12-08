<?php

namespace App\Services\Escolar;

/**
 * Catálogos cerrados de control escolar que no merecen un enum propio.
 */
final class Catalogos
{
    public const PARENTESCOS = ['Madre', 'Padre', 'Abuela', 'Abuelo', 'Tía', 'Tío', 'Hermana', 'Hermano', 'Tutor legal', 'Otro'];

    public const TIPOS_SANGRE = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];

    public const SEXOS = ['F' => 'Femenino', 'M' => 'Masculino', 'X' => 'Prefiere no decir'];

    /**
     * @param  list<string>|array<string, string>  $lista
     * @return list<array{valor: string, etiqueta: string}>
     */
    public static function opciones(array $lista): array
    {
        $opciones = [];

        foreach ($lista as $clave => $etiqueta) {
            $opciones[] = ['valor' => is_string($clave) ? $clave : $etiqueta, 'etiqueta' => $etiqueta];
        }

        return $opciones;
    }
}
