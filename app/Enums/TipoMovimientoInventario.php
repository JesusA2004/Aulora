<?php

namespace App\Enums;

enum TipoMovimientoInventario: string
{
    case Entrada = 'entrada';
    case SalidaVenta = 'salida_venta';
    case Ajuste = 'ajuste';
    case Devolucion = 'devolucion';

    public function etiqueta(): string
    {
        return match ($this) {
            self::Entrada => 'Entrada de mercancía',
            self::SalidaVenta => 'Venta',
            self::Ajuste => 'Ajuste',
            self::Devolucion => 'Devolución por cancelación',
        };
    }
}
