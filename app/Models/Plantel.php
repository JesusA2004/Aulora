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
 * @property string|null $clave_ct
 * @property list<string> $niveles
 * @property string|null $direccion
 * @property string|null $telefono
 * @property bool $activo
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class Plantel extends Model
{
    use HasFactory, PerteneceAInstitucion;

    protected $table = 'planteles';

    protected $fillable = ['nombre', 'clave_ct', 'niveles', 'direccion', 'telefono', 'activo'];

    protected function casts(): array
    {
        return ['niveles' => 'array', 'activo' => 'boolean'];
    }

    /**
     * @return HasMany<Grado, $this>
     */
    public function grados(): HasMany
    {
        return $this->hasMany(Grado::class)->orderBy('orden');
    }

    /**
     * @return HasMany<Alumno, $this>
     */
    public function alumnos(): HasMany
    {
        return $this->hasMany(Alumno::class);
    }
}
