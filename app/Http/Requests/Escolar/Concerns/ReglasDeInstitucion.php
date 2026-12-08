<?php

namespace App\Http\Requests\Escolar\Concerns;

use App\Support\Tenancy\InstitucionActual;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Exists;
use Illuminate\Validation\Rules\Unique;

/**
 * Reglas exists/unique limitadas a la institución activa: un id de otra
 * institución no pasa la validación aunque exista en la tabla.
 */
trait ReglasDeInstitucion
{
    public function existeEnInstitucion(string $tabla, string $columna = 'id'): Exists
    {
        return Rule::exists($tabla, $columna)->where('institucion_id', app(InstitucionActual::class)->id());
    }

    public function unicoEnInstitucion(string $tabla, string $columna): Unique
    {
        return Rule::unique($tabla, $columna)->where('institucion_id', app(InstitucionActual::class)->id());
    }
}
