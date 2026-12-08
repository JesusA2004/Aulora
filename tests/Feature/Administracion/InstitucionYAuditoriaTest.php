<?php

namespace Tests\Feature\Administracion;

use App\Models\Actividad;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\ConInstitucion;
use Tests\TestCase;

class InstitucionYAuditoriaTest extends TestCase
{
    use ConInstitucion, RefreshDatabase;

    public function test_muestra_identidad_plan_y_uso(): void
    {
        [, $director] = $this->institucionConUsuario('Dirección', ['limite_usuarios' => 7]);

        $this->actingAs($director)
            ->get(route('administracion.institucion.edit'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('administracion/institucion')
                ->where('uso.usuarios.usados', 1)
                ->where('uso.usuarios.limite', 7)
                ->has('modulos'));
    }

    public function test_actualiza_datos_y_registra_cambios(): void
    {
        [$colegio, $director] = $this->institucionConUsuario('Dirección');

        $this->actingAs($director)
            ->put(route('administracion.institucion.update'), [
                'nombre' => 'Colegio Nuevo',
                'nombre_corto' => 'Nuevo',
                'rfc' => 'eva0908153k1',
                'telefono' => '33 1234 5678',
                'color_primario' => '#2d3a5c',
                'color_acento' => '#C98B5B',
            ])
            ->assertSessionHasNoErrors();

        $colegio->refresh();
        $this->assertSame('EVA0908153K1', $colegio->rfc);
        $this->assertSame('#2D3A5C', $colegio->color_primario);

        $registro = $this->enInstitucion($colegio, fn () => Actividad::query()->where('log_name', 'institucion')->latest('id')->first());
        $this->assertSame('Colegio Nuevo', $registro->attribute_changes['attributes']['nombre']);
    }

    public function test_valida_rfc_y_colores(): void
    {
        [, $director] = $this->institucionConUsuario('Dirección');

        $this->actingAs($director)
            ->put(route('administracion.institucion.update'), ['nombre' => 'X', 'nombre_corto' => 'X', 'rfc' => 'NOVALIDO', 'color_primario' => 'verde', 'color_acento' => '#FFF'])
            ->assertSessionHasErrors(['rfc', 'color_primario', 'color_acento']);
    }

    public function test_sube_y_quita_logotipo_en_disco_privado(): void
    {
        Storage::fake('local');
        [$colegio, $director] = $this->institucionConUsuario('Dirección');

        $this->actingAs($director)
            ->post(route('administracion.institucion.logo.store'), ['logo' => UploadedFile::fake()->image('logo.png', 300, 300)])
            ->assertSessionHasNoErrors();

        $ruta = $colegio->fresh()->logo_path;
        $this->assertStringStartsWith("instituciones/{$colegio->id}/marca/", $ruta);
        Storage::disk('local')->assertExists($ruta);
        $this->get(route('institucion.logo', $colegio->slug))->assertOk();

        $this->actingAs($director)->delete(route('administracion.institucion.logo.destroy'))->assertSessionHasNoErrors();
        $this->assertNull($colegio->fresh()->logo_path);
        Storage::disk('local')->assertMissing($ruta);
    }

    public function test_bitacora_aislada_y_filtrable(): void
    {
        [$colegio, $director] = $this->institucionConUsuario('Dirección');
        [$otro] = $this->institucionConUsuario('Dirección');

        $this->enInstitucion($colegio, fn () => activity('usuarios')->causedBy($director)->log('Acción propia'));
        $this->enInstitucion($colegio, fn () => activity('roles')->log('Otra acción propia'));
        $this->enInstitucion($otro, fn () => activity('usuarios')->log('Acción ajena'));

        $this->actingAs($director)
            ->get(route('administracion.auditoria'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('administracion/auditoria')
                ->has('actividades.data', 2)
                ->where('actividades.data', fn ($datos) => collect($datos)->pluck('descripcion')->doesntContain('Acción ajena')));

        $this->actingAs($director)
            ->get(route('administracion.auditoria', ['modulo' => 'usuarios', 'usuario' => $director->id, 'desde' => now()->toDateString(), 'hasta' => now()->toDateString()]))
            ->assertInertia(fn (Assert $page) => $page
                ->has('actividades.data', 1)
                ->where('actividades.data.0.descripcion', 'Acción propia')
                ->where('actividades.data.0.usuario.email', $director->email));
    }
}
