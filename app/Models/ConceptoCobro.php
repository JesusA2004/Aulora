<?php

namespace App\Models;

use App\Enums\TipoConcepto;
use App\Models\Concerns\PerteneceAInstitucion;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $institucion_id
 * @property string $nombre
 * @property TipoConcepto $tipo
 * @property string $monto
 * @property bool $recurrente
 * @property string $recargo_porcentaje
 * @property int|null $dia_vencimiento
 * @property bool $activo
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class ConceptoCobro extends Model
{
    use PerteneceAInstitucion;

    protected $table = 'conceptos_cobro';

    protected $fillable = ['nombre', 'tipo', 'monto', 'recurrente', 'recargo_porcentaje', 'dia_vencimiento', 'activo'];

    protected function casts(): array
    {
        return [
            'tipo' => TipoConcepto::class,
            'monto' => 'decimal:2',
            'recargo_porcentaje' => 'decimal:2',
            'recurrente' => 'boolean',
            'activo' => 'boolean',
        ];
    }
}
