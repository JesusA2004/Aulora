<?php

namespace Tests\Concerns;

use App\Models\Institucion;
use App\Models\User;
use App\Services\Plataforma\ProvisionarInstitucion;
use App\Support\Tenancy\InstitucionActual;
use Closure;

/**
 * Ayudas para pruebas multi-institución.
 *
 *   [$colegio, $director] = $this->institucionConUsuario('Dirección');
 *   $this->actingAs($director)->get('/alumnos')->assertOk();
 *   $this->enInstitucion($colegio, fn () => Alumno::factory()->create());
 */
trait ConInstitucion
{
    /**
     * Crea una institución con sus roles base y un usuario con el rol indicado.
     *
     * @param  array<string, mixed>  $atributos
     * @return array{0: Institucion, 1: User}
     */
    protected function institucionConUsuario(string $rol = 'Dirección', array $atributos = []): array
    {
        $institucion = Institucion::factory()->create($atributos);
        $provisionar = app(ProvisionarInstitucion::class);
        ProvisionarInstitucion::asegurarPermisos();
        $provisionar->crearRolesBase($institucion);

        $usuario = $this->enInstitucion($institucion, function () use ($institucion, $rol): User {
            $usuario = User::factory()->create(['institucion_id' => $institucion->id]);
            $usuario->assignRole($rol);

            return $usuario;
        });

        return [$institucion, $usuario];
    }

    /**
     * Ejecuta dentro de una institución (crear datos de prueba).
     *
     * @template T
     *
     * @param  Closure(): T  $callback
     * @return T
     */
    protected function enInstitucion(Institucion $institucion, Closure $callback): mixed
    {
        return app(InstitucionActual::class)->dentroDe($institucion, $callback);
    }
}
