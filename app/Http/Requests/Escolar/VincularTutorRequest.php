<?php

namespace App\Http\Requests\Escolar;

use App\Http\Requests\Escolar\Concerns\MensajesEnEspanol;
use App\Http\Requests\Escolar\Concerns\ReglasDeInstitucion;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class VincularTutorRequest extends FormRequest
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
            'modo' => ['required', Rule::in(['existente', 'nuevo'])],
            ...GuardarAlumnoRequest::reglasTutor($this),
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return GuardarAlumnoRequest::nombresDeCampos('');
    }
}
