<?php

namespace App\Models;

use App\Models\Concerns\PerteneceAInstitucion;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $institucion_id
 * @property string $nombre
 * @property string|null $apellidos
 * @property string|null $telefono
 * @property string|null $correo
 * @property string|null $ocupacion
 * @property string|null $rfc
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class Tutor extends Model
{
    use HasFactory, PerteneceAInstitucion;

    protected $table = 'tutores';

    protected $fillable = ['nombre', 'apellidos', 'telefono', 'correo', 'ocupacion', 'rfc'];

    /**
     * @return BelongsToMany<Alumno, $this>
     */
    public function alumnos(): BelongsToMany
    {
        return $this->belongsToMany(Alumno::class, 'alumno_tutor')
            ->withPivot(['parentesco', 'responsable_pago', 'contacto_emergencia'])
            ->withTimestamps();
    }

    public function nombreCompleto(): string
    {
        return trim(sprintf('%s %s', $this->nombre, $this->apellidos ?? ''));
    }
}
