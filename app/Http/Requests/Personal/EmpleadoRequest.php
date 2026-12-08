<?php

namespace App\Http\Requests\Personal;

use App\Support\Tenancy\InstitucionActual;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class EmpleadoRequest extends FormRequest
{
    public const TIPOS = ['docente' => 'Docente', 'administrativo' => 'Administrativo', 'directivo' => 'Directivo', 'apoyo' => 'Apoyo'];

    public const ESTATUS = ['activo' => 'Activo', 'licencia' => 'Licencia', 'baja' => 'Baja'];

    public function authorize(): bool
    {
        return (bool) $this->user()?->can('personal.gestionar');
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'curp' => $this->filled('curp') ? mb_strtoupper(trim((string) $this->input('curp'))) : null,
            'rfc' => $this->filled('rfc') ? mb_strtoupper(trim((string) $this->input('rfc'))) : null,
            'nss' => $this->filled('nss') ? preg_replace('/\D/', '', (string) $this->input('nss')) : null,
            'telefono' => $this->filled('telefono') ? preg_replace('/\D/', '', (string) $this->input('telefono')) : null,
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $empleado = $this->route('empleado');
        $institucion = app(InstitucionActual::class)->id();

        return [
            'numero_empleado' => [
                'nullable', 'string', 'max:30',
                Rule::unique('empleados', 'numero_empleado')->where('institucion_id', $institucion)->ignore(is_numeric($empleado) ? (int) $empleado : null),
            ],
            'nombre' => ['required', 'string', 'max:100'],
            'apellido_paterno' => ['required', 'string', 'max:80'],
            'apellido_materno' => ['nullable', 'string', 'max:80'],
            'tipo' => ['required', Rule::in(array_keys(self::TIPOS))],
            'puesto' => ['nullable', 'string', 'max:120'],
            'plantel_id' => ['nullable', 'integer', Rule::exists('planteles', 'id')->where('institucion_id', $institucion)],
            'curp' => ['nullable', 'string', 'regex:/^[A-Z][AEIOUX][A-Z]{2}\d{6}[HM][A-Z]{5}[A-Z0-9]\d$/'],
            'rfc' => ['nullable', 'string', 'regex:/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/u'],
            'nss' => ['nullable', 'digits:11'],
            'correo' => ['nullable', 'email', 'max:160'],
            'telefono' => ['nullable', 'digits:10'],
            'fecha_ingreso' => ['nullable', 'date_format:Y-m-d'],
            'fecha_baja' => ['nullable', 'date_format:Y-m-d', 'required_if:estatus,baja'],
            'estatus' => ['required', Rule::in(array_keys(self::ESTATUS))],
            'notas' => ['nullable', 'string', 'max:2000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'numero_empleado.unique' => 'Ese número de empleado ya está asignado.',
            'curp.regex' => 'La CURP no tiene un formato válido (18 caracteres).',
            'rfc.regex' => 'El RFC no tiene un formato válido (13 caracteres con homoclave).',
            'nss.digits' => 'El NSS tiene 11 dígitos.',
            'telefono.digits' => 'El teléfono debe tener 10 dígitos.',
            'fecha_baja.required_if' => 'Indica la fecha de baja.',
        ];
    }
}
