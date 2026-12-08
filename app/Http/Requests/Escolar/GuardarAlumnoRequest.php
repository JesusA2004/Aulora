<?php

namespace App\Http\Requests\Escolar;

use App\Http\Requests\Escolar\Concerns\MensajesEnEspanol;
use App\Http\Requests\Escolar\Concerns\ReglasDeInstitucion;
use App\Models\CicloEscolar;
use App\Services\Escolar\Catalogos;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Alta de alumno: datos personales, plantel/grupo del ciclo actual y tutor.
 */
class GuardarAlumnoRequest extends FormRequest
{
    use MensajesEnEspanol, ReglasDeInstitucion;

    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'curp' => $this->filled('curp') ? mb_strtoupper(trim((string) $this->input('curp'))) : null,
            'matricula' => $this->filled('matricula') ? trim((string) $this->input('matricula')) : null,
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            ...self::reglasDatosPersonales($this),
            'matricula' => ['nullable', 'string', 'max:30', $this->unicoEnInstitucion('alumnos', 'matricula')],
            'plantel_id' => ['required', 'integer', $this->existeEnInstitucion('planteles')->where('activo', true)],
            'fecha_ingreso' => ['nullable', 'date_format:Y-m-d'],
            'grupo_id' => [
                'nullable', 'integer',
                $this->existeEnInstitucion('grupos')
                    ->where('plantel_id', (int) $this->input('plantel_id'))
                    ->where('ciclo_escolar_id', CicloEscolar::actual()?->id ?? 0),
            ],
            'tutor' => ['nullable', 'array'],
            'tutor.modo' => ['nullable', Rule::in(['ninguno', 'existente', 'nuevo'])],
            ...self::reglasTutor($this, 'tutor.'),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function reglasDatosPersonales(FormRequest $request, ?int $ignorarId = null): array
    {
        /** @var ReglasDeInstitucion&FormRequest $request */
        $curpUnica = $request->unicoEnInstitucion('alumnos', 'curp');

        return [
            'nombre' => ['required', 'string', 'max:100'],
            'apellido_paterno' => ['required', 'string', 'max:80'],
            'apellido_materno' => ['nullable', 'string', 'max:80'],
            'curp' => ['nullable', 'string', 'size:18', 'regex:/^[A-Z]{4}\d{6}[HMX][A-Z]{5}[A-Z0-9]\d$/', $ignorarId ? $curpUnica->ignore($ignorarId) : $curpUnica],
            'fecha_nacimiento' => ['nullable', 'date_format:Y-m-d', 'before:today'],
            'sexo' => ['nullable', Rule::in(array_keys(Catalogos::SEXOS))],
            'tipo_sangre' => ['nullable', Rule::in(Catalogos::TIPOS_SANGRE)],
            'alergias' => ['nullable', 'string', 'max:1000'],
            'notas' => ['nullable', 'string', 'max:2000'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function reglasTutor(FormRequest $request, string $prefijo = ''): array
    {
        /** @var ReglasDeInstitucion&FormRequest $request */
        $modo = $prefijo.'modo';

        return [
            $prefijo.'id' => ['nullable', 'required_if:'.$modo.',existente', 'integer', $request->existeEnInstitucion('tutores')],
            $prefijo.'nombre' => ['nullable', 'required_if:'.$modo.',nuevo', 'string', 'max:100'],
            $prefijo.'apellidos' => ['nullable', 'string', 'max:160'],
            $prefijo.'telefono' => ['nullable', 'digits:10'],
            $prefijo.'correo' => ['nullable', 'email', 'max:160'],
            $prefijo.'ocupacion' => ['nullable', 'string', 'max:100'],
            $prefijo.'rfc' => ['nullable', 'string', 'max:13'],
            $prefijo.'parentesco' => ['nullable', 'required_if:'.$modo.',existente', 'required_if:'.$modo.',nuevo', Rule::in(Catalogos::PARENTESCOS)],
            $prefijo.'responsable_pago' => ['boolean'],
            $prefijo.'contacto_emergencia' => ['boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return self::nombresDeCampos();
    }

    /**
     * @return array<string, string>
     */
    public static function nombresDeCampos(string $prefijoTutor = 'tutor.'): array
    {
        return [
            'nombre' => 'el nombre',
            'apellido_paterno' => 'el apellido paterno',
            'apellido_materno' => 'el apellido materno',
            'curp' => 'la CURP',
            'fecha_nacimiento' => 'la fecha de nacimiento',
            'sexo' => 'el sexo',
            'tipo_sangre' => 'el tipo de sangre',
            'alergias' => 'las alergias',
            'notas' => 'las notas',
            'matricula' => 'la matrícula',
            'plantel_id' => 'el plantel',
            'fecha_ingreso' => 'la fecha de ingreso',
            'grupo_id' => 'el grupo',
            $prefijoTutor.'id' => 'el tutor',
            $prefijoTutor.'nombre' => 'el nombre del tutor',
            $prefijoTutor.'apellidos' => 'los apellidos del tutor',
            $prefijoTutor.'telefono' => 'el teléfono',
            $prefijoTutor.'correo' => 'el correo',
            $prefijoTutor.'ocupacion' => 'la ocupación',
            $prefijoTutor.'rfc' => 'el RFC',
            $prefijoTutor.'parentesco' => 'el parentesco',
        ];
    }
}
