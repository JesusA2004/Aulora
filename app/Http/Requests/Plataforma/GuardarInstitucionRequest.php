<?php

namespace App\Http\Requests\Plataforma;

use App\Enums\Modulo;
use App\Models\Institucion;
use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Alta (con director inicial) o edición de una institución desde la
 * administración global.
 */
class GuardarInstitucionRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        $limpio = [
            'rfc' => is_string($this->input('rfc')) ? (Str::upper(trim($this->input('rfc'))) ?: null) : null,
            'telefono' => is_string($this->input('telefono')) ? (preg_replace('/\D/', '', $this->input('telefono')) ?: null) : null,
            'dominio' => is_string($this->input('dominio')) ? (Str::lower(trim($this->input('dominio'))) ?: null) : null,
        ];

        if (is_array($this->input('director')) && is_string($this->input('director.email'))) {
            $limpio['director'] = [...$this->input('director'), 'email' => Str::lower(trim($this->input('director.email')))];
        }

        $this->merge($limpio);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $institucion = $this->route('institucion');
        $id = $institucion instanceof Institucion ? $institucion->id : null;
        $creando = $id === null;

        return [
            'nombre' => ['required', 'string', 'max:160'],
            'nombre_corto' => ['required', 'string', 'max:60'],
            'razon_social' => ['nullable', 'string', 'max:200'],
            'rfc' => ['nullable', 'string', 'regex:/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/u'],
            'correo_contacto' => ['nullable', 'email', 'max:160'],
            'telefono' => ['nullable', 'digits:10'],
            'dominio' => ['nullable', 'string', 'max:160', 'regex:/^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/', Rule::unique('instituciones', 'dominio')->ignore($id)],
            'plan_id' => ['required', 'integer', Rule::exists('planes', 'id')],
            'estado' => [$creando ? 'required' : 'prohibited', Rule::in(['prueba', 'activa'])],
            'prueba_hasta' => ['nullable', 'date_format:Y-m-d'],
            'limite_alumnos' => ['nullable', 'integer', 'min:1', 'max:1000000'],
            'limite_usuarios' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'limite_planteles' => ['nullable', 'integer', 'min:1', 'max:10000'],
            'modulos_propios' => ['boolean'],
            'modulos' => ['exclude_unless:modulos_propios,true', 'array'],
            'modulos.*' => ['string', 'distinct', Rule::enum(Modulo::class)],
            'director' => [$creando ? 'required' : 'prohibited', 'array'],
            'director.name' => [$creando ? 'required' : 'nullable', 'string', 'max:120'],
            'director.apellidos' => ['nullable', 'string', 'max:120'],
            'director.email' => [$creando ? 'required' : 'nullable', 'email', 'max:255', Rule::unique(User::class, 'email')],
            'director.acceso' => [$creando ? 'required' : 'nullable', Rule::in(['enlace', 'contrasena'])],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'rfc.regex' => 'El RFC no tiene un formato válido.',
            'dominio.regex' => 'Escribe solo el dominio, sin https:// (p. ej. sistema.colegio.mx).',
            'dominio.unique' => 'Otro cliente ya usa ese dominio.',
            'director.email.unique' => 'Ya existe una cuenta con ese correo.',
            'telefono.digits' => 'El teléfono debe tener 10 dígitos.',
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'nombre_corto' => 'nombre corto',
            'plan_id' => 'plan',
            'prueba_hasta' => 'fin de la prueba',
            'director.name' => 'nombre del director',
            'director.email' => 'correo del director',
        ];
    }
}
