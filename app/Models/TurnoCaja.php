<?php

namespace App\Models;

use App\Enums\EstadoTurnoCaja;
use App\Models\Concerns\PerteneceAInstitucion;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * Turno de caja de un usuario: de la apertura (fondo inicial) al corte.
 *
 * @property int $id
 * @property int $institucion_id
 * @property int $user_id
 * @property Carbon $abierto_en
 * @property string $fondo_inicial
 * @property Carbon|null $cerrado_en
 * @property int|null $cerrado_por
 * @property string|null $efectivo_contado
 * @property array<string, string>|null $esperado_por_metodo
 * @property string|null $diferencia
 * @property string|null $notas
 * @property EstadoTurnoCaja $estado
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read User $usuario
 */
class TurnoCaja extends Model
{
    use PerteneceAInstitucion;

    protected $table = 'turnos_caja';

    protected $fillable = [
        'user_id', 'abierto_en', 'fondo_inicial', 'cerrado_en', 'cerrado_por', 'efectivo_contado', 'esperado_por_metodo',
        'diferencia', 'notas', 'estado',
    ];

    protected function casts(): array
    {
        return [
            'estado' => EstadoTurnoCaja::class,
            'abierto_en' => 'datetime',
            'cerrado_en' => 'datetime',
            'fondo_inicial' => 'decimal:2',
            'efectivo_contado' => 'decimal:2',
            'diferencia' => 'decimal:2',
            'esperado_por_metodo' => 'array',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /**
     * @return HasMany<Venta, $this>
     */
    public function ventas(): HasMany
    {
        return $this->hasMany(Venta::class);
    }

    /**
     * @return HasMany<CobroCaja, $this>
     */
    public function cobros(): HasMany
    {
        return $this->hasMany(CobroCaja::class);
    }

    public function abierto(): bool
    {
        return $this->estado === EstadoTurnoCaja::Abierto;
    }

    /**
     * Turno abierto del usuario en la institución activa.
     */
    public static function abiertoDe(User $usuario): ?self
    {
        return static::query()->where('user_id', $usuario->id)->where('estado', EstadoTurnoCaja::Abierto->value)->latest('id')->first();
    }
}
