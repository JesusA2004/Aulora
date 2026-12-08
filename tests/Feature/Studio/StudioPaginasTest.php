<?php

namespace Tests\Feature\Studio;

use App\Models\PaginaSitio;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\ConInstitucion;
use Tests\TestCase;

class StudioPaginasTest extends TestCase
{
    use ConInstitucion;
    use RefreshDatabase;

    private function plataforma(): User
    {
        return User::factory()->plataforma()->create();
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function bloques(array $contenido = []): array
    {
        $tipo = config('studio.tipos_bloque')[0];

        return [[
            'id' => 'b1',
            'tipo' => $tipo,
            'contenido' => $contenido ?: ['titulo' => 'Hola', 'boton' => ['texto' => 'Ver', 'href' => '/p/precios']],
            'animacion' => 'revelar',
            'visible' => true,
        ]];
    }

    private function pagina(array $atributos = []): PaginaSitio
    {
        return PaginaSitio::query()->create([
            'titulo' => 'Precios',
            'slug' => 'precios',
            'bloques_borrador' => $this->bloques(),
            ...$atributos,
        ]);
    }

    public function test_solo_la_plataforma_accede_al_studio(): void
    {
        [, $director] = $this->institucionConUsuario('Dirección');
        $pagina = $this->pagina();

        $this->get(route('studio.index'))->assertRedirect(route('login'));
        $this->actingAs($director)->get(route('studio.index'))->assertForbidden();
        $this->actingAs($director)->get(route('studio.paginas.editor', $pagina))->assertForbidden();
        $this->actingAs($director)->putJson(route('studio.paginas.borrador', $pagina), ['bloques' => []])->assertForbidden();
        $this->actingAs($director)->get(route('studio.medios.index'))->assertForbidden();
    }

    public function test_el_listado_asegura_la_pagina_de_inicio(): void
    {
        $this->actingAs($this->plataforma())->get(route('studio.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('studio/index')->has('paginas', 1)->where('paginas.0.es_inicio', true));
    }

    public function test_crea_duplica_y_elimina_paginas(): void
    {
        $usuario = $this->plataforma();

        $this->actingAs($usuario)->post(route('studio.paginas.store'), ['titulo' => 'Nuestra historia'])->assertRedirect();
        $pagina = PaginaSitio::query()->where('slug', 'nuestra-historia')->firstOrFail();
        $this->assertSame([], $pagina->bloques_borrador);

        $this->actingAs($usuario)->post(route('studio.paginas.duplicar', $pagina))->assertRedirect();
        $this->assertDatabaseHas('paginas_sitio', ['slug' => 'nuestra-historia-copia', 'estado' => 'borrador']);

        $this->actingAs($usuario)->delete(route('studio.paginas.destroy', $pagina))->assertRedirect(route('studio.index'));
        $this->assertModelMissing($pagina);
    }

    public function test_la_pagina_de_inicio_no_se_elimina(): void
    {
        $inicio = $this->pagina(['es_inicio' => true, 'slug' => 'inicio']);

        $this->actingAs($this->plataforma())->delete(route('studio.paginas.destroy', $inicio));

        $this->assertModelExists($inicio);
    }

    public function test_el_slug_debe_ser_unico_y_valido(): void
    {
        $this->pagina();
        $usuario = $this->plataforma();

        $this->actingAs($usuario)->post(route('studio.paginas.store'), ['titulo' => 'Otra', 'slug' => 'precios'])->assertSessionHasErrors('slug');
        $this->actingAs($usuario)->post(route('studio.paginas.store'), ['titulo' => 'Otra', 'imagen_social' => 'https://otro.com/a.png'])->assertSessionHasErrors('imagen_social');
    }

    public function test_el_editor_muestra_el_borrador(): void
    {
        $pagina = $this->pagina();

        $this->actingAs($this->plataforma())->get(route('studio.paginas.editor', $pagina))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('studio/editor')->where('pagina.id', $pagina->id)->has('pagina.bloques', 1));
    }

    public function test_guarda_el_borrador_saneando_textos(): void
    {
        $pagina = $this->pagina();

        $this->actingAs($this->plataforma())
            ->putJson(route('studio.paginas.borrador', $pagina), ['bloques' => $this->bloques([
                'titulo' => '<script>alert(1)</script>Bienvenidos <b>a</b> Aulora',
                'imagen' => ['url' => '/storage/sitio/2026/12/foto.webp', 'alt' => 'Foto'],
                'enlaces' => [['texto' => 'Correo', 'href' => 'mailto:hola@aulora.mx'], ['texto' => 'WhatsApp', 'href' => 'wa.me/5215512345678']],
            ])])
            ->assertOk()
            ->assertJsonPath('cambios_sin_publicar', true);

        $contenido = $pagina->refresh()->bloques_borrador[0]['contenido'];
        $this->assertSame('alert(1)Bienvenidos a Aulora', $contenido['titulo']);
        $this->assertSame('/storage/sitio/2026/12/foto.webp', $contenido['imagen']['url']);
    }

    public function test_rechaza_tipos_de_bloque_desconocidos(): void
    {
        $pagina = $this->pagina();
        $bloques = $this->bloques();
        $bloques[0]['tipo'] = 'iframe-malicioso';

        $this->actingAs($this->plataforma())
            ->putJson(route('studio.paginas.borrador', $pagina), ['bloques' => $bloques])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('bloques.0.tipo');
    }

    public function test_rechaza_enlaces_javascript_e_imagenes_externas(): void
    {
        $pagina = $this->pagina();
        $usuario = $this->plataforma();

        foreach (['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,hola', '//malo.com'] as $href) {
            $this->actingAs($usuario)
                ->putJson(route('studio.paginas.borrador', $pagina), ['bloques' => $this->bloques(['boton' => ['texto' => 'X', 'href' => $href]])])
                ->assertUnprocessable()
                ->assertJsonValidationErrors('bloques.0.contenido.boton.href');
        }

        $this->actingAs($usuario)
            ->putJson(route('studio.paginas.borrador', $pagina), ['bloques' => $this->bloques(['imagen' => ['url' => 'https://otro.com/foto.jpg', 'alt' => '']])])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('bloques.0.contenido.imagen.url');
    }

    public function test_publicar_copia_el_borrador_y_crea_version(): void
    {
        $pagina = $this->pagina();
        $usuario = $this->plataforma();

        $this->actingAs($usuario)->post(route('studio.paginas.publicar', $pagina), ['bloques' => $this->bloques(['titulo' => 'Publicado'])])->assertRedirect();

        $pagina->refresh();
        $this->assertSame('publicada', $pagina->estado);
        $this->assertNotNull($pagina->publicada_en);
        $this->assertSame('Publicado', $pagina->bloques_publicados[0]['contenido']['titulo']);
        $this->assertEquals($pagina->bloques_borrador, $pagina->bloques_publicados);
        $this->assertFalse($pagina->tieneCambiosSinPublicar());
        $this->assertSame(1, $pagina->versiones()->count());

        $this->actingAs($usuario)->post(route('studio.paginas.despublicar', $pagina))->assertRedirect();
        $this->assertSame('borrador', $pagina->refresh()->estado);
        $this->assertNull($pagina->bloques_publicados);
    }

    public function test_restaurar_version_lleva_los_bloques_al_borrador(): void
    {
        $pagina = $this->pagina();
        $usuario = $this->plataforma();

        $this->actingAs($usuario)->post(route('studio.paginas.publicar', $pagina), ['bloques' => $this->bloques(['titulo' => 'Versión uno'])]);
        $version = $pagina->versiones()->firstOrFail();

        $this->actingAs($usuario)->putJson(route('studio.paginas.borrador', $pagina), ['bloques' => $this->bloques(['titulo' => 'Cambio'])])->assertOk();

        $this->actingAs($usuario)->post(route('studio.paginas.versiones.restaurar', [$pagina, $version]))->assertRedirect();

        $pagina->refresh();
        $this->assertSame('Versión uno', $pagina->bloques_borrador[0]['contenido']['titulo']);
        // El cambio no publicado queda respaldado.
        $this->assertSame(2, $pagina->versiones()->count());

        $otra = $this->pagina(['slug' => 'otra']);
        $this->actingAs($usuario)->post(route('studio.paginas.versiones.restaurar', [$otra, $version]))->assertNotFound();
    }

    public function test_el_inicio_sirve_la_pagina_publicada(): void
    {
        $this->get('/')->assertOk()->assertInertia(fn (Assert $page) => $page->component('welcome')->where('pagina', null));

        $inicio = $this->pagina(['es_inicio' => true, 'slug' => 'inicio', 'titulo' => 'Inicio']);
        $this->get('/')->assertInertia(fn (Assert $page) => $page->where('pagina', null));

        $this->actingAs($this->plataforma())->post(route('studio.paginas.publicar', $inicio));

        $this->get('/')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('welcome')
            ->where('pagina.titulo', 'Inicio')
            ->has('pagina.bloques', 1));
    }

    public function test_las_paginas_extra_solo_se_ven_publicadas(): void
    {
        $pagina = $this->pagina(['en_menu' => true]);

        $this->get('/p/precios')->assertNotFound();

        $this->actingAs($this->plataforma())->post(route('studio.paginas.publicar', $pagina));

        $this->get('/p/precios')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('publico/pagina')
            ->where('pagina.slug', 'precios')
            ->where('menu.0.href', '/p/precios'));

        $this->get('/p/no-existe')->assertNotFound();
    }

    public function test_la_lista_blanca_coincide_con_el_registro_de_bloques(): void
    {
        $registro = resource_path('js/components/comercial/bloques/registro.ts');

        if (! is_file($registro)) {
            $this->markTestSkipped('El registro de bloques aún no existe.');
        }

        $codigo = (string) file_get_contents($registro);
        preg_match('/export const bloques[^=]*=\s*\{(.*?)\n\};/s', $codigo, $m);
        preg_match_all("/^ {4}'?([a-z0-9-]+)'?\s*:\s*\{/m", $m[1] ?? '', $claves);
        $this->assertNotEmpty($claves[1]);

        $faltantes = array_diff($claves[1], config('studio.tipos_bloque'));
        $this->assertSame([], array_values($faltantes), 'Agrega estos tipos a config/studio.php: '.implode(', ', $faltantes));
        $sobrantes = array_diff(config('studio.tipos_bloque'), $claves[1]);
        $this->assertSame([], array_values($sobrantes), 'Quita estos tipos de config/studio.php: '.implode(', ', $sobrantes));
    }
}
