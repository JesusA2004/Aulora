<?php

namespace Tests\Feature\Plataforma;

use App\Enums\EstadoInstitucion;
use App\Models\Actividad;
use App\Models\Institucion;
use App\Models\Plan;
use App\Models\SolicitudDemo;
use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\ConInstitucion;
use Tests\TestCase;

class PlataformaTest extends TestCase
{
    use ConInstitucion, RefreshDatabase;

    private function plan(array $atributos = []): Plan
    {
        return Plan::query()->create([
            'clave' => 'esencial',
            'nombre' => 'Esencial',
            'limite_alumnos' => 400,
            'limite_usuarios' => 10,
            'limite_planteles' => 1,
            'modulos' => ['control_escolar'],
            ...$atributos,
        ]);
    }

    public function test_usuario_institucional_recibe_403(): void
    {
        [, $director] = $this->institucionConUsuario('Dirección');

        foreach (['plataforma.inicio', 'plataforma.instituciones.index', 'plataforma.planes.index', 'plataforma.solicitudes.index'] as $ruta) {
            $this->actingAs($director)->get(route($ruta))->assertForbidden();
        }
    }

    public function test_resumen_con_estadisticas(): void
    {
        $this->institucionConUsuario('Dirección');
        $this->institucionConUsuario('Dirección', ['estado' => EstadoInstitucion::Prueba, 'prueba_hasta' => now()->addDays(3)->toDateString()]);
        SolicitudDemo::query()->create(['nombre' => 'Ana', 'correo' => 'ana@x.mx', 'institucion' => 'Colegio Sol']);

        $this->actingAs(User::factory()->plataforma()->create())
            ->get(route('plataforma.inicio'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('plataforma/inicio')
                ->where('indicadores.instituciones', 2)
                ->where('indicadores.solicitudes_nuevas', 1)
                ->has('altasPorMes', 12)
                ->has('pruebasPorVencer', 1)
                ->has('solicitudesNuevas', 1));
    }

    public function test_alta_de_institucion_con_director_y_contrasena_temporal(): void
    {
        $plan = $this->plan();
        $admin = User::factory()->plataforma()->create();

        $respuesta = $this->actingAs($admin)->post(route('plataforma.instituciones.store'), [
            'nombre' => 'Colegio del Sol',
            'nombre_corto' => 'Del Sol',
            'plan_id' => $plan->id,
            'estado' => 'prueba',
            'modulos_propios' => false,
            'director' => ['name' => 'Ana', 'apellidos' => 'Rivas', 'email' => 'ana@delsol.mx', 'acceso' => 'contrasena'],
        ]);

        $institucion = Institucion::query()->where('nombre', 'Colegio del Sol')->firstOrFail();
        $respuesta->assertSessionHasNoErrors()
            ->assertRedirect(route('plataforma.instituciones.show', $institucion))
            ->assertInertiaFlash('credenciales.correo', 'ana@delsol.mx');

        $director = User::query()->where('email', 'ana@delsol.mx')->firstOrFail();
        $this->assertSame($institucion->id, $director->institucion_id);
        $this->assertSame(EstadoInstitucion::Prueba, $institucion->estado);
        $this->assertNotNull($institucion->prueba_hasta);
        $this->enInstitucion($institucion, fn () => $this->assertTrue($director->hasRole('Dirección')));

        $this->actingAs($admin)->get(route('plataforma.instituciones.show', $institucion))->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('plataforma/instituciones/show')->has('usuarios', 1)->where('uso.usuarios.usados', 1));
    }

    public function test_alta_con_enlace_envia_correo(): void
    {
        Notification::fake();
        $plan = $this->plan();

        $this->actingAs(User::factory()->plataforma()->create())->post(route('plataforma.instituciones.store'), [
            'nombre' => 'Instituto Luna',
            'nombre_corto' => 'Luna',
            'plan_id' => $plan->id,
            'estado' => 'activa',
            'director' => ['name' => 'Beto', 'email' => 'beto@luna.mx', 'acceso' => 'enlace'],
        ])->assertSessionHasNoErrors();

        Notification::assertSentTo(User::query()->where('email', 'beto@luna.mx')->first(), ResetPassword::class);
    }

    public function test_edita_plan_limites_modulos_y_dominio(): void
    {
        $plan = $this->plan();
        [$colegio] = $this->institucionConUsuario('Dirección', ['plan_id' => $plan->id]);

        $this->actingAs(User::factory()->plataforma()->create())->put(route('plataforma.instituciones.update', $colegio), [
            'nombre' => $colegio->nombre,
            'nombre_corto' => $colegio->nombre_corto,
            'plan_id' => $plan->id,
            'dominio' => 'Sistema.Colegio.MX',
            'limite_usuarios' => 3,
            'modulos_propios' => true,
            'modulos' => ['control_escolar', 'finanzas'],
        ])->assertSessionHasNoErrors();

        $colegio->refresh();
        $this->assertSame('sistema.colegio.mx', $colegio->dominio);
        $this->assertSame(3, $colegio->limite('usuarios'));
        $this->assertSame(['control_escolar', 'finanzas'], $colegio->modulosActivos());

        $this->actingAs(User::factory()->plataforma()->create())->put(route('plataforma.instituciones.update', $colegio), [
            'nombre' => $colegio->nombre,
            'nombre_corto' => $colegio->nombre_corto,
            'plan_id' => $plan->id,
            'modulos_propios' => false,
        ])->assertSessionHasNoErrors();
        $this->assertSame(['control_escolar'], $colegio->fresh()->modulosActivos());
    }

