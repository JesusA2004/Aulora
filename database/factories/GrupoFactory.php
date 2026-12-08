<?php

namespace Database\Factories;

use App\Enums\Turno;
use App\Models\CicloEscolar;
use App\Models\Grado;
use App\Models\Grupo;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Grupo>
 */
class GrupoFactory extends Factory
{
    protected $model = Grupo::class;

    public function definition(): array
    {
        $grado = Grado::factory()->create();

        return [
            'plantel_id' => $grado->plantel_id,
            'grado_id' => $grado->id,
            'ciclo_escolar_id' => CicloEscolar::factory(),
            'nombre' => fake()->randomLetter(),
            'turno' => Turno::Matutino,
            'cupo' => 30,
        ];
    }
}
