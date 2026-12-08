<?php

namespace App\Models;

use App\Enums\EstadoInscripcion;
use App\Enums\Turno;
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
 * @property int $ciclo_escolar_id
 * @property int $grado_id
 * @property string $nombre
 * @property Turno $turno
 * @property int $cupo
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Plantel $plantel
 * @property-read Grado $grado
 * @property-read CicloEscolar $cicloEscolar
 */
class Grupo extends Model
{
    use HasFactory, PerteneceAInstitucion;

    protected $fillable = ['plantel_id', 'ciclo_escolar_id', 'grado_id', 'nombre', 'turno', 'cupo'];

    protected function casts(): array
    {
        return ['turno' => Turno::class];
    }

    /**
     * @return BelongsTo<Plantel, $this>
     */
    public function plantel(): BelongsTo
    {
        return $this->belongsTo(Plantel::class);
    }

    /**
     * @return BelongsTo<Grado, $this>
     */
    public function grado(): BelongsTo
    {
        return $this->belongsTo(Grado::class);
    }

    /**
     * @return BelongsTo<CicloEscolar, $this>
     */
    public function cicloEscolar(): BelongsTo
    {
        return $this->belongsTo(CicloEscolar::class);
    }

    /**
     * @return HasMany<Inscripcion, $this>
     */
    public function inscripciones(): HasMany
    {
        return $this->hasMany(Inscripcion::class);
    }

    /**
     * @return HasMany<Inscripcion, $this>
     */
    public function inscripcionesActivas(): HasMany
    {
        return $this->inscripciones()->where('estado', EstadoInscripcion::Activa->value);
    }

    public function etiqueta(): string
    {
        return sprintf('%s %s', $this->grado->nombre, $this->nombre);
    }
}