    public function test_suspender_corta_el_acceso_y_reactivar_lo_devuelve(): void
    {
        [$colegio, $director] = $this->institucionConUsuario('Dirección');
        $admin = User::factory()->plataforma()->create();

        $this->actingAs($admin)->patch(route('plataforma.instituciones.estado', $colegio), ['accion' => 'suspender'])
            ->assertSessionHasErrors('motivo');

        $this->actingAs($admin)->patch(route('plataforma.instituciones.estado', $colegio), ['accion' => 'suspender', 'motivo' => 'Adeudo de tres meses'])
            ->assertSessionHasNoErrors();

        $colegio->refresh();
        $this->assertSame(EstadoInstitucion::Suspendida, $colegio->estado);
        $this->assertSame('Adeudo de tres meses', $colegio->motivo_suspension);
        $this->assertTrue(Actividad::query()->where('subject_id', $colegio->id)->where('event', 'estado')->whereNull('institucion_id')->exists());

        $this->actingAs($director)->get(route('inicio'))->assertRedirect(route('login'));
        $this->assertGuest();

        $this->actingAs($admin)->patch(route('plataforma.instituciones.estado', $colegio), ['accion' => 'reactivar'])->assertSessionHasNoErrors();
        $this->assertSame(EstadoInstitucion::Activa, $colegio->fresh()->estado);
        $this->actingAs($director->fresh())->get(route('inicio'))->assertOk();
    }

    public function test_transicion_invalida_se_rechaza(): void
    {
        [$colegio] = $this->institucionConUsuario('Dirección');

        $this->actingAs(User::factory()->plataforma()->create())
            ->patch(route('plataforma.instituciones.estado', $colegio), ['accion' => 'activar'])
            ->assertSessionHasErrors('accion');
    }

    public function test_listado_con_uso_por_institucion(): void
    {
        $this->institucionConUsuario('Dirección', ['limite_usuarios' => 5]);

        $this->actingAs(User::factory()->plataforma()->create())
            ->get(route('plataforma.instituciones.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('instituciones.data', 1)
                ->where('instituciones.data.0.uso.usuarios.usados', 1)
                ->where('instituciones.data.0.uso.usuarios.limite', 5));
    }

    public function test_crud_de_planes(): void
    {
        $admin = User::factory()->plataforma()->create();

        $this->actingAs($admin)->post(route('plataforma.planes.store'), [
            'clave' => 'Plus Anual',
            'nombre' => 'Plus',
            'precio_mensual' => 2499.5,
            'limite_alumnos' => 800,
            'modulos' => ['control_escolar', 'finanzas'],
            'activo' => true,
        ])->assertSessionHasNoErrors();

        $plan = Plan::query()->where('clave', 'plus_anual')->firstOrFail();
        $this->assertSame('2499.50', $plan->precio_mensual);

        $this->actingAs($admin)->put(route('plataforma.planes.update', $plan), [
            'clave' => 'plus_anual',
            'nombre' => 'Plus',
            'precio_mensual' => null,
            'modulos' => ['modulo_inventado'],
        ])->assertSessionHasErrors('modulos.0');

        $this->actingAs($admin)->put(route('plataforma.planes.update', $plan), [
            'clave' => 'plus_anual',
            'nombre' => 'Plus',
            'precio_mensual' => null,
            'modulos' => ['control_escolar'],
        ])->assertSessionHasNoErrors();
        $this->assertNull($plan->fresh()->precio_mensual);

        Institucion::factory()->create(['plan_id' => $plan->id]);
        $this->actingAs($admin)->delete(route('plataforma.planes.destroy', $plan))->assertSessionHasErrors('plan');

        $libre = $this->plan(['clave' => 'libre']);
        $this->actingAs($admin)->delete(route('plataforma.planes.destroy', $libre))->assertSessionHasNoErrors();
        $this->assertNull($libre->fresh());
    }

    public function test_bandeja_de_solicitudes_con_estado_y_notas(): void
    {
        $admin = User::factory()->plataforma()->create();
        $solicitud = SolicitudDemo::query()->create(['nombre' => 'Ana', 'correo' => 'ana@x.mx', 'institucion' => 'Colegio Sol']);

        $this->actingAs($admin)->patch(route('plataforma.solicitudes.update', $solicitud), ['estado' => 'demo_agendada'])->assertSessionHasNoErrors();
        $this->actingAs($admin)->patch(route('plataforma.solicitudes.update', $solicitud), ['estado' => 'inventado'])->assertSessionHasErrors('estado');
        $this->actingAs($admin)->post(route('plataforma.solicitudes.notas.store', $solicitud), ['nota' => 'Demo el jueves 10:00'])->assertSessionHasNoErrors();

        $this->assertSame('demo_agendada', $solicitud->fresh()->estado);

        $this->actingAs($admin)
            ->get(route('plataforma.solicitudes.index', ['estado' => 'demo_agendada']))
            ->assertInertia(fn (Assert $page) => $page
                ->component('plataforma/solicitudes/index')
                ->has('solicitudes.data', 1)
                ->has('solicitudes.data.0.seguimiento', 2)
                ->where('solicitudes.data.0.seguimiento.0.texto', 'Demo el jueves 10:00'));
    }
}
