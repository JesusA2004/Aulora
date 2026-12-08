<?php

namespace App\Http\Requests\Escolar;

use App\Enums\Turno;
use App\Http\Requests\Escolar\Concerns\MensajesEnEspanol;
use App\Http\Requests\Escolar\Concerns\ReglasDeInstitucion;
use App\Models\Grupo;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class GrupoRequest extends FormRequest
{
    use MensajesEnEspanol, ReglasDeInstitucion;

    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['nombre' => mb_strtoupper(trim((string) $this->input('nombre')))]);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var Grupo|null $grupo */
        $grupo = $this->route('grupo');
        $unico = Rule::unique('grupos', 'nombre')
            ->where('ciclo_escolar_id', (int) $this->input('ciclo_escolar_id'))
            ->where('grado_id', (int) $this->input('grado_id'));
        $ocupados = $grupo?->inscripcionesActivas()->count() ?? 0;

        return [
            'ciclo_escolar_id' => ['required', 'integer', $this->existeEnInstitucion('ciclos_escolares')],
            'grado_id' => ['required', 'integer', $this->existeEnInstitucion('grados')],
            'nombre' => ['required', 'string', 'max:20', $grupo ? $unico->ignore($grupo->id) : $unico],
            'turno' => ['required', Rule::enum(Turno::class)],
            'cupo' => ['required', 'integer', 'min:'.max(1, $ocupados), 'max:200'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            ...$this->mensajesBase(),
            'cupo.min' => 'El cupo no puede ser menor que :min (alumnos ya inscritos).',
            'nombre.unique' => 'Ya existe un grupo con ese nombre en ese grado y ciclo.',
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['ciclo_escolar_id' => 'el ciclo escolar', 'grado_id' => 'el grado', 'nombre' => 'el nombre del grupo', 'turno' => 'el turno', 'cupo' => 'el cupo'];
    }
}
