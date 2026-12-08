<?php

namespace App\Enums;

enum Turno: string
{
    case Matutino = 'matutino';
    case Vespertino = 'vespertino';
    case Mixto = 'mixto';

    public function etiqueta(): string
    {
        return match ($this) {
            self::Matutino => 'Matutino',
            self::Vespertino => 'Vespertino',
            self::Mixto => 'Mixto',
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
