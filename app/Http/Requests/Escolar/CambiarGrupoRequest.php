<?php

namespace App\Http\Requests\Escolar;

use App\Http\Requests\Escolar\Concerns\MensajesEnEspanol;
use App\Http\Requests\Escolar\Concerns\ReglasDeInstitucion;
use Illuminate\Foundation\Http\FormRequest;

class CambiarGrupoRequest extends FormRequest
{
    use MensajesEnEspanol, ReglasDeInstitucion;

    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'alumnos' => ['required', 'array', 'min:1', 'max:500'],
            'alumnos.*' => ['integer', 'distinct', $this->existeEnInstitucion('alumnos')->whereNull('deleted_at')],
            'grupo_id' => ['required', 'integer', $this->existeEnInstitucion('grupos')],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['alumnos' => 'los alumnos', 'alumnos.*' => 'el alumno', 'grupo_id' => 'el grupo destino'];
    }
}
