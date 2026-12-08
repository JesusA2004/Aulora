<?php

namespace App\Enums;

enum EstatusAlumno: string
{
    case Activo = 'activo';
    case Baja = 'baja';
    case BajaTemporal = 'baja_temporal';
    case Egresado = 'egresado';

    public function etiqueta(): string
    {
        return match ($this) {
            self::Activo => 'Activo',
            self::Baja => 'Baja',
            self::BajaTemporal => 'Baja temporal',
            self::Egresado => 'Egresado',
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
