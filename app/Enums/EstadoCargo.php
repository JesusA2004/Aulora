<?php

namespace App\Enums;

enum EstadoCargo: string
{
    case Pendiente = 'pendiente';
    case Parcial = 'parcial';
    case Pagado = 'pagado';
    case Vencido = 'vencido';
    case Cancelado = 'cancelado';

    public function etiqueta(): string
    {
        return match ($this) {
            self::Pendiente => 'Pendiente',
            self::Parcial => 'Pago parcial',
            self::Pagado => 'Pagado',
            self::Vencido => 'Vencido',
            self::Cancelado => 'Cancelado',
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
