<?php

namespace App\Models\Concerns;

use App\Models\Institucion;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use LogicException;

/**
 * Aislamiento por institución para cualquier modelo con `institucion_id`.
 *
 * - Toda consulta se limita a la institución activa (también el route model
 *   binding: un id de otra institución responde 404).
 * - Sin institución activa no se devuelve ningún registro.
 * - Al crear, `institucion_id` se toma de la institución activa y no se puede
 *   cambiar después.
 *
 * @mixin Model
 */
trait PerteneceAInstitucion
{
    public static function bootPerteneceAInstitucion(): void
    {
        static::addGlobalScope('institucion', function (Builder $query): void {
            $contexto = app(InstitucionActual::class);

            if ($contexto->aislamientoDesactivado()) {
                return;
            }

            $id = $contexto->id();
            $columna = $query->getModel()->qualifyColumn('institucion_id');

            $id === null ? $query->whereRaw('1 = 0') : $query->where($columna, $id);
        });

        static::creating(function (Model $modelo): void {
            $id = app(InstitucionActual::class)->id();

            if ($modelo->getAttribute('institucion_id') === null) {
                $modelo->setAttribute('institucion_id', $id ?? throw new LogicException(sprintf('No se puede crear %s sin una institución activa.', class_basename($modelo))));
            }

            if ($id !== null && (int) $modelo->getAttribute('institucion_id') !== $id) {
                throw new LogicException('No se pueden crear registros para otra institución.');
            }
        });

        static::updating(function (Model $modelo): void {
            if ($modelo->isDirty('institucion_id')) {
                throw new LogicException('La institución de un registro no se puede cambiar.');
            }
        });
    }

    /**
     * @return BelongsTo<Institucion, $this>
     */
    public function institucion(): BelongsTo
    {
        return $this->belongsTo(Institucion::class);
    }
}
