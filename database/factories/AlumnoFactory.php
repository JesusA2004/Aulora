<?php

namespace Database\Factories;

use App\Enums\EstatusAlumno;
use App\Models\Alumno;
use App\Models\Plantel;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * Crear dentro de una institución activa (InstitucionActual::dentroDe).
 *
 * @extends Factory<Alumno>
 */
class AlumnoFactory extends Factory
{
    protected $model = Alumno::class;

    public function definition(): array
    {
        return [
            'plantel_id' => Plantel::factory(),
            'matricula' => fake()->unique()->numerify('A#######'),
            'nombre' => fake()->firstName(),
            'apellido_paterno' => fake()->lastName(),
            'apellido_materno' => fake()->lastName(),
            'curp' => Str::upper(fake()->unique()->bothify('????######??????##')),
            'fecha_nacimiento' => fake()->dateTimeBetween('-15 years', '-5 years')->format('Y-m-d'),
            'sexo' => fake()->randomElement(['F', 'M']),
            'estatus' => EstatusAlumno::Activo,
            'fecha_ingreso' => now()->subYear()->toDateString(),
        ];
    }
}
