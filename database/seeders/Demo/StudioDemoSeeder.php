<?php

namespace Database\Seeders\Demo;

use App\Models\PaginaSitio;
use Illuminate\Database\Seeder;

/**
 * Página de inicio del sitio comercial en el Studio.
 *
 * Se crea con el borrador vacío: al abrirla por primera vez, el editor importa
 * el contenido predeterminado de la landing (pagina-por-defecto.ts). Mientras
 * no se publique, / sigue mostrando ese contenido predeterminado.
 */
class StudioDemoSeeder extends Seeder
{
    public function run(): void
    {
        PaginaSitio::query()->firstOrCreate(
            ['es_inicio' => true],
            [
                'titulo' => 'Inicio',
                'slug' => 'inicio',
                'descripcion_seo' => 'Aulora: gestión escolar para colegios en México. Control escolar, cobranza, personal y reportes en un solo lugar.',
                'bloques_borrador' => [],
                'estado' => PaginaSitio::BORRADOR,
                'orden' => 0,
                'en_menu' => false,
            ],
        );
    }
}
