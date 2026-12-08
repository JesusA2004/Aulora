<?php

namespace App\Models;

use App\Models\Concerns\PerteneceAInstitucion;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Colegiatura (u otro cargo) cobrada en caja: liga el pago al turno.
 *
 * @property int $id
 * @property int $institucion_id
 * @property int $turno_caja_id
 * @property int $pago_id
 * @property int|null $cargo_id
 * @property string $clave_operacion
 * @property Carbon|null $created_at
 * @property-read Pago $pago
 * @property-read Cargo|null $cargo
 * @property-read TurnoCaja $turno
 */
class CobroCaja extends Model
{
    use PerteneceAInstitucion;

    protected $table = 'cobros_caja';

    protected $fillable = ['turno_caja_id', 'pago_id', 'cargo_id', 'clave_operacion'];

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

    /**
     * @return BelongsTo<TurnoCaja, $this>
     */
    public function turno(): BelongsTo
    {
        return $this->belongsTo(TurnoCaja::class, 'turno_caja_id');
    }
}
