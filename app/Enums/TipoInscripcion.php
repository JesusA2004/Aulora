<?php

namespace App\Enums;

enum TipoInscripcion: string
{
    case NuevoIngreso = 'nuevo_ingreso';
    case Reinscripcion = 'reinscripcion';
    case Reingreso = 'reingreso';

    public function etiqueta(): string
    {
        return match ($this) {
            self::NuevoIngreso => 'Nuevo ingreso',
            self::Reinscripcion => 'Reinscripción',
            self::Reingreso => 'Reingreso',
        };
    }

    /**
     * @return list<array{valor: string, etiqueta: string}>
     */
    public static function opciones(): array
    {
        return array_map(fn (self $e): array => ['valor' => $e->value, 'etiqueta' => $e->etiqueta()], self::cases());
    }
}
