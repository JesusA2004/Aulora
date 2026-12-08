<?php

namespace App\Http\Requests\Finanzas;

use App\Enums\NivelEducativo;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class GenerarColegiaturasRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('finanzas.cargos');
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $institucion = app(InstitucionActual::class)->id();

        return [
            'concepto_cobro_id' => ['required', 'integer', Rule::exists('conceptos_cobro', 'id')->where('institucion_id', $institucion)->where('activo', true)],
            'periodo' => ['required', 'date_format:Y-m'],
            'vence_en' => ['required', 'date_format:Y-m-d'],
            'alcance' => ['required', Rule::in(['todos', 'nivel', 'grupos'])],
            'nivel' => ['exclude_unless:alcance,nivel', 'required', Rule::enum(NivelEducativo::class)],
            'grupos' => ['exclude_unless:alcance,grupos', 'required', 'array', 'min:1'],
            'grupos.*' => ['integer', Rule::exists('grupos', 'id')->where('institucion_id', $institucion)],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['concepto_cobro_id' => 'concepto', 'vence_en' => 'fecha de vencimiento', 'periodo' => 'mes'];
    }
}
