<?php

namespace App\Models;

use App\Models\Concerns\PerteneceAInstitucion;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * Documento de un expediente (alumno o empleado). El archivo está en el disco
 * privado y solo se entrega por una ruta que verifica institución y permiso.
 *
 * @property int $id
 * @property int $institucion_id
 * @property string $documentable_type
 * @property int $documentable_id
 * @property int|null $tipo_documento_id
 * @property string $nombre
 * @property string $ruta
 * @property string $mime
 * @property int $tamano
 * @property string $hash
 * @property string $origen
 * @property string $estado
 * @property string|null $observaciones
 * @property Carbon|null $vence_en
 * @property int|null $subido_por
 * @property int|null $revisado_por
 * @property Carbon|null $revisado_en
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read TipoDocumento|null $tipo
 * @property-read Alumno|Empleado $documentable
 */
class Documento extends Model
{
    use PerteneceAInstitucion, SoftDeletes;

    protected $fillable = [
        'tipo_documento_id', 'nombre', 'ruta', 'mime', 'tamano', 'hash', 'origen', 'estado', 'observaciones', 'vence_en',
        'subido_por', 'revisado_por', 'revisado_en',
    ];

    protected function casts(): array
    {
        return ['vence_en' => 'date', 'revisado_en' => 'datetime'];
    }

    /**
     * @return MorphTo<Model, $this>
     */
    public function documentable(): MorphTo
    {
        return $this->morphTo();
    }

    /**
     * @return BelongsTo<TipoDocumento, $this>
     */
    public function tipo(): BelongsTo
    {
        return $this->belongsTo(TipoDocumento::class, 'tipo_documento_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function subidoPor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'subido_por');
    }
}
