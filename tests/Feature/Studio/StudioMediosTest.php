<?php

namespace Tests\Feature\Studio;

use App\Models\MedioSitio;
use App\Models\PaginaSitio;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Concerns\ConInstitucion;
use Tests\TestCase;

class StudioMediosTest extends TestCase
{
    use ConInstitucion;
    use RefreshDatabase;

    public function test_sube_una_imagen_y_la_convierte_a_webp(): void
    {
        Storage::fake('public');
        $usuario = User::factory()->plataforma()->create();

        $respuesta = $this->actingAs($usuario)->postJson(route('studio.medios.store'), [
            'archivo' => UploadedFile::fake()->image('Fachada del colegio.jpg', 3000, 1500),
            'alt' => 'Fachada <b>principal</b>',
        ])->assertCreated();

        $medio = MedioSitio::query()->firstOrFail();
        $this->assertSame('image/webp', $medio->mime);
        $this->assertSame(2400, $medio->ancho);
        $this->assertSame(1200, $medio->alto);
        $this->assertSame('Fachada principal', $medio->alt);
        $this->assertStringStartsWith('sitio/', $medio->ruta);
        $this->assertStringEndsWith('.webp', $medio->ruta);
        Storage::disk('public')->assertExists($medio->ruta);
        $respuesta->assertJsonPath('medio.url', '/storage/'.$medio->ruta);

        $this->actingAs($usuario)->getJson(route('studio.medios.index'))->assertOk()->assertJsonCount(1, 'medios');
    }

    public function test_rechaza_archivos_que_no_son_imagenes_raster(): void
    {
        Storage::fake('public');
        $usuario = User::factory()->plataforma()->create();

        $svg = UploadedFile::fake()->createWithContent('logo.svg', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');

        $this->actingAs($usuario)->postJson(route('studio.medios.store'), ['archivo' => $svg])
            ->assertUnprocessable()->assertJsonValidationErrors('archivo');

        $this->actingAs($usuario)->postJson(route('studio.medios.store'), ['archivo' => UploadedFile::fake()->image('enorme.png')->size(9000)])
            ->assertUnprocessable()->assertJsonValidationErrors('archivo');

        $this->assertSame(0, MedioSitio::query()->count());
    }

    public function test_usuario_institucional_no_sube_medios(): void
    {
        Storage::fake('public');
        [, $director] = $this->institucionConUsuario('Dirección');

        $this->actingAs($director)->postJson(route('studio.medios.store'), ['archivo' => UploadedFile::fake()->image('a.jpg')])->assertForbidden();
    }

    public function test_solo_elimina_medios_que_no_se_usan(): void
    {
        Storage::fake('public');
        $usuario = User::factory()->plataforma()->create();

        $this->actingAs($usuario)->postJson(route('studio.medios.store'), ['archivo' => UploadedFile::fake()->image('a.png', 200, 200)])->assertCreated();
        $medio = MedioSitio::query()->firstOrFail();

        PaginaSitio::query()->create([
            'titulo' => 'Galería',
            'slug' => 'galeria',
            'bloques_borrador' => [['id' => 'b1', 'tipo' => config('studio.tipos_bloque')[0], 'contenido' => ['imagen' => ['url' => $medio->url(), 'alt' => '']], 'animacion' => 'ninguna', 'visible' => true]],
        ]);

        $this->actingAs($usuario)->deleteJson(route('studio.medios.destroy', $medio))->assertConflict();
        $this->assertModelExists($medio);

        PaginaSitio::query()->where('slug', 'galeria')->delete();

        $this->actingAs($usuario)->deleteJson(route('studio.medios.destroy', $medio))->assertOk();
        $this->assertModelMissing($medio);
        Storage::disk('public')->assertMissing($medio->ruta);
    }
}
