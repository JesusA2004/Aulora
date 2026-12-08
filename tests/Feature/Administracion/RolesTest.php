<?php

namespace Tests\Feature\Administracion;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\Models\Role;
use Tests\Concerns\ConInstitucion;
use Tests\TestCase;

class RolesTest extends TestCase
{
    use ConInstitucion, RefreshDatabase;

    public function test_lista_solo_roles_de_la_institucion(): void
    {
        [, $director] = $this->institucionConUsuario('Dirección');
        [$otro] = $this->institucionConUsuario('Dirección');
        Role::create(['name' => 'Secreto ajeno', 'guard_name' => 'web', 'institucion_id' => $otro->id]);

        $this->actingAs($director)
            ->get(route('administracion.roles.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('administracion/roles/index')
                ->has('roles', 5)
                ->where('roles', fn ($roles) => collect($roles)->pluck('nombre')->doesntContain('Secreto ajeno'))
                ->has('catalogo'));
    }

    public function test_crea_edita_y_elimina_rol_personalizado(): void
    {
        [$colegio, $director] = $this->institucionConUsuario('Dirección');

        $this->actingAs($director)
            ->post(route('administracion.roles.store'), ['nombre' => 'Coordinación', 'permisos' => ['alumnos.ver', 'reportes.ver']])
            ->assertSessionHasNoErrors();

        $rol = Role::query()->where('institucion_id', $colegio->id)->where('name', 'Coordinación')->firstOrFail();
        $this->assertEqualsCanonicalizing(['alumnos.ver', 'reportes.ver'], $rol->permissions->pluck('name')->all());

        $this->actingAs($director)
            ->put(route('administracion.roles.update', $rol->id), ['nombre' => 'Coordinación académica', 'permisos' => ['alumnos.ver']])
            ->assertSessionHasNoErrors();
        $this->assertSame(['alumnos.ver'], $rol->fresh()->permissions->pluck('name')->all());

        $this->actingAs($director)->delete(route('administracion.roles.destroy', $rol->id))->assertSessionHasNoErrors();
        $this->assertNull(Role::query()->find($rol->id));
    }

    public function test_no_acepta_permisos_inexistentes(): void
    {
        [$colegio, $director] = $this->institucionConUsuario('Dirección');

        $this->actingAs($director)
            ->post(route('administracion.roles.store'), ['nombre' => 'Hacker', 'permisos' => ['plataforma.todo']])
            ->assertSessionHasErrors('permisos.0');

        $this->assertFalse(Role::query()->where('institucion_id', $colegio->id)->where('name', 'Hacker')->exists());
    }

    public function test_roles_base_protegidos(): void
    {
        [$colegio, $director] = $this->institucionConUsuario('Dirección');
        $caja = Role::query()->where('institucion_id', $colegio->id)->where('name', 'Caja')->firstOrFail();
        $direccion = Role::query()->where('institucion_id', $colegio->id)->where('name', 'Dirección')->firstOrFail();

        $this->actingAs($director)->delete(route('administracion.roles.destroy', $caja->id))->assertSessionHasErrors('rol');
        $this->actingAs($director)
            ->put(route('administracion.roles.update', $direccion->id), ['nombre' => 'Dirección', 'permisos' => []])
            ->assertSessionHasErrors('permisos');
        $this->actingAs($director)
            ->put(route('administracion.roles.update', $caja->id), ['nombre' => 'Tesorería', 'permisos' => []])
            ->assertSessionHasErrors('nombre');

        $this->assertNotNull($caja->fresh());
    }

    public function test_no_puede_tocar_roles_de_otra_institucion(): void
    {
        [, $director] = $this->institucionConUsuario('Dirección');
        [$otro] = $this->institucionConUsuario('Dirección');
        $ajeno = Role::create(['name' => 'Ajeno', 'guard_name' => 'web', 'institucion_id' => $otro->id]);

        $this->actingAs($director)->put(route('administracion.roles.update', $ajeno->id), ['nombre' => 'X', 'permisos' => []])->assertNotFound();
        $this->actingAs($director)->delete(route('administracion.roles.destroy', $ajeno->id))->assertNotFound();
        $this->assertSame('Ajeno', $ajeno->fresh()->name);
    }
}
