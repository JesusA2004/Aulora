<?php

namespace App\Http\Requests\Escolar;

use App\Http\Requests\Escolar\Concerns\MensajesEnEspanol;
use App\Http\Requests\Escolar\Concerns\ReglasDeInstitucion;
use App\Models\CicloEscolar;
use Illuminate\Foundation\Http\FormRequest;

class CicloEscolarRequest extends FormRequest
{
    use MensajesEnEspanol, ReglasDeInstitucion;

    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var CicloEscolar|null $ciclo */
        $ciclo = $this->route('ciclo');
        $unico = $this->unicoEnInstitucion('ciclos_escolares', 'nombre');

        return [
            'nombre' => ['required', 'string', 'max:40', $ciclo ? $unico->ignore($ciclo->id) : $unico],
            'inicia_en' => ['required', 'date_format:Y-m-d'],
            'termina_en' => ['required', 'date_format:Y-m-d', 'after:inicia_en'],
            'actual' => ['boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['nombre' => 'el nombre', 'inicia_en' => 'la fecha de inicio', 'termina_en' => 'la fecha de término'];
    }
}
