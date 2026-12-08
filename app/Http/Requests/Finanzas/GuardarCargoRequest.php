<?php

namespace App\Http\Requests\Finanzas;

use App\Support\Tenancy\InstitucionActual;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class GuardarCargoRequest extends FormRequest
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
            'alumno_id' => ['required', 'integer', Rule::exists('alumnos', 'id')->where('institucion_id', $institucion)->whereNull('deleted_at')],
            'concepto_cobro_id' => ['required', 'integer', Rule::exists('conceptos_cobro', 'id')->where('institucion_id', $institucion)->where('activo', true)],
            'descripcion' => ['nullable', 'string', 'max:160'],
            'monto' => ['required', 'numeric', 'gt:0', 'max:9999999999', 'decimal:0,2'],
            'descuento' => ['nullable', 'numeric', 'min:0', 'decimal:0,2'],
            'vence_en' => ['required', 'date_format:Y-m-d'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['alumno_id' => 'alumno', 'concepto_cobro_id' => 'concepto', 'vence_en' => 'fecha de vencimiento'];
    }
}
