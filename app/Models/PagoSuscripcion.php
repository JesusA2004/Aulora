<?php

namespace App\Models;

use App\Enums\MetodoPago;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Pago de la suscripción de una institución a la plataforma, registrado a
 * mano por el personal de Aulora. No pertenece al aislamiento por
 * institución: solo lo consulta la plataforma.
 *
 * @property int $id
 * @property int $institucion_id
 * @property string $monto
 * @property MetodoPago $metodo
 * @property Carbon $fecha_pago
 * @property int $meses
 * @property Carbon $periodo_inicio
 * @property Carbon $periodo_fin
 * @property string|null $referencia
 * @property string|null $notas
 * @property int|null $registrado_por
 * @property Carbon|null $cancelado_en
 * @property int|null $cancelado_por
 * @property string|null $motivo_cancelacion
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Institucion $institucion
 * @property-read User|null $registrador
 * @property-read User|null $cancelador
 */
class PagoSuscripcion extends Model
{
    protected $table = 'pagos_suscripcion';

    protected $fillable = [
        'institucion_id', 'monto', 'metodo', 'fecha_pago', 'meses', 'periodo_inicio', 'periodo_fin', 'referencia', 'notas', 'registrado_por',
    ];

    protected function casts(): array
    {
        return [
            'monto' => 'decimal:2',
            'metodo' => MetodoPago::class,
            'fecha_pago' => 'date',
            'meses' => 'integer',
            'periodo_inicio' => 'date',
            'periodo_fin' => 'date',
            'cancelado_en' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Institucion, $this>
     */
    public function institucion(): BelongsTo
    {
        return $this->belongsTo(Institucion::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function registrador(): BelongsTo
    {
        return $this->belongsTo(User::class, 'registrado_por');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function cancelador(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cancelado_por');
    }

    /**
     * @param  Builder<PagoSuscripcion>  $query
     */
    public function scopeVigentes(Builder $query): void
    {
        $query->whereNull('cancelado_en');
    }

    public function estaCancelado(): bool
    {
        return $this->cancelado_en !== null;
    }
}
