<?php

namespace App\Models;

use App\Enums\EstadoInscripcion;
use App\Enums\EstatusAlumno;
use App\Models\Concerns\PerteneceAInstitucion;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * Datos personales de menores: acceso solo con permiso y siempre dentro de la
 * institución activa.
 *
 * @property int $id
 * @property int $institucion_id
 * @property int $plantel_id
 * @property string $matricula
 * @property string $nombre
 * @property string $apellido_paterno
 * @property string|null $apellido_materno
 * @property string|null $curp
 * @property Carbon|null $fecha_nacimiento
 * @property string|null $sexo
 * @property EstatusAlumno $estatus
 * @property Carbon|null $fecha_ingreso
 * @property Carbon|null $fecha_baja
 * @property string|null $motivo_baja
 * @property string|null $tipo_sangre
 * @property string|null $alergias
 * @property string|null $notas
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Plantel $plantel
 * @property-read Inscripcion|null $inscripcionActual
 */
class Alumno extends Model
{
    use HasFactory, PerteneceAInstitucion, SoftDeletes;

    protected $fillable = [
        'plantel_id', 'matricula', 'nombre', 'apellido_paterno', 'apellido_materno', 'curp', 'fecha_nacimiento', 'sexo',
        'estatus', 'fecha_ingreso', 'fecha_baja', 'motivo_baja', 'tipo_sangre', 'alergias', 'notas',
    ];

    protected function casts(): array
    {
        return [
            'estatus' => EstatusAlumno::class,
            'fecha_nacimiento' => 'date',
            'fecha_ingreso' => 'date',
            'fecha_baja' => 'date',
        ];
    }

    /**
     * @return BelongsTo<Plantel, $this>
     */
    public function plantel(): BelongsTo
    {
        return $this->belongsTo(Plantel::class);
    }

    /**
     * @return BelongsToMany<Tutor, $this>
     */
    public function tutores(): BelongsToMany
    {
        return $this->belongsToMany(Tutor::class, 'alumno_tutor')
            ->withPivot(['parentesco', 'responsable_pago', 'contacto_emergencia'])
            ->withTimestamps();
    }

    /**
     * @return HasMany<Inscripcion, $this>
     */
    public function inscripciones(): HasMany
    {
        return $this->hasMany(Inscripcion::class);
    }

    /**
     * Inscripción activa más reciente.
     *
     * @return HasOne<Inscripcion, $this>
     */
    public function inscripcionActual(): HasOne
    {
        return $this->hasOne(Inscripcion::class)->ofMany(['id' => 'max'], fn ($q) => $q->where('estado', EstadoInscripcion::Activa->value));
    }

    /**
     * @return HasMany<Cargo, $this>
     */
    public function cargos(): HasMany
    {
        return $this->hasMany(Cargo::class);
    }

    /**
     * @return HasMany<Pago, $this>
     */
    public function pagos(): HasMany
    {
        return $this->hasMany(Pago::class);
    }

    /**
     * @return HasMany<Beca, $this>
     */
    public function becas(): HasMany
    {
        return $this->hasMany(Beca::class);
    }

    /**
     * @return MorphMany<Documento, $this>
     */
    public function documentos(): MorphMany
    {
        return $this->morphMany(Documento::class, 'documentable');
    }

    /**
     * @return HasMany<Consentimiento, $this>
     */
    public function consentimientos(): HasMany
    {
        return $this->hasMany(Consentimiento::class);
    }

    public function nombreCompleto(): string
    {
        return trim(sprintf('%s %s %s', $this->nombre, $this->apellido_paterno, $this->apellido_materno ?? ''));
    }
}
