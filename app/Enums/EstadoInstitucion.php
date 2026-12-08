<?php

namespace App\Enums;

enum EstadoInstitucion: string
{
    case Prueba = 'prueba';
    case Activa = 'activa';
    case Suspendida = 'suspendida';
    case Cancelada = 'cancelada';

    public function etiqueta(): string
    {
        return match ($this) {
            self::Prueba => 'En prueba',
            self::Activa => 'Activa',
            self::Suspendida => 'Suspendida',
            self::Cancelada => 'Cancelada',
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
