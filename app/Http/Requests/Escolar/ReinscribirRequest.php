<?php

namespace App\Http\Requests\Escolar;

use App\Http\Requests\Escolar\Concerns\MensajesEnEspanol;
use App\Http\Requests\Escolar\Concerns\ReglasDeInstitucion;
use Illuminate\Foundation\Http\FormRequest;

class ReinscribirRequest extends FormRequest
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
            'grupo_origen_id' => ['required', 'integer', $this->existeEnInstitucion('grupos')],
            'grupo_destino_id' => ['required', 'integer', 'different:grupo_origen_id', $this->existeEnInstitucion('grupos')],
            'alumnos' => ['nullable', 'array', 'max:500'],
            'alumnos.*' => ['integer', 'distinct'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['grupo_origen_id' => 'el grupo de origen', 'grupo_destino_id' => 'el grupo destino', 'alumnos' => 'los alumnos'];
    }
}
