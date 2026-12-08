<?php

namespace App\Http\Requests\Escolar;

use App\Http\Requests\Escolar\Concerns\MensajesEnEspanol;
use Illuminate\Foundation\Http\FormRequest;

class ActualizarTutorRequest extends FormRequest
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
        $reglas = [
            'nombre' => ['required', 'string', 'max:100'],
            'apellidos' => ['nullable', 'string', 'max:160'],
            'correo' => ['nullable', 'email', 'max:160'],
            'ocupacion' => ['nullable', 'string', 'max:100'],
            'telefono' => ['nullable', 'digits:10'],
            'rfc' => ['nullable', 'string', 'max:13'],
        ];

        // Sin permiso de datos sensibles el teléfono y el RFC llegan enmascarados: no se tocan.
        if (! $this->user()?->can('alumnos.datos_sensibles')) {
            unset($reglas['telefono'], $reglas['rfc']);
        }

        return $reglas;
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return GuardarAlumnoRequest::nombresDeCampos('');
    }
}
