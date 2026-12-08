<?php

namespace App\Http\Requests\Finanzas;

use App\Enums\TipoConcepto;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class GuardarConceptoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('finanzas.conceptos');
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $concepto = $this->route('concepto');

        return [
            'nombre' => [
                'required', 'string', 'max:120',
                Rule::unique('conceptos_cobro', 'nombre')
                    ->where('institucion_id', app(InstitucionActual::class)->id())
                    ->ignore(is_numeric($concepto) ? (int) $concepto : null),
            ],
            'tipo' => ['required', Rule::enum(TipoConcepto::class)],
            'monto' => ['required', 'numeric', 'min:0', 'max:9999999999', 'decimal:0,2'],
            'recurrente' => ['boolean'],
            'recargo_porcentaje' => ['required', 'numeric', 'min:0', 'max:100', 'decimal:0,2'],
            'dia_vencimiento' => ['nullable', 'integer', 'between:1,28'],
            'activo' => ['boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return ['nombre.unique' => 'Ya existe un concepto con ese nombre.'];
    }
}
