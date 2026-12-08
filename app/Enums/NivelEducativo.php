<?php

namespace App\Enums;

enum NivelEducativo: string
{
    case Preescolar = 'preescolar';
    case Primaria = 'primaria';
    case Secundaria = 'secundaria';
    case Bachillerato = 'bachillerato';
    case Universidad = 'universidad';

    public function etiqueta(): string
    {
        return match ($this) {
            self::Preescolar => 'Preescolar',
            self::Primaria => 'Primaria',
            self::Secundaria => 'Secundaria',
            self::Bachillerato => 'Bachillerato',
            self::Universidad => 'Universidad',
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
