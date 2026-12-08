<?php

namespace Database\Factories;

use App\Enums\EstadoInstitucion;
use App\Enums\Modulo;
use App\Models\Institucion;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Institucion>
 */
class InstitucionFactory extends Factory
{
    protected $model = Institucion::class;

    public function definition(): array
    {
        $nombre = 'Colegio '.fake()->unique()->lastName();

        return [
            'nombre' => $nombre,
            'nombre_corto' => Str::limit($nombre, 50, ''),
            'slug' => Str::slug($nombre).'-'.Str::lower(Str::random(4)),
            'estado' => EstadoInstitucion::Activa,
            'modulos' => array_map(fn (Modulo $m): string => $m->value, array_filter(Modulo::cases(), fn (Modulo $m): bool => $m->disponible())),
        ];
    }

    public function suspendida(): static
    {
        return $this->state(['estado' => EstadoInstitucion::Suspendida, 'suspendida_en' => now()]);
    }
}
