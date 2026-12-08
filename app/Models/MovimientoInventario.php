<?php

namespace App\Models;

use App\Enums\TipoMovimientoInventario;
use App\Models\Concerns\PerteneceAInstitucion;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Renglón del kardex. `cantidad` lleva signo (+ entra, − sale).
 *
 * @property int $id
 * @property int $institucion_id
 * @property int $producto_id
 * @property TipoMovimientoInventario $tipo
 * @property int $cantidad
 * @property int $existencia_resultante
 * @property string|null $costo_unitario
 * @property int|null $venta_id
 * @property string|null $motivo
 * @property int|null $user_id
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Producto $producto
 * @property-read Venta|null $venta
 * @property-read User|null $usuario
 */
class MovimientoInventario extends Model
{
    use PerteneceAInstitucion;

    protected $table = 'movimientos_inventario';

    protected $fillable = ['producto_id', 'tipo', 'cantidad', 'existencia_resultante', 'costo_unitario', 'venta_id', 'motivo', 'user_id'];

    protected function casts(): array
    {
        return [
            'tipo' => TipoMovimientoInventario::class,
            'cantidad' => 'integer',
            'existencia_resultante' => 'integer',
            'costo_unitario' => 'decimal:2',
        ];
    }

    /**
     * @return BelongsTo<Producto, $this>
     */
    public function producto(): BelongsTo
    {
        return $this->belongsTo(Producto::class);
    }

    /**
     * @return BelongsTo<Venta, $this>
     */
    public function venta(): BelongsTo
    {
        return $this->belongsTo(Venta::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
