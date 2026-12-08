<?php

namespace Database\Factories;

use App\Enums\NivelEducativo;
use App\Models\Grado;
use App\Models\Plantel;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Grado>
 */
class GradoFactory extends Factory
{
    protected $model = Grado::class;

    public function definition(): array
    {
        return ['plantel_id' => Plantel::factory(), 'nivel' => NivelEducativo::Primaria, 'nombre' => fake()->unique()->numerify('#°'), 'orden' => 1];
    }
}
