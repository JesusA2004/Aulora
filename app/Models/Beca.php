<?php

namespace App\Models;

use App\Enums\TipoBeca;
use App\Models\Concerns\PerteneceAInstitucion;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $institucion_id
 * @property int $alumno_id
 * @property int $ciclo_escolar_id
 * @property TipoBeca $tipo
 * @property string $porcentaje
 * @property string|null $observaciones
 * @property bool $activa
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Alumno $alumno
 */
class Beca extends Model
{
    use PerteneceAInstitucion;

    protected $fillable = ['alumno_id', 'ciclo_escolar_id', 'tipo', 'porcentaje', 'observaciones', 'activa'];

    protected function casts(): array
    {
        return ['tipo' => TipoBeca::class, 'porcentaje' => 'decimal:2', 'activa' => 'boolean'];
    }

    /**
     * @return BelongsTo<Alumno, $this>
     */
    public function alumno(): BelongsTo
    {
        return $this->belongsTo(Alumno::class);
    }
}
