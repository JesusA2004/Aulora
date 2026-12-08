<?php

namespace App\Models;

use App\Models\Concerns\PerteneceAInstitucion;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * Personal docente, administrativo, directivo o de apoyo.
 *
 * @property int $id
 * @property int $institucion_id
 * @property int|null $plantel_id
 * @property int|null $user_id
 * @property string $numero_empleado
 * @property string $nombre
 * @property string $apellido_paterno
 * @property string|null $apellido_materno
 * @property string $tipo
 * @property string|null $puesto
 * @property string|null $curp
 * @property string|null $rfc
 * @property string|null $nss
 * @property string|null $correo
 * @property string|null $telefono
 * @property Carbon|null $fecha_ingreso
 * @property Carbon|null $fecha_baja
 * @property string $estatus
 * @property string|null $notas
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Plantel|null $plantel
 */
class Empleado extends Model
{
    use PerteneceAInstitucion, SoftDeletes;

    protected $fillable = [
        'plantel_id', 'user_id', 'numero_empleado', 'nombre', 'apellido_paterno', 'apellido_materno', 'tipo', 'puesto',
        'curp', 'rfc', 'nss', 'correo', 'telefono', 'fecha_ingreso', 'fecha_baja', 'estatus', 'notas',
    ];

    protected function casts(): array
    {
        return ['fecha_ingreso' => 'date', 'fecha_baja' => 'date'];
    }

    /**
     * @return BelongsTo<Plantel, $this>
     */
    public function plantel(): BelongsTo
    {
        return $this->belongsTo(Plantel::class);
    }

    /**
     * @return MorphMany<Documento, $this>
     */
    public function documentos(): MorphMany
    {
        return $this->morphMany(Documento::class, 'documentable');
    }

    public function nombreCompleto(): string
    {
        return trim(sprintf('%s %s %s', $this->nombre, $this->apellido_paterno, $this->apellido_materno ?? ''));
    }
}
