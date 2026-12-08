<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * Prospecto comercial capturado en la página pública.
 *
 * @property int $id
 * @property string $nombre
 * @property string $correo
 * @property string|null $telefono
 * @property string $institucion
 * @property string|null $cargo
 * @property string|null $numero_alumnos
 * @property string|null $mensaje
 * @property string $estado
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class SolicitudDemo extends Model
{
    protected $table = 'solicitudes_demo';

    protected $fillable = ['nombre', 'correo', 'telefono', 'institucion', 'cargo', 'numero_alumnos', 'mensaje', 'estado'];
}
