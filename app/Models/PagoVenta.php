<?php

namespace App\Models;

use App\Enums\MetodoPago;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Forma de pago de una venta (una venta admite pago mixto). En efectivo,
 * `monto` es lo aplicado a la venta; `recibido` y `cambio` lo entregado.
 *
 * @property int $id
 * @property int $venta_id
 * @property MetodoPago $metodo
 * @property string $monto
 * @property string|null $referencia
 * @property string|null $recibido
 * @property string $cambio
 */
class PagoVenta extends Model
{
    protected $table = 'pagos_venta';

    protected $fillable = ['venta_id', 'metodo', 'monto', 'referencia', 'recibido', 'cambio'];

    protected function casts(): array
    {
        return [
            'metodo' => MetodoPago::class,
            'monto' => 'decimal:2',
            'recibido' => 'decimal:2',
            'cambio' => 'decimal:2',
        ];
    }

    /**
     * @return BelongsTo<Venta, $this>
     */
    public function venta(): BelongsTo
    {
        return $this->belongsTo(Venta::class);
    }
}
