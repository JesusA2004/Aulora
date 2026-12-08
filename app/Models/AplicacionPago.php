<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Parte de un pago aplicada a un cargo. Se aísla a través de pago y cargo.
 *
 * @property int $id
 * @property int $pago_id
 * @property int $cargo_id
 * @property string $monto
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Pago $pago
 * @property-read Cargo $cargo
 */
class AplicacionPago extends Model
{
    protected $table = 'aplicaciones_pago';

    protected $fillable = ['pago_id', 'cargo_id', 'monto'];

    protected function casts(): array
    {
        return ['monto' => 'decimal:2'];
    }

    /**
     * @return BelongsTo<Pago, $this>
     */
    public function pago(): BelongsTo
    {
        return $this->belongsTo(Pago::class);
    }

    /**
     * @return BelongsTo<Cargo, $this>
     */
    public function cargo(): BelongsTo
    {
        return $this->belongsTo(Cargo::class);
    }
}
