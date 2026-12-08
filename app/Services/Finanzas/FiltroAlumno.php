<?php

namespace App\Services\Finanzas;

use Illuminate\Database\Eloquent\Builder;

/**
 * Búsqueda de alumnos por nombre, apellidos o matrícula, portable entre
 * motores: cada palabra debe aparecer en alguno de los campos.
 */
final class FiltroAlumno
{
    /**
     * @template TModel of \Illuminate\Database\Eloquent\Model
     *
     * @param  Builder<TModel>  $consulta  Consulta sobre la tabla `alumnos`.
     * @return Builder<TModel>
     */
    public static function aplicar(Builder $consulta, string $texto): Builder
    {
        $palabras = array_slice(array_filter(preg_split('/\s+/', trim($texto)) ?: []), 0, 5);

        foreach ($palabras as $palabra) {
            $patron = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\%', '\_'], $palabra).'%';
            $consulta->where(function (Builder $q) use ($patron): void {
                $q->where('alumnos.nombre', 'like', $patron)
                    ->orWhere('alumnos.apellido_paterno', 'like', $patron)
                    ->orWhere('alumnos.apellido_materno', 'like', $patron)
                    ->orWhere('alumnos.matricula', 'like', $patron);
            });
        }

        return $consulta;
    }
}
