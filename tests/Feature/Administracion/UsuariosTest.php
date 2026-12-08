<?php

namespace Tests\Feature\Administracion;

use App\Models\Actividad;
use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;
use Tests\Concerns\ConInstitucion;
use Tests\TestCase;

class UsuariosTest extends TestCase
{
    use ConInstitucion, RefreshDatabase;

    private function rolId(int $institucionId, string $nombre): int
    {
        return (int) Role::query()->where('institucion_id', $institucionId)->where('name', $nombre)->value('id');
    }

    public function test_direccion_ve_solo_usuarios_de_su_institucion(): void
    {
        [$colegio, $director] = $this->institucionConUsuario('Dirección');
        [, $ajeno] = $this->institucionConUsuario('Dirección');

        $this->actingAs($director)
            ->get(route('administracion.usuarios.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('administracion/usuarios/index')
                ->has('usuarios.data', 1)
                ->where('usuarios.data.0.email', $director->email)
                ->has('roles', 5));

        $this->assertNotSame($colegio->id, $ajeno->institucion_id);
    }

    public function test_sin_permiso_no_entra(): void
    {
        [, $caja] = $this->institucionConUsuario('Caja');

        $this->actingAs($caja)->get(route('administracion.usuarios.index'))->assertForbidden();
        $this->actingAs($caja)->get(route('administracion.roles.index'))->assertForbidden();
        $this->actingAs($caja)->get(route('administracion.auditoria'))->assertForbidden();
        $this->actingAs($caja)->get(route('administracion.institucion.edit'))->assertForbidden();
    }

    public function test_invita_usuario_con_enlace_y_registra_bitacora(): void
    {
        Notification::fake();
        [$colegio, $director] = $this->institucionConUsuario('Dirección');

        $this->actingAs($director)
            ->post(route('administracion.usuarios.store'), [
                'name' => 'Lucía',
                'apellidos' => 'Ortega',
                'email' => 'Lucia@Colegio.mx',
                'roles' => [$this->rolId($colegio->id, 'Caja')],
                'acceso' => 'enlace',
            ])
            ->assertSessionHasNoErrors();

        $nuevo = User::query()->where('email', 'lucia@colegio.mx')->firstOrFail();
        $this->assertSame($colegio->id, $nuevo->institucion_id);
        $this->enInstitucion($colegio, fn () => $this->assertTrue($nuevo->hasRole('Caja')));
        Notification::assertSentTo($nuevo, ResetPassword::class);

        $this->enInstitucion($colegio, fn () => $this->assertTrue(
            Actividad::query()->where('log_name', 'usuarios')->where('subject_id', $nuevo->id)->where('event', 'created')->exists()
        ));
    }

    public function test_contrasena_temporal_se_entrega_una_vez(): void
    {
        [$colegio, $director] = $this->institucionConUsuario('Dirección');

        $this->actingAs($director)
            ->post(route('administracion.usuarios.store'), [
                'name' => 'Héctor',
                'email' => 'hector@colegio.mx',
                'roles' => [$this->rolId($colegio->id, 'Consulta')],
                'acceso' => 'contrasena',
            ])
            ->assertSessionHasNoErrors()
            ->assertInertiaFlash('credenciales.correo', 'hector@colegio.mx');
    }

    public function test_no_puede_asignar_roles_de_otra_institucion(): void
    {
        [, $director] = $this->institucionConUsuario('Dirección');
        [$otro] = $this->institucionConUsuario('Dirección');

        $this->actingAs($director)
            ->post(route('administracion.usuarios.store'), [
                'name' => 'Intruso',
                'email' => 'intruso@colegio.mx',
                'roles' => [$this->rolId($otro->id, 'Dirección')],
                'acceso' => 'enlace',
            ])
            ->assertSessionHasErrors('roles.0');

        $this->assertDatabaseMissing('users', ['email' => 'intruso@colegio.mx']);
    }

    public function test_respeta_el_limite_de_usuarios_del_plan(): void
    {
        [$colegio, $director] = $this->institucionConUsuario('Dirección', ['limite_usuarios' => 1]);

        $this->actingAs($director)
            ->post(route('administracion.usuarios.store'), [
                'name' => 'Extra',
                'email' => 'extra@colegio.mx',
                'roles' => [$this->rolId($colegio->id, 'Caja')],
                'acceso' => 'enlace',
            ])
            ->assertSessionHasErrors('limite');

        $this->assertDatabaseMissing('users', ['email' => 'extra@colegio.mx']);
    }

    public function test_no_se_puede_desactivar_a_si_mismo_ni_quitar_la_ultima_direccion(): void
    {
        [$colegio, $director] = $this->institucionConUsuario('Dirección');

        $this->actingAs($director)
            ->patch(route('administracion.usuarios.estado', $director->id), ['activo' => false])
            ->assertSessionHasErrors('activo');

        $this->actingAs($director)
            ->put(route('administracion.usuarios.update', $director->id), [
                'name' => $director->name,
                'email' => $director->email,
                'roles' => [$this->rolId($colegio->id, 'Caja')],
            ])
            ->assertSessionHasErrors('roles');

        $this->assertTrue($director->fresh()->activo);
    }

    public function test_desactiva_y_el_usuario_pierde_acceso(): void
    {
        [$colegio, $director] = $this->institucionConUsuario('Dirección');
        $caja = $this->enInstitucion($colegio, function () use ($colegio) {
            $u = User::factory()->create(['institucion_id' => $colegio->id]);
            $u->assignRole('Caja');

            return $u;
        });

        $this->actingAs($director)
            ->patch(route('administracion.usuarios.estado', $caja->id), ['activo' => false])
            ->assertSessionHasNoErrors();

        $this->assertFalse($caja->fresh()->activo);
        $this->actingAs($caja->fresh())->get(route('inicio'))->assertRedirect(route('login'));
    }

    public function test_no_puede_editar_usuario_de_otra_institucion(): void
    {
        [$colegio, $director] = $this->institucionConUsuario('Dirección');
        [, $ajeno] = $this->institucionConUsuario('Caja');

        $this->actingAs($director)
            ->put(route('administracion.usuarios.update', $ajeno->id), [
                'name' => 'Cambiado',
                'email' => $ajeno->email,
                'roles' => [$this->rolId($colegio->id, 'Caja')],
            ])
            ->assertNotFound();

        $this->actingAs($director)->patch(route('administracion.usuarios.estado', $ajeno->id), ['activo' => false])->assertNotFound();
        $this->actingAs($director)->post(route('administracion.usuarios.acceso', $ajeno->id))->assertNotFound();
        $this->actingAs($director)->delete(route('administracion.usuarios.dos-pasos', $ajeno->id))->assertNotFound();

        $this->assertNotSame('Cambiado', $ajeno->fresh()->name);
        $this->assertTrue($ajeno->fresh()->activo);
    }

    public function test_reenvia_acceso_y_restablece_dos_pasos(): void
    {
        Notification::fake();
        [$colegio, $director] = $this->institucionConUsuario('Dirección');
        $otro = User::factory()->create([
            'institucion_id' => $colegio->id,
            'two_factor_secret' => encrypt('SECRETO'),
            'two_factor_confirmed_at' => now(),
        ]);

        $this->actingAs($director)->post(route('administracion.usuarios.acceso', $otro->id))->assertSessionHasNoErrors();
        Notification::assertSentTo($otro, ResetPassword::class);

        $this->actingAs($director)->delete(route('administracion.usuarios.dos-pasos', $otro->id))->assertSessionHasNoErrors();
        $this->assertNull($otro->fresh()->two_factor_secret);
        $this->assertNull($otro->fresh()->two_factor_confirmed_at);
    }
}
