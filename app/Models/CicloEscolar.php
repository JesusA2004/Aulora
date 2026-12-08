<?php

namespace App\Models;

use App\Models\Concerns\PerteneceAInstitucion;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $institucion_id
 * @property string $nombre
 * @property Carbon $inicia_en
 * @property Carbon $termina_en
 * @property bool $actual
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class CicloEscolar extends Model
{
    use HasFactory, PerteneceAInstitucion;

    protected $table = 'ciclos_escolares';

    protected $fillable = ['nombre', 'inicia_en', 'termina_en', 'actual'];

    protected function casts(): array
    {
        return ['inicia_en' => 'date', 'termina_en' => 'date', 'actual' => 'boolean'];
    }

    /**
     * Ciclo marcado como actual en la institución activa.
     */
    public static function actual(): ?self
    {
        return static::query()->where('actual', true)->first();
    }

    /**
     * @return HasMany<Grupo, $this>
     */
    public function grupos(): HasMany
    {
        return $this->hasMany(Grupo::class);
    }

    /**
     * @return HasMany<Inscripcion, $this>
     */
    public function inscripciones(): HasMany
    {
        return $this->hasMany(Inscripcion::class);
    }
}
