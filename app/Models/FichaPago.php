<?php

namespace App\Models;

use App\Models\Concerns\PerteneceAInstitucion;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * Ficha impresa de un cargo. Su QR codifica `AUL:F:{token}`: aleatorio, sin
 * ids secuenciales ni datos personales. Un token solo se resuelve dentro de
 * la institución activa.
 *
 * @property int $id
 * @property int $institucion_id
 * @property int $cargo_id
 * @property string $token
 * @property Carbon $emitida_en
 * @property Carbon|null $usada_en
 * @property-read Cargo $cargo
 */
class FichaPago extends Model
{
    use PerteneceAInstitucion;

    public const PREFIJO_QR = 'AUL:F:';

    protected $table = 'fichas_pago';

    protected $fillable = ['cargo_id', 'token', 'emitida_en', 'usada_en'];

    protected function casts(): array
    {
        return ['emitida_en' => 'datetime', 'usada_en' => 'datetime'];
    }

    /**
     * @return BelongsTo<Cargo, $this>
     */
    public function cargo(): BelongsTo
    {
        return $this->belongsTo(Cargo::class);
    }

    public static function para(Cargo $cargo): self
    {
        return static::query()->firstOrCreate(
            ['cargo_id' => $cargo->id],
            ['token' => Str::lower(Str::random(32)), 'emitida_en' => now()],
        );
    }

    public function contenidoQr(): string
    {
        return self::PREFIJO_QR.$this->token;
    }

    /**
     * Folio legible impreso en la ficha (no revela el token completo).
     */
    public function folio(): string
    {
        return 'FP-'.Str::upper(substr($this->token, 0, 8));
    }
}
