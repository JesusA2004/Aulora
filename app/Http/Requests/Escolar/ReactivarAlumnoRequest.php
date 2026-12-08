<?php

namespace App\Http\Requests\Escolar;

use App\Http\Requests\Escolar\Concerns\MensajesEnEspanol;
use App\Http\Requests\Escolar\Concerns\ReglasDeInstitucion;
use Illuminate\Foundation\Http\FormRequest;

class ReactivarAlumnoRequest extends FormRequest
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
        return ['grupo_id' => ['nullable', 'integer', $this->existeEnInstitucion('grupos')]];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['grupo_id' => 'el grupo'];
    }
}
