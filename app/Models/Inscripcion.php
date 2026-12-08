<?php

namespace App\Models;

use App\Enums\EstadoInscripcion;
use App\Enums\TipoInscripcion;
use App\Models\Concerns\PerteneceAInstitucion;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $institucion_id
 * @property int $alumno_id
 * @property int $ciclo_escolar_id
 * @property int $grupo_id
 * @property TipoInscripcion $tipo
 * @property EstadoInscripcion $estado
 * @property Carbon $fecha
 * @property Carbon|null $fecha_baja
 * @property string|null $motivo_baja
 * @property int|null $registrada_por
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Alumno $alumno
 * @property-read Grupo $grupo
 * @property-read CicloEscolar $cicloEscolar
 */
class Inscripcion extends Model
{
    use PerteneceAInstitucion;

    protected $table = 'inscripciones';

    protected $fillable = ['alumno_id', 'ciclo_escolar_id', 'grupo_id', 'tipo', 'estado', 'fecha', 'fecha_baja', 'motivo_baja', 'registrada_por'];

    protected function casts(): array
    {
        return [
            'tipo' => TipoInscripcion::class,
            'estado' => EstadoInscripcion::class,
            'fecha' => 'date',
            'fecha_baja' => 'date',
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
     * @return BelongsTo<Grupo, $this>
     */
    public function grupo(): BelongsTo
    {
        return $this->belongsTo(Grupo::class);
    }

    /**
     * @return BelongsTo<CicloEscolar, $this>
     */
    public function cicloEscolar(): BelongsTo
    {
        return $this->belongsTo(CicloEscolar::class);
    }
}
