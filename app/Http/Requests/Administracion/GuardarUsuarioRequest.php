<?php

namespace App\Http\Requests\Administracion;

use App\Models\User;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Alta o edición de un usuario de la institución. Los roles deben ser de la
 * misma institución.
 */
class GuardarUsuarioRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        if (is_string($this->input('email'))) {
            $this->merge(['email' => Str::lower(trim($this->input('email')))]);
        }

        if (is_string($this->input('telefono'))) {
            $this->merge(['telefono' => preg_replace('/\D/', '', $this->input('telefono')) ?: null]);
        }
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $usuario = $this->route('usuario');
        $creando = $usuario === null;

        return [
            'name' => ['required', 'string', 'max:120'],
            'apellidos' => ['nullable', 'string', 'max:120'],
            'email' => ['required', 'string', 'email', 'max:255', Rule::unique(User::class, 'email')->ignore($creando ? null : (int) $usuario)],
            'telefono' => ['nullable', 'digits:10'],
            'roles' => ['required', 'array', 'min:1'],
            'roles.*' => ['integer', Rule::exists('roles', 'id')->where('institucion_id', app(InstitucionActual::class)->id())],
            'acceso' => [$creando ? 'required' : 'prohibited', Rule::in(['enlace', 'contrasena'])],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'email.unique' => 'Ya existe una cuenta con ese correo.',
            'roles.required' => 'Asigna al menos un rol.',
            'roles.min' => 'Asigna al menos un rol.',
            'roles.*.exists' => 'Uno de los roles no existe en tu institución.',
            'telefono.digits' => 'El teléfono debe tener 10 dígitos.',
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['name' => 'nombre', 'email' => 'correo', 'telefono' => 'teléfono'];
    }
}
