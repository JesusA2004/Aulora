<?php

namespace App\Http\Requests\Escolar;

use App\Enums\TipoInscripcion;
use App\Http\Requests\Escolar\Concerns\MensajesEnEspanol;
use App\Http\Requests\Escolar\Concerns\ReglasDeInstitucion;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class InscribirRequest extends FormRequest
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
            'alumno_id' => ['required', 'integer', $this->existeEnInstitucion('alumnos')->whereNull('deleted_at')],
            'grupo_id' => ['required', 'integer', $this->existeEnInstitucion('grupos')],
            'tipo' => ['required', Rule::enum(TipoInscripcion::class)],
            'fecha' => ['nullable', 'date_format:Y-m-d'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['alumno_id' => 'el alumno', 'grupo_id' => 'el grupo', 'tipo' => 'el tipo de inscripción', 'fecha' => 'la fecha'];
    }
}
