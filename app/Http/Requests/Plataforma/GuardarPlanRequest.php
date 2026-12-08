<?php

namespace App\Http\Requests\Plataforma;

use App\Enums\Modulo;
use App\Models\Plan;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Plan comercial. Precio vacío = se cotiza; límites vacíos = sin límite.
 */
class GuardarPlanRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        if (is_string($this->input('clave'))) {
            $this->merge(['clave' => Str::slug($this->input('clave'), '_')]);
        }
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $plan = $this->route('plan');

        return [
            'clave' => ['required', 'string', 'max:40', Rule::unique('planes', 'clave')->ignore($plan instanceof Plan ? $plan->id : null)],
            'nombre' => ['required', 'string', 'max:80'],
            'descripcion' => ['nullable', 'string', 'max:500'],
            'precio_mensual' => ['nullable', 'numeric', 'min:0', 'max:9999999999'],
            'limite_alumnos' => ['nullable', 'integer', 'min:1', 'max:1000000'],
            'limite_usuarios' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'limite_planteles' => ['nullable', 'integer', 'min:1', 'max:10000'],
            'modulos' => ['present', 'array'],
            'modulos.*' => ['string', 'distinct', Rule::enum(Modulo::class)],
            'activo' => ['boolean'],
            'orden' => ['nullable', 'integer', 'min:0', 'max:999'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return ['clave.unique' => 'Ya existe un plan con esa clave.'];
    }
}
