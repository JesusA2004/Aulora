<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Renglón de una venta. Hereda el aislamiento de su venta.
 *
 * @property int $id
 * @property int $venta_id
 * @property int|null $producto_id
 * @property string $descripcion
 * @property int $cantidad
 * @property string $precio_unitario
 * @property string $descuento
 * @property string $importe
 * @property-read Producto|null $producto
 */
class DetalleVenta extends Model
{
    protected $table = 'detalles_venta';

    protected $fillable = ['venta_id', 'producto_id', 'descripcion', 'cantidad', 'precio_unitario', 'descuento', 'importe'];

    protected function casts(): array
    {
        return [
            'cantidad' => 'integer',
            'precio_unitario' => 'decimal:2',
            'descuento' => 'decimal:2',
            'importe' => 'decimal:2',
        ];
    }

    /**
     * @return BelongsTo<Venta, $this>
     */
    public function venta(): BelongsTo
    {
        return $this->belongsTo(Venta::class);
    }

    /**
     * @return BelongsTo<Producto, $this>
     */
    public function producto(): BelongsTo
    {
        return $this->belongsTo(Producto::class);
    }
}
