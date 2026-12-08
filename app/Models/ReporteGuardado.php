<?php

namespace App\Models;

use App\Models\Concerns\PerteneceAInstitucion;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Definición de un reporte configurable. No guarda datos: al ejecutarse vuelve
 * a leerlos y a revisar los permisos del usuario que lo corre.
 *
 * @property int $id
 * @property int $institucion_id
 * @property int $user_id
 * @property string $nombre
 * @property string $fuente
 * @property array<string, mixed> $definicion
 * @property bool $compartido
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read User $usuario
 */
class ReporteGuardado extends Model
{
    use PerteneceAInstitucion;

    protected $table = 'reportes_guardados';

    protected $fillable = ['user_id', 'nombre', 'fuente', 'definicion', 'compartido'];

    protected function casts(): array
    {
        return ['definicion' => 'array', 'compartido' => 'boolean'];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
