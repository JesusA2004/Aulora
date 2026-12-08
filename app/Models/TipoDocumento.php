<?php

namespace App\Models;

use App\Models\Concerns\PerteneceAInstitucion;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $institucion_id
 * @property string $aplica_a
 * @property string $nombre
 * @property string|null $descripcion
 * @property bool $obligatorio
 * @property bool $requiere_vigencia
 * @property bool $activo
 * @property int $orden
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class TipoDocumento extends Model
{
    use PerteneceAInstitucion;

    protected $table = 'tipos_documento';

    protected $fillable = ['aplica_a', 'nombre', 'descripcion', 'obligatorio', 'requiere_vigencia', 'activo', 'orden'];

    protected function casts(): array
    {
        return ['obligatorio' => 'boolean', 'requiere_vigencia' => 'boolean', 'activo' => 'boolean'];
    }
}
