<?php

namespace App\Models;

use App\Enums\EstadoVenta;
use App\Models\Concerns\PerteneceAInstitucion;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * Venta de inventario en caja. Ingreso separado de colegiaturas (pagos).
 *
 * @property int $id
 * @property int $institucion_id
 * @property int $turno_caja_id
 * @property string $folio
 * @property int|null $alumno_id
 * @property string|null $cliente_nombre
 * @property string $subtotal
 * @property string $descuento
 * @property string $total
 * @property EstadoVenta $estado
 * @property string $clave_idempotencia
 * @property int|null $user_id
 * @property Carbon $vendida_en
 * @property Carbon|null $cancelada_en
 * @property int|null $cancelada_por
 * @property string|null $motivo_cancelacion
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read TurnoCaja $turno
 * @property-read Alumno|null $alumno
 * @property-read User|null $usuario
 */
class Venta extends Model
{
    use PerteneceAInstitucion;

    protected $fillable = [
        'turno_caja_id', 'folio', 'alumno_id', 'cliente_nombre', 'subtotal', 'descuento', 'total', 'estado',
        'clave_idempotencia', 'user_id', 'vendida_en', 'cancelada_en', 'cancelada_por', 'motivo_cancelacion',
    ];

    protected function casts(): array
    {
        return [
            'estado' => EstadoVenta::class,
            'subtotal' => 'decimal:2',
            'descuento' => 'decimal:2',
            'total' => 'decimal:2',
            'vendida_en' => 'datetime',
            'cancelada_en' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<TurnoCaja, $this>
     */
    public function turno(): BelongsTo
    {
        return $this->belongsTo(TurnoCaja::class, 'turno_caja_id');
    }

    /**
     * @return BelongsTo<Alumno, $this>
     */
    public function alumno(): BelongsTo
    {
        return $this->belongsTo(Alumno::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /**
     * @return HasMany<DetalleVenta, $this>
     */
    public function detalles(): HasMany
    {
        return $this->hasMany(DetalleVenta::class);
    }

    /**
     * @return HasMany<PagoVenta, $this>
     */
    public function pagos(): HasMany
    {
        return $this->hasMany(PagoVenta::class);
    }

    public function cancelada(): bool
    {
        return $this->estado === EstadoVenta::Cancelada;
    }

    public function cliente(): ?string
    {
        return $this->alumno?->nombreCompleto() ?? $this->cliente_nombre;
    }
}
