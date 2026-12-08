<?php

namespace Database\Factories;

use App\Models\Plantel;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * Crear dentro de una institución activa (InstitucionActual::dentroDe).
 *
 * @extends Factory<Plantel>
 */
class PlantelFactory extends Factory
{
    protected $model = Plantel::class;

    public function definition(): array
    {
        return ['nombre' => 'Plantel '.fake()->unique()->city(), 'clave_ct' => fake()->bothify('14PPR####?'), 'niveles' => ['primaria'], 'activo' => true];
    }
}
