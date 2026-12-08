<?php

namespace App\Http\Requests\Finanzas;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Cancelación de pagos o cargos: el permiso lo exige la ruta; aquí el motivo.
 */
class CancelarConMotivoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return ['motivo' => ['required', 'string', 'min:5', 'max:300']];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'motivo.required' => 'Escribe el motivo de la cancelación.',
            'motivo.min' => 'Describe el motivo con un poco más de detalle.',
        ];
    }
}
