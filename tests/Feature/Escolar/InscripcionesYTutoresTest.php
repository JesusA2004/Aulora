<?php

namespace Tests\Feature\Escolar;

use App\Enums\EstadoInscripcion;
use App\Models\Alumno;
use App\Models\CicloEscolar;
use App\Models\Grado;
use App\Models\Grupo;
use App\Models\Inscripcion;
use App\Models\Institucion;
use App\Models\Plantel;
use App\Models\Tutor;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\ConInstitucion;
use Tests\TestCase;

class InscripcionesYTutoresTest extends TestCase
{
    use ConInstitucion, RefreshDatabase;

    /**
     * @return array{plantel: Plantel, grado: Grado, ciclo: CicloEscolar}
     */
    private function base(Institucion $institucion): array
    {
        return $this->enInstitucion($institucion, function (): array {
            $plantel = Plantel::factory()->create();
            $grado = Grado::factory()->create(['plantel_id' => $plantel->id, 'nombre' => '1°']);
            $ciclo = CicloEscolar::factory()->create(['nombre' => '2026-2027', 'actual' => true]);

            return compact('plantel', 'grado', 'ciclo');
        });
    }

    private function grupo(Institucion $institucion, Grado $grado, CicloEscolar $ciclo, string $nombre = 'A', int $cupo = 30): Grupo
    {
        return $this->enInstitucion($institucion, fn () => Grupo::factory()->create([
            'plantel_id' => $grado->plantel_id, 'grado_id' => $grado->id, 'ciclo_escolar_id' => $ciclo->id, 'nombre' => $nombre, 'cupo' => $cupo,
        ]));
    }

    public function test_inscribir_alumno_existente_y_no_en_grupo_de_otra_institucion(): void
    {
        [$a, $usuario] = $this->institucionConUsuario('Control escolar');
        [$b] = $this->institucionConUsuario();
        ['grado' => $grado, 'ciclo' => $ciclo, 'plantel' => $plantel] = $this->base($a);
        ['grado' => $gradoB, 'ciclo' => $cicloB] = $this->base($b);
        $grupo = $this->grupo($a, $grado, $ciclo);
        $grupoB = $this->grupo($b, $gradoB, $cicloB);
        $alumno = $this->enInstitucion($a, fn () => Alumno::factory()->create(['plantel_id' => $plantel->id]));
        $alumnoB = $this->enInstitucion($b, fn () => Alumno::factory()->create());

        $this->actingAs($usuario)->post('/inscripciones', ['alumno_id' => $alumno->id, 'grupo_id' => $grupoB->id, 'tipo' => 'nuevo_ingreso'])
            ->assertSessionHasErrors('grupo_id');
        $this->actingAs($usuario)->post('/inscripciones', ['alumno_id' => $alumnoB->id, 'grupo_id' => $grupo->id, 'tipo' => 'nuevo_ingreso'])
            ->assertSessionHasErrors('alumno_id');

        $this->actingAs($usuario)->post('/inscripciones', ['alumno_id' => $alumno->id, 'grupo_id' => $grupo->id, 'tipo' => 'nuevo_ingreso'])
            ->assertSessionHasNoErrors();
        $this->actingAs($usuario)->post('/inscripciones', ['alumno_id' => $alumno->id, 'grupo_id' => $grupo->id, 'tipo' => 'nuevo_ingreso'])
            ->assertSessionHasErrors('alumno_id');

        $this->actingAs($usuario)->get('/inscripciones')
            ->assertOk()
            ->assertInertia(fn (Assert $p) => $p->component('inscripciones/index')
                ->has('inscripciones.data', 1)
                ->where('resumen.activas', 1)
                ->where('inscripciones.data.0.alumno.id', $alumno->id));

        $this->assertSame(0, $this->enInstitucion($b, fn () => Inscripcion::query()->count()));
    }

