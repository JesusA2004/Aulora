<?php

namespace App\Http\Requests\Administracion;

use App\Support\Permisos;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Rol personalizado: nombre único en la institución y permisos del catálogo
 * cerrado de {@see Permisos}.
 */
class GuardarRolRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        if (is_string($this->input('nombre'))) {
            $this->merge(['nombre' => preg_replace('/\s+/', ' ', trim($this->input('nombre')))]);
        }
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $rol = $this->route('rol');

        return [
            'nombre' => [
                'required', 'string', 'max:60',
                Rule::unique('roles', 'name')
                    ->where('institucion_id', app(InstitucionActual::class)->id())
                    ->where('guard_name', 'web')
                    ->ignore($rol !== null ? (int) $rol : null),
            ],
            'permisos' => ['present', 'array'],
            'permisos.*' => ['string', 'distinct', Rule::in(Permisos::todos())],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'nombre.unique' => 'Ya existe un rol con ese nombre.',
            'permisos.*.in' => 'Uno de los permisos no existe.',
        ];
    }
}
