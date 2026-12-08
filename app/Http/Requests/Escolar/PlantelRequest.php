<?php

namespace App\Http\Requests\Escolar;

use App\Enums\NivelEducativo;
use App\Http\Requests\Escolar\Concerns\MensajesEnEspanol;
use App\Http\Requests\Escolar\Concerns\ReglasDeInstitucion;
use App\Models\Plantel;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class PlantelRequest extends FormRequest
{
    use MensajesEnEspanol, ReglasDeInstitucion;

    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['clave_ct' => $this->filled('clave_ct') ? mb_strtoupper(trim((string) $this->input('clave_ct'))) : null]);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var Plantel|null $plantel */
        $plantel = $this->route('plantel');
        $unico = $this->unicoEnInstitucion('planteles', 'nombre');

        return [
            'nombre' => ['required', 'string', 'max:120', $plantel ? $unico->ignore($plantel->id) : $unico],
            'clave_ct' => ['nullable', 'string', 'max:20', 'regex:/^[0-9]{2}[A-Z]{3}[0-9]{4}[A-Z]$/'],
            'niveles' => ['required', 'array', 'min:1'],
            'niveles.*' => ['distinct', Rule::enum(NivelEducativo::class)],
            'direccion' => ['nullable', 'string', 'max:250'],
            'telefono' => ['nullable', 'digits:10'],
            'activo' => ['boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'nombre' => 'el nombre', 'clave_ct' => 'la clave de centro de trabajo', 'niveles' => 'los niveles',
            'niveles.*' => 'el nivel', 'direccion' => 'la dirección', 'telefono' => 'el teléfono',
        ];
    }
}
