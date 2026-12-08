<?php

namespace App\Models;

use App\Enums\EstadoCargo;
use App\Models\Concerns\PerteneceAInstitucion;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * Adeudo de un alumno. Saldo = monto - descuento + recargo - pagado.
 *
 * @property int $id
 * @property int $institucion_id
 * @property int $alumno_id
 * @property int $concepto_cobro_id
 * @property int|null $ciclo_escolar_id
 * @property string $descripcion
 * @property string|null $periodo
 * @property string $monto
 * @property string $descuento
 * @property string $recargo
 * @property string $pagado
 * @property Carbon $vence_en
 * @property EstadoCargo $estado
 * @property Carbon|null $cancelado_en
 * @property string|null $motivo_cancelacion
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Alumno $alumno
 * @property-read ConceptoCobro $concepto
 */
class Cargo extends Model
{
    use PerteneceAInstitucion;

    protected $fillable = [
        'alumno_id', 'concepto_cobro_id', 'ciclo_escolar_id', 'descripcion', 'periodo', 'monto', 'descuento', 'recargo',
        'pagado', 'vence_en', 'estado', 'cancelado_en', 'motivo_cancelacion',
    ];

    protected function casts(): array
    {
        return [
            'estado' => EstadoCargo::class,
            'monto' => 'decimal:2',
            'descuento' => 'decimal:2',
            'recargo' => 'decimal:2',
            'pagado' => 'decimal:2',
            'vence_en' => 'date',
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
     * @return BelongsTo<ConceptoCobro, $this>
     */
    public function concepto(): BelongsTo
    {
        return $this->belongsTo(ConceptoCobro::class, 'concepto_cobro_id');
    }

    /**
     * @return HasMany<AplicacionPago, $this>
     */
    public function aplicaciones(): HasMany
    {
        return $this->hasMany(AplicacionPago::class);
    }

    public function total(): string
    {
        return bcadd(bcsub((string) $this->monto, (string) $this->descuento, 2), (string) $this->recargo, 2);
    }

    public function saldo(): string
    {
        return bcsub($this->total(), (string) $this->pagado, 2);
    }
}
