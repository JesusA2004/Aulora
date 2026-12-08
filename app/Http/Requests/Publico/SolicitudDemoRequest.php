<?php

namespace App\Http\Requests\Publico;

use Illuminate\Foundation\Http\FormRequest;

class SolicitudDemoRequest extends FormRequest
{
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
            'nombre' => ['required', 'string', 'max:120'],
            'correo' => ['required', 'email', 'max:160'],
            'telefono' => ['nullable', 'string', 'max:20'],
            'institucion' => ['required', 'string', 'max:160'],
            'cargo' => ['nullable', 'string', 'max:80'],
            'numero_alumnos' => ['nullable', 'string', 'in:menos_200,200_500,500_1000,mas_1000'],
            'mensaje' => ['nullable', 'string', 'max:2000'],
            // Campo trampa para bots: debe llegar vacío.
            'sitio_web' => ['prohibited'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'nombre.required' => 'Escribe tu nombre.',
            'correo.required' => 'Escribe un correo para contactarte.',
            'correo.email' => 'Revisa el correo: no parece válido.',
            'institucion.required' => 'Escribe el nombre de tu institución.',
        ];
    }
}
