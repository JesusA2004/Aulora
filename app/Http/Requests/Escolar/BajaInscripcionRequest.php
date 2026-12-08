<?php

namespace App\Http\Requests\Escolar;

use App\Http\Requests\Escolar\Concerns\MensajesEnEspanol;
use Illuminate\Foundation\Http\FormRequest;

class BajaInscripcionRequest extends FormRequest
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
            'fecha' => ['required', 'date_format:Y-m-d'],
            'motivo' => ['required', 'string', 'min:3', 'max:300'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['fecha' => 'la fecha de baja', 'motivo' => 'el motivo'];
    }
}
