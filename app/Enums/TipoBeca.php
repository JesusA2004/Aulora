<?php

namespace App\Enums;

enum TipoBeca: string
{
    case Academica = 'academica';
    case Deportiva = 'deportiva';
    case Hermanos = 'hermanos';
    case Convenio = 'convenio';
    case Socioeconomica = 'socioeconomica';
    case Personal = 'personal';

    public function etiqueta(): string
    {
        return match ($this) {
            self::Academica => 'Académica',
            self::Deportiva => 'Deportiva',
            self::Hermanos => 'Por hermanos',
            self::Convenio => 'Convenio',
            self::Socioeconomica => 'Socioeconómica',
            self::Personal => 'Hijo de personal',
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
