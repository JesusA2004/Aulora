<?php

namespace App\Http\Requests\Escolar\Concerns;

/**
 * Mensajes de validación en español (la app no trae traducciones de
 * Laravel). Cada request define sus nombres de campo en attributes().
 */
trait MensajesEnEspanol
{
    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return $this->mensajesBase();
    }

    /**
     * @return array<string, string>
     */
    protected function mensajesBase(): array
    {
        return [
            'required' => 'Captura :attribute.',
            'required_if' => 'Captura :attribute.',
            'required_unless' => 'Captura :attribute.',
            'string' => ':attribute debe ser texto.',
            'max.string' => ':attribute admite como máximo :max caracteres.',
            'max.numeric' => ':attribute no puede ser mayor que :max.',
            'max.array' => 'Elige como máximo :max elementos en :attribute.',
            'min.numeric' => ':attribute debe ser al menos :min.',
            'min.array' => 'Elige al menos :min elementos en :attribute.',
            'size.string' => ':attribute debe tener :size caracteres.',
            'digits' => ':attribute debe tener :digits dígitos.',
            'integer' => ':attribute debe ser un número entero.',
            'numeric' => ':attribute debe ser un número.',
            'boolean' => ':attribute no es válido.',
            'array' => ':attribute no es válido.',
            'date' => ':attribute no es una fecha válida.',
            'date_format' => ':attribute debe tener el formato AAAA-MM-DD.',
            'before' => ':attribute debe ser anterior a :date.',
            'before_or_equal' => ':attribute no puede ser posterior a :date.',
            'after' => ':attribute debe ser posterior a la fecha de inicio.',
            'after_or_equal' => ':attribute no puede ser anterior a :date.',
            'email' => ':attribute no es un correo válido.',
            'exists' => ':attribute no existe en tu institución.',
            'unique' => 'Ya hay un registro con ese :attribute.',
            'in' => 'Elige una opción válida de :attribute.',
            'enum' => 'Elige una opción válida de :attribute.',
            'regex' => ':attribute no tiene un formato válido.',
            'distinct' => ':attribute tiene valores repetidos.',
            'different' => ':attribute debe ser distinto de :other.',
        ];
    }
}
