<?php

namespace App\Http\Requests\Administracion;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;

/**
 * Identidad de la institución que la propia dirección puede mantener.
 */
class ActualizarInstitucionRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        $this->merge([
            'rfc' => is_string($this->input('rfc')) ? (Str::upper(trim($this->input('rfc'))) ?: null) : null,
            'telefono' => is_string($this->input('telefono')) ? (preg_replace('/\D/', '', $this->input('telefono')) ?: null) : null,
            'color_primario' => is_string($this->input('color_primario')) ? Str::upper($this->input('color_primario')) : $this->input('color_primario'),
            'color_acento' => is_string($this->input('color_acento')) ? Str::upper($this->input('color_acento')) : $this->input('color_acento'),
        ]);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'nombre' => ['required', 'string', 'max:160'],
            'nombre_corto' => ['required', 'string', 'max:60'],
            'razon_social' => ['nullable', 'string', 'max:200'],
            'rfc' => ['nullable', 'string', 'regex:/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/u'],
            'correo_contacto' => ['nullable', 'email', 'max:160'],
            'telefono' => ['nullable', 'digits:10'],
            'color_primario' => ['required', 'regex:/^#[0-9A-F]{6}$/'],
            'color_acento' => ['required', 'regex:/^#[0-9A-F]{6}$/'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'rfc.regex' => 'El RFC no tiene un formato válido (12 o 13 caracteres, p. ej. EVA0908153K1).',
            'color_primario.regex' => 'Elige un color en formato hexadecimal (#193F35).',
            'color_acento.regex' => 'Elige un color en formato hexadecimal (#D7A76B).',
            'telefono.digits' => 'El teléfono debe tener 10 dígitos.',
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['nombre_corto' => 'nombre corto', 'razon_social' => 'razón social', 'correo_contacto' => 'correo de contacto', 'telefono' => 'teléfono'];
    }
}
