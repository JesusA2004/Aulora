<?php

namespace Database\Factories;

use App\Models\Tutor;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * Crear dentro de una institución activa (InstitucionActual::dentroDe).
 *
 * @extends Factory<Tutor>
 */
class TutorFactory extends Factory
{
    protected $model = Tutor::class;

    public function definition(): array
    {
        return ['nombre' => fake()->firstName(), 'apellidos' => fake()->lastName().' '.fake()->lastName(), 'telefono' => fake()->numerify('33########'), 'correo' => fake()->safeEmail()];
    }
}
