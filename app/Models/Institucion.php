<?php

namespace App\Models;

use App\Enums\EstadoInstitucion;
use App\Enums\EstadoSuscripcion;
use App\Enums\Modulo;
use Database\Factories\InstitucionFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * Tenant: un colegio cliente de la plataforma.
 *
 * @property int $id
 * @property int|null $plan_id
 * @property string $nombre
 * @property string $nombre_corto
 * @property string $slug
 * @property string|null $razon_social
 * @property string|null $rfc
 * @property string|null $correo_contacto
 * @property string|null $telefono
 * @property string|null $dominio
 * @property EstadoInstitucion $estado
 * @property Carbon|null $prueba_hasta
 * @property Carbon|null $vigente_hasta Último día cubierto por pagos de suscripción (solo plataforma).
 * @property string $color_primario
 * @property string $color_acento
 * @property string|null $logo_path
 * @property int|null $limite_alumnos
 * @property int|null $limite_usuarios
 * @property int|null $limite_planteles
 * @property list<string>|null $modulos
 * @property Carbon|null $suspendida_en
 * @property string|null $motivo_suspension
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Plan|null $plan
 * @property-read Collection<int, PagoSuscripcion> $pagosSuscripcion
 */
class Institucion extends Model
{
    /** @use HasFactory<InstitucionFactory> */
    use HasFactory, SoftDeletes;

    protected $table = 'instituciones';

    protected $fillable = [
        'plan_id', 'nombre', 'nombre_corto', 'slug', 'razon_social', 'rfc', 'correo_contacto', 'telefono', 'dominio',
        'estado', 'prueba_hasta', 'color_primario', 'color_acento', 'logo_path', 'limite_alumnos', 'limite_usuarios',
        'limite_planteles', 'modulos', 'suspendida_en', 'motivo_suspension',
    ];

    protected function casts(): array
    {
        return [
            'estado' => EstadoInstitucion::class,
            'prueba_hasta' => 'date',
            'vigente_hasta' => 'date',
            'modulos' => 'array',
            'suspendida_en' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Plan, $this>
     */
    public function plan(): BelongsTo
    {
        return $this->belongsTo(Plan::class);
    }

    /**
     * @return HasMany<User, $this>
     */
    public function usuarios(): HasMany
    {
        return $this->hasMany(User::class);
    }

    /**
     * @return HasMany<PagoSuscripcion, $this>
     */
    public function pagosSuscripcion(): HasMany
    {
        return $this->hasMany(PagoSuscripcion::class);
    }

    public function estadoSuscripcion(): EstadoSuscripcion
    {
        return EstadoSuscripcion::para($this->vigente_hasta);
    }

    /**
     * Filtra por estado de la suscripción (al corriente, por vencer, vencida, sin pagos).
     *
     * @param  Builder<Institucion>  $query
     */
    public function scopeConSuscripcion(Builder $query, EstadoSuscripcion $estado): void
    {
        $hoy = today()->toDateString();
        $limite = today()->addDays(EstadoSuscripcion::DIAS_AVISO)->toDateString();

        match ($estado) {
            EstadoSuscripcion::SinPagos => $query->whereNull('vigente_hasta'),
            EstadoSuscripcion::Vencida => $query->whereDate('vigente_hasta', '<', $hoy),
            EstadoSuscripcion::PorVencer => $query->whereDate('vigente_hasta', '>=', $hoy)->whereDate('vigente_hasta', '<=', $limite),
            EstadoSuscripcion::AlCorriente => $query->whereDate('vigente_hasta', '>', $limite),
        };
    }

    public function puedeOperar(): bool
    {
        return in_array($this->estado, [EstadoInstitucion::Activa, EstadoInstitucion::Prueba], true);
    }

    /**
     * Módulos activos: los propios de la institución o, si no tiene, los del plan.
     *
     * @return list<string>
     */
    public function modulosActivos(): array
    {
        return array_values($this->modulos ?? $this->plan->modulos ?? []);
    }

    public function tieneModulo(Modulo $modulo): bool
    {
        return in_array($modulo->value, $this->modulosActivos(), true);
    }

    public function limite(string $recurso): ?int
    {
        $propio = $this->getAttribute('limite_'.$recurso);

        return $propio !== null ? (int) $propio : $this->plan?->getAttribute('limite_'.$recurso);
    }

    public function logoUrl(): ?string
    {
        return $this->logo_path !== null ? route('institucion.logo', ['institucion' => $this->slug, 'v' => $this->updated_at?->timestamp]) : null;
    }
}
