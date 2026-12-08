<?php

namespace App\Models;

use App\Enums\MetodoPago;
use App\Models\Concerns\PerteneceAInstitucion;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $institucion_id
 * @property int $alumno_id
 * @property string $folio
 * @property string $monto
 * @property MetodoPago $metodo
 * @property string|null $referencia
 * @property Carbon $pagado_en
 * @property string $clave_idempotencia
 * @property int|null $registrado_por
 * @property Carbon|null $cancelado_en
 * @property string|null $motivo_cancelacion
 * @property int|null $cancelado_por
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Alumno $alumno
 * @property-read User|null $registrador
 */
class Pago extends Model
{
    use PerteneceAInstitucion;

    protected $fillable = [
        'alumno_id', 'folio', 'monto', 'metodo', 'referencia', 'pagado_en', 'clave_idempotencia', 'registrado_por',
        'cancelado_en', 'motivo_cancelacion', 'cancelado_por',
    ];

    protected function casts(): array
    {
        return [
            'metodo' => MetodoPago::class,
            'monto' => 'decimal:2',
            'pagado_en' => 'datetime',
            'cancelado_en' => 'datetime',
        ];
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
    public function registrador(): BelongsTo
    {
        return $this->belongsTo(User::class, 'registrado_por');
    }

    /**
     * @return HasMany<AplicacionPago, $this>
     */
    public function aplicaciones(): HasMany
    {
        return $this->hasMany(AplicacionPago::class);
    }

    public function cancelado(): bool
    {
        return $this->cancelado_en !== null;
    }
}
