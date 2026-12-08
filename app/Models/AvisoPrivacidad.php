<?php

namespace App\Models;

use App\Models\Concerns\PerteneceAInstitucion;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * Aviso de privacidad versionado de la institución. Un consentimiento firmado
 * queda ligado a la versión exacta que se aceptó.
 *
 * @property int $id
 * @property int $institucion_id
 * @property string $version
 * @property string $titulo
 * @property string $contenido
 * @property bool $vigente
 * @property Carbon|null $publicado_en
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class AvisoPrivacidad extends Model
{
    use PerteneceAInstitucion;

    protected $table = 'avisos_privacidad';

    protected $fillable = ['version', 'titulo', 'contenido', 'vigente', 'publicado_en'];

    protected function casts(): array
    {
        return ['vigente' => 'boolean', 'publicado_en' => 'datetime'];
    }

    public static function vigente(): ?self
    {
        return static::query()->where('vigente', true)->latest('publicado_en')->first();
    }
}