    public function test_reinscripcion_masiva_al_siguiente_ciclo(): void
    {
        [$a, $usuario] = $this->institucionConUsuario('Control escolar');
        ['grado' => $grado, 'ciclo' => $ciclo, 'plantel' => $plantel] = $this->base($a);
        $siguiente = $this->enInstitucion($a, fn () => CicloEscolar::factory()->create(['nombre' => '2027-2028']));
        $origen = $this->grupo($a, $grado, $ciclo);
        $destino = $this->grupo($a, $grado, $siguiente, 'A', 2);
        $alumnos = $this->enInstitucion($a, function () use ($plantel, $origen) {
            return Alumno::factory()->count(3)->create(['plantel_id' => $plantel->id])->each(fn (Alumno $al) => Inscripcion::query()->create([
                'alumno_id' => $al->id, 'ciclo_escolar_id' => $origen->ciclo_escolar_id, 'grupo_id' => $origen->id,
                'tipo' => 'nuevo_ingreso', 'estado' => 'activa', 'fecha' => now()->toDateString(),
            ]));
        });

        $this->actingAs($usuario)->getJson("/inscripciones/grupos/{$origen->id}/alumnos")->assertOk()->assertJsonCount(3);

        // Cupo de 2: los tres no caben.
        $this->actingAs($usuario)->post('/inscripciones/reinscripcion', ['grupo_origen_id' => $origen->id, 'grupo_destino_id' => $destino->id])
            ->assertSessionHasErrors('grupo_id');

        $this->actingAs($usuario)->post('/inscripciones/reinscripcion', [
            'grupo_origen_id' => $origen->id, 'grupo_destino_id' => $destino->id, 'alumnos' => [$alumnos[0]->id, $alumnos[1]->id],
        ])->assertSessionHasNoErrors();

        $this->enInstitucion($a, function () use ($alumnos, $destino, $origen): void {
            $this->assertSame(2, $destino->inscripcionesActivas()->count());
            $this->assertSame(1, $origen->inscripcionesActivas()->count());
            $this->assertSame(EstadoInscripcion::Concluida, Inscripcion::query()->where('alumno_id', $alumnos[0]->id)->where('grupo_id', $origen->id)->first()->estado);
        });

        // Mismo ciclo: no permitido.
        $mismoCiclo = $this->grupo($a, $grado, $ciclo, 'B');
        $this->actingAs($usuario)->post('/inscripciones/reinscripcion', ['grupo_origen_id' => $origen->id, 'grupo_destino_id' => $mismoCiclo->id])
            ->assertSessionHasErrors('grupo_destino_id');
    }

    public function test_baja_de_inscripcion_y_permisos(): void
    {
        [$a, $usuario] = $this->institucionConUsuario('Control escolar');
        [, $caja] = $this->institucionConUsuario('Caja');
        ['grado' => $grado, 'ciclo' => $ciclo, 'plantel' => $plantel] = $this->base($a);
        $grupo = $this->grupo($a, $grado, $ciclo);
        $inscripcion = $this->enInstitucion($a, fn () => Inscripcion::query()->create([
            'alumno_id' => Alumno::factory()->create(['plantel_id' => $plantel->id])->id, 'ciclo_escolar_id' => $ciclo->id, 'grupo_id' => $grupo->id,
            'tipo' => 'nuevo_ingreso', 'estado' => 'activa', 'fecha' => now()->toDateString(),
        ]));

        $this->actingAs($caja)->get('/inscripciones')->assertForbidden();

        $this->actingAs($usuario)->post("/inscripciones/{$inscripcion->id}/baja", ['fecha' => '2026-12-01', 'motivo' => 'Cambio de escuela'])
            ->assertSessionHasNoErrors();
        $this->assertSame(EstadoInscripcion::Baja, $this->enInstitucion($a, fn () => $inscripcion->fresh())->estado);
    }

    public function test_tutores_listado_detalle_y_aislamiento(): void
    {
        [$a, $usuario] = $this->institucionConUsuario('Control escolar');
        [$b] = $this->institucionConUsuario();
        $tutor = $this->enInstitucion($a, function (): Tutor {
            $tutor = Tutor::factory()->create(['nombre' => 'Gabriela', 'apellidos' => 'Ortiz']);
            $tutor->alumnos()->attach(Alumno::factory()->create()->id, ['parentesco' => 'Madre', 'responsable_pago' => true]);

            return $tutor;
        });
        $ajeno = $this->enInstitucion($b, fn () => Tutor::factory()->create(['nombre' => 'Gabriela', 'apellidos' => 'Ortiz']));

        $this->actingAs($usuario)->get('/tutores?buscar=Gabriela')
            ->assertOk()
            ->assertInertia(fn (Assert $p) => $p->component('tutores/index')->has('tutores.data', 1)->where('tutores.data.0.id', $tutor->id)->where('tutores.data.0.responsable_pago', true));

        $this->actingAs($usuario)->get("/tutores/{$tutor->id}")
            ->assertInertia(fn (Assert $p) => $p->component('tutores/show')->has('alumnos', 1)->where('alumnos.0.parentesco', 'Madre'));

        $this->actingAs($usuario)->get("/tutores/{$ajeno->id}")->assertNotFound();
        $this->actingAs($usuario)->put("/tutores/{$ajeno->id}", ['nombre' => 'X'])->assertNotFound();
        $this->actingAs($usuario)->getJson('/tutores/buscar?q=Gabriela')->assertJsonCount(1);

        $this->actingAs($usuario)->put("/tutores/{$tutor->id}", ['nombre' => 'Gabriela', 'apellidos' => 'Ortiz Paz', 'telefono' => '3311112222'])
            ->assertSessionHasNoErrors();
        $this->assertSame('3311112222', $this->enInstitucion($a, fn () => $tutor->fresh())->telefono);
    }
}
