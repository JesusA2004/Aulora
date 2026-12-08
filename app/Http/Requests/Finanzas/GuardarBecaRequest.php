<?php

namespace App\Http\Requests\Finanzas;

use App\Enums\TipoBeca;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class GuardarBecaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('finanzas.becas');
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $institucion = app(InstitucionActual::class)->id();
        $creando = $this->route('beca') === null;

        return [
            // El alumno y el ciclo se fijan al otorgar la beca; al editar se ignoran.
            'alumno_id' => $creando
                ? ['required', 'integer', Rule::exists('alumnos', 'id')->where('institucion_id', $institucion)->whereNull('deleted_at')]
                : ['exclude'],
            'ciclo_escolar_id' => $creando
                ? ['required', 'integer', Rule::exists('ciclos_escolares', 'id')->where('institucion_id', $institucion)]
                : ['exclude'],
            'tipo' => ['required', Rule::enum(TipoBeca::class)],
            'porcentaje' => ['required', 'numeric', 'gt:0', 'max:100', 'decimal:0,2'],
            'observaciones' => ['nullable', 'string', 'max:300'],
            'activa' => ['sometimes', 'boolean'],
            'aplicar_pendientes' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['alumno_id' => 'alumno', 'ciclo_escolar_id' => 'ciclo escolar'];
    }
}
