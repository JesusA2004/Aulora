<?php

namespace App\Http\Requests\Escolar;

use App\Http\Requests\Escolar\Concerns\MensajesEnEspanol;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class BajaAlumnoRequest extends FormRequest
{
    use MensajesEnEspanol;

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
            'tipo' => ['required', Rule::in(['baja', 'baja_temporal'])],
            'fecha' => ['required', 'date_format:Y-m-d'],
            'motivo' => ['required', 'string', 'min:3', 'max:300'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['tipo' => 'el tipo de baja', 'fecha' => 'la fecha de baja', 'motivo' => 'el motivo'];
    }
}
