<?php

namespace App\Http\Requests\Escolar;

use App\Http\Requests\Escolar\Concerns\MensajesEnEspanol;
use App\Http\Requests\Escolar\Concerns\ReglasDeInstitucion;
use App\Models\Alumno;
use Illuminate\Foundation\Http\FormRequest;

class ActualizarAlumnoRequest extends FormRequest
{
    use MensajesEnEspanol, ReglasDeInstitucion;

    /**
     * Campos que solo puede cambiar quien puede verlos.
     */
    public const SENSIBLES = ['curp', 'fecha_nacimiento', 'tipo_sangre', 'alergias'];

    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['curp' => $this->filled('curp') ? mb_strtoupper(trim((string) $this->input('curp'))) : null]);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var Alumno $alumno */
        $alumno = $this->route('alumno');
        $reglas = [
            ...GuardarAlumnoRequest::reglasDatosPersonales($this, $alumno->id),
            'matricula' => ['required', 'string', 'max:30', $this->unicoEnInstitucion('alumnos', 'matricula')->ignore($alumno->id)],
            'plantel_id' => ['required', 'integer', $this->existeEnInstitucion('planteles')],
            'fecha_ingreso' => ['nullable', 'date_format:Y-m-d'],
        ];

        if (! $this->user()?->can('alumnos.datos_sensibles')) {
            foreach (self::SENSIBLES as $campo) {
                unset($reglas[$campo]);
            }
        }

        return $reglas;
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return GuardarAlumnoRequest::nombresDeCampos();
    }
}
