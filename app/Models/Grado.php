<?php

namespace App\Models;

use App\Enums\NivelEducativo;
use App\Models\Concerns\PerteneceAInstitucion;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $institucion_id
 * @property int $plantel_id
 * @property NivelEducativo $nivel
 * @property string $nombre
 * @property int $orden
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Plantel $plantel
 */
class Grado extends Model
{
    use HasFactory, PerteneceAInstitucion;

    protected $fillable = ['plantel_id', 'nivel', 'nombre', 'orden'];

    protected function casts(): array
    {
        return ['nivel' => NivelEducativo::class];
    }

    /**
     * @return BelongsTo<Plantel, $this>
     */
    public function plantel(): BelongsTo
    {
        return $this->belongsTo(Plantel::class);
    }

    /**
     * @return HasMany<Grupo, $this>
     */
    public function grupos(): HasMany
    {
        return $this->hasMany(Grupo::class);
    }

    public function nombreCompleto(): string
    {
        return sprintf('%s de %s', $this->nombre, mb_strtolower($this->nivel->etiqueta()));
    }
}
