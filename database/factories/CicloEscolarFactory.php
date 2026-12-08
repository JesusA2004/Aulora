<?php

namespace Database\Factories;

use App\Models\CicloEscolar;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * Crear dentro de una institución activa (InstitucionActual::dentroDe).
 *
 * @extends Factory<CicloEscolar>
 */
class CicloEscolarFactory extends Factory
{
    protected $model = CicloEscolar::class;

    public function definition(): array
    {
        return ['nombre' => fake()->unique()->numerify('20##-20##'), 'inicia_en' => now()->startOfYear()->toDateString(), 'termina_en' => now()->endOfYear()->toDateString(), 'actual' => false];
    }
}
