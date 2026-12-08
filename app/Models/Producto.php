<?php

namespace App\Models;

use App\Models\Concerns\PerteneceAInstitucion;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * Artículo que se vende en caja (uniformes, papelería, libros…). La
 * existencia solo cambia mediante movimientos de inventario (kardex).
 *
 * @property int $id
 * @property int $institucion_id
 * @property int|null $categoria_producto_id
 * @property string $nombre
 * @property string|null $sku
 * @property string $codigo
 * @property string|null $descripcion
 * @property string $precio
 * @property string|null $costo
 * @property int $existencia
 * @property int $existencia_minima
 * @property bool $controla_inventario
 * @property bool $activo
 * @property string|null $imagen_path
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read CategoriaProducto|null $categoria
 */
class Producto extends Model
{
    use PerteneceAInstitucion;

    public const PREFIJO_QR = 'AUL:P:';

    protected $fillable = [
        'categoria_producto_id', 'nombre', 'sku', 'codigo', 'descripcion', 'precio', 'costo', 'existencia',
        'existencia_minima', 'controla_inventario', 'activo', 'imagen_path',
    ];

    protected function casts(): array
    {
        return [
            'precio' => 'decimal:2',
            'costo' => 'decimal:2',
            'existencia' => 'integer',
            'existencia_minima' => 'integer',
            'controla_inventario' => 'boolean',
            'activo' => 'boolean',
        ];
    }

    /**
     * @return BelongsTo<CategoriaProducto, $this>
     */
    public function categoria(): BelongsTo
    {
        return $this->belongsTo(CategoriaProducto::class, 'categoria_producto_id');
    }

    /**
     * @return HasMany<MovimientoInventario, $this>
     */
    public function movimientos(): HasMany
    {
        return $this->hasMany(MovimientoInventario::class);
    }

    public function contenidoQr(): string
    {
        return self::PREFIJO_QR.$this->codigo;
    }

    public function stockBajo(): bool
    {
        return $this->controla_inventario && $this->existencia <= $this->existencia_minima;
    }
}
