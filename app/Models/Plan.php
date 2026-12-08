<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $clave
 * @property string $nombre
 * @property string|null $descripcion
 * @property string|null $precio_mensual
 * @property int|null $limite_alumnos
 * @property int|null $limite_usuarios
 * @property int|null $limite_planteles
 * @property list<string> $modulos
 * @property bool $activo
 * @property int $orden
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class Plan extends Model
{
    protected $table = 'planes';

    protected $fillable = ['clave', 'nombre', 'descripcion', 'precio_mensual', 'limite_alumnos', 'limite_usuarios', 'limite_planteles', 'modulos', 'activo', 'orden'];

    protected function casts(): array
    {
        return [
            'precio_mensual' => 'decimal:2',
            'modulos' => 'array',
            'activo' => 'boolean',
        ];
    }

    /**
     * @return HasMany<Institucion, $this>
     */
    public function instituciones(): HasMany
    {
        return $this->hasMany(Institucion::class);
    }
}
