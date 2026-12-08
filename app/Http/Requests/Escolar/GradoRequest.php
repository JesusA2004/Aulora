<?php

namespace App\Http\Requests\Escolar;

use App\Enums\NivelEducativo;
use App\Http\Requests\Escolar\Concerns\MensajesEnEspanol;
use App\Http\Requests\Escolar\Concerns\ReglasDeInstitucion;
use App\Models\Grado;
use App\Models\Plantel;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class GradoRequest extends FormRequest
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
        /** @var Grado|null $grado */
        $grado = $this->route('grado');
        $unico = Rule::unique('grados', 'nombre')
            ->where('plantel_id', (int) $this->input('plantel_id'))
            ->where('nivel', (string) $this->input('nivel'));

        return [
            'plantel_id' => ['required', 'integer', $this->existeEnInstitucion('planteles')],
            'nivel' => [
                'required', Rule::enum(NivelEducativo::class),
                function (string $atributo, mixed $valor, Closure $falla): void {
                    $plantel = Plantel::query()->find($this->input('plantel_id'));

                    if ($plantel !== null && ! in_array($valor, $plantel->niveles, true)) {
                        $falla('El plantel no ofrece ese nivel. Agrégalo primero en los datos del plantel.');
                    }
                },
            ],
            'nombre' => ['required', 'string', 'max:40', $grado ? $unico->ignore($grado->id) : $unico],
            'orden' => ['nullable', 'integer', 'min:0', 'max:999'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['plantel_id' => 'el plantel', 'nivel' => 'el nivel', 'nombre' => 'el nombre del grado', 'orden' => 'el orden'];
    }
}
