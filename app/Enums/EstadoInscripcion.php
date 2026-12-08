<?php

namespace App\Enums;

enum EstadoInscripcion: string
{
    case Activa = 'activa';
    case Baja = 'baja';
    case Concluida = 'concluida';

    public function etiqueta(): string
    {
        return match ($this) {
            self::Activa => 'Activa',
            self::Baja => 'Baja',
            self::Concluida => 'Concluida',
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
