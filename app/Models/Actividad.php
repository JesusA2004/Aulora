<?php

namespace App\Models;

use App\Support\Tenancy\InstitucionActual;
use Illuminate\Database\Eloquent\Builder;
use Spatie\Activitylog\Models\Activity;

/**
 * Bitácora de auditoría aislada por institución. Las acciones de la
 * plataforma quedan con institucion_id null.
 *
 * @property int|null $institucion_id
 */
class Actividad extends Activity
{
    protected static function booted(): void
    {
        static::creating(function (self $actividad): void {
            $actividad->institucion_id ??= app(InstitucionActual::class)->id();
        });

        static::addGlobalScope('institucion', function (Builder $query): void {
            $contexto = app(InstitucionActual::class);

            if (! $contexto->aislamientoDesactivado()) {
                $query->where('institucion_id', $contexto->id());
            }
        });
    }
}
