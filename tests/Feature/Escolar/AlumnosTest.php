<?php

namespace Tests\Feature\Escolar;

use App\Enums\EstadoInscripcion;
use App\Enums\EstatusAlumno;
use App\Models\Actividad;
use App\Models\Alumno;
use App\Models\CicloEscolar;
use App\Models\Grado;
use App\Models\Grupo;
use App\Models\Inscripcion;
use App\Models\Institucion;
use App\Models\Plantel;
use App\Models\Tutor;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\ConInstitucion;
use Tests\TestCase;

class AlumnosTest extends TestCase
{
    use ConInstitucion, RefreshDatabase;

    /**
     * @return array{plantel: Plantel, ciclo: CicloEscolar, grupo: Grupo}
     */
    private function estructura(Institucion $institucion, int $cupo = 30): array
    {
        return $this->enInstitucion($institucion, function () use ($cupo): array {
            $plantel = Plantel::factory()->create();
            $ciclo = CicloEscolar::factory()->create(['actual' => true]);
            $grado = Grado::factory()->create(['plantel_id' => $plantel->id, 'nombre' => '1°']);
            $grupo = Grupo::factory()->create(['plantel_id' => $plantel->id, 'grado_id' => $grado->id, 'ciclo_escolar_id' => $ciclo->id, 'nombre' => 'A', 'cupo' => $cupo]);

            return compact('plantel', 'ciclo', 'grupo');
        });
    }

    private function inscribir(Institucion $institucion, Alumno $alumno, Grupo $grupo): Inscripcion
    {
        return $this->enInstitucion($institucion, fn () => Inscripcion::query()->create([
            'alumno_id' => $alumno->id, 'ciclo_escolar_id' => $grupo->ciclo_escolar_id, 'grupo_id' => $grupo->id,
            'tipo' => 'nuevo_ingreso', 'estado' => 'activa', 'fecha' => now()->toDateString(),
        ]));
    }

    public function test_el_listado_muestra_solo_alumnos_de_la_institucion(): void
    {
        [$a, $usuario] = $this->institucionConUsuario('Control escolar');
        [$b] = $this->institucionConUsuario();
        $propio = $this->enInstitucion($a, fn () => Alumno::factory()->create(['nombre' => 'Lucía', 'apellido_paterno' => 'Ramírez']));
        $ajeno = $this->enInstitucion($b, fn () => Alumno::factory()->create(['nombre' => 'Lucía', 'apellido_paterno' => 'Ramírez']));

        $this->actingAs($usuario)->get('/alumnos')
            ->assertOk()
            ->assertInertia(fn (Assert $p) => $p->component('alumnos/index')
                ->has('alumnos.data', 1)
                ->where('alumnos.data.0.id', $propio->id));

        $this->actingAs($usuario)->get('/alumnos?buscar=Lucía Ramírez&estatus=todos')
            ->assertInertia(fn (Assert $p) => $p->has('alumnos.data', 1)->where('alumnos.data.0.id', $propio->id));

        $this->actingAs($usuario)->getJson('/alumnos/buscar?q=Ramírez')
            ->assertOk()->assertJsonCount(1)->assertJsonMissing(['id' => $ajeno->id]);
    }

    public function test_alumno_de_otra_institucion_responde_404(): void
    {
        [, $usuario] = $this->institucionConUsuario('Dirección');
        [$b] = $this->institucionConUsuario();
        $ajeno = $this->enInstitucion($b, fn () => Alumno::factory()->create());

        $this->actingAs($usuario)->get("/alumnos/{$ajeno->id}")->assertNotFound();
        $this->actingAs($usuario)->getJson("/alumnos/{$ajeno->id}/resumen")->assertNotFound();
        $this->actingAs($usuario)->put("/alumnos/{$ajeno->id}", ['nombre' => 'X'])->assertNotFound();
        $this->actingAs($usuario)->post("/alumnos/{$ajeno->id}/baja", ['tipo' => 'baja', 'fecha' => '2026-12-01', 'motivo' => 'Cambio'])->assertNotFound();
    }

    public function test_filtros_por_grupo_y_estatus(): void
    {
        [$a, $usuario] = $this->institucionConUsuario('Control escolar');
        ['grupo' => $grupo, 'plantel' => $plantel] = $this->estructura($a);
        [$en, $fuera, $baja] = $this->enInstitucion($a, fn () => [
            Alumno::factory()->create(['plantel_id' => $plantel->id]),
            Alumno::factory()->create(['plantel_id' => $plantel->id]),
            Alumno::factory()->create(['plantel_id' => $plantel->id, 'estatus' => EstatusAlumno::Baja]),
        ]);
        $this->inscribir($a, $en, $grupo);

        $this->actingAs($usuario)->get("/alumnos?grupo={$grupo->id}")
            ->assertInertia(fn (Assert $p) => $p->has('alumnos.data', 1)->where('alumnos.data.0.id', $en->id)
                ->where('alumnos.data.0.grupo.id', $grupo->id));

        $this->actingAs($usuario)->get('/alumnos?estatus=baja')
            ->assertInertia(fn (Assert $p) => $p->has('alumnos.data', 1)->where('alumnos.data.0.id', $baja->id)
                ->where('conteos.activo', 2)->where('conteos.baja', 1));
    }

    public function test_alta_completa_genera_matricula_inscribe_y_vincula_tutor(): void
    {
        [$a, $usuario] = $this->institucionConUsuario('Control escolar');
        ['plantel' => $plantel, 'grupo' => $grupo] = $this->estructura($a);

        $respuesta = $this->actingAs($usuario)->post('/alumnos', [
            'nombre' => 'Mateo',
            'apellido_paterno' => 'Hernández',
            'apellido_materno' => 'Ruiz',
            'curp' => 'heRM150101HJCRZTA1',
            'fecha_nacimiento' => '2015-01-01',
            'sexo' => 'M',
            'plantel_id' => $plantel->id,
            'grupo_id' => $grupo->id,
            'tutor' => [
                'modo' => 'nuevo', 'nombre' => 'Laura', 'apellidos' => 'Ruiz Soto', 'telefono' => '3312345678',
                'parentesco' => 'Madre', 'responsable_pago' => true, 'contacto_emergencia' => true,
            ],
        ]);

        $alumno = $this->enInstitucion($a, fn () => Alumno::query()->with(['tutores', 'inscripcionActual'])->firstOrFail());
        $respuesta->assertRedirect("/alumnos/{$alumno->id}");

        $this->assertSame(now()->format('Y').'0001', $alumno->matricula);
        $this->assertSame('HERM150101HJCRZTA1', $alumno->curp);
        $this->assertSame($grupo->id, $alumno->inscripcionActual?->grupo_id);
        $this->assertCount(1, $alumno->tutores);
        $this->assertTrue((bool) $alumno->tutores->first()->pivot->responsable_pago);
        $this->assertTrue($this->enInstitucion($a, fn () => Actividad::query()->where('subject_id', $alumno->id)->where('description', 'like', 'Alta de alumno%')->exists()));

        // Segunda alta: consecutivo.
        $this->actingAs($usuario)->post('/alumnos', ['nombre' => 'Ana', 'apellido_paterno' => 'Pérez', 'plantel_id' => $plantel->id])->assertSessionHasNoErrors();
        $this->assertTrue($this->enInstitucion($a, fn () => Alumno::query()->where('matricula', now()->format('Y').'0002')->exists()));
    }

    public function test_alta_respeta_limite_de_alumnos_del_plan(): void
    {
        [$a, $usuario] = $this->institucionConUsuario('Dirección', ['limite_alumnos' => 1]);
        ['plantel' => $plantel] = $this->estructura($a);
        $this->enInstitucion($a, fn () => Alumno::factory()->create(['plantel_id' => $plantel->id]));

        $this->actingAs($usuario)->post('/alumnos', ['nombre' => 'Ana', 'apellido_paterno' => 'Pérez', 'plantel_id' => $plantel->id])
            ->assertSessionHasErrors('general');
        $this->assertSame(1, $this->enInstitucion($a, fn () => Alumno::query()->count()));
    }

    public function test_alta_no_acepta_plantel_ni_grupo_de_otra_institucion(): void
    {
        [$a, $usuario] = $this->institucionConUsuario('Control escolar');
        [$b] = $this->institucionConUsuario();
        ['plantel' => $plantelA] = $this->estructura($a);
        ['plantel' => $plantelB, 'grupo' => $grupoB] = $this->estructura($b);
        $tutorB = $this->enInstitucion($b, fn () => Tutor::factory()->create());

        $this->actingAs($usuario)->post('/alumnos', ['nombre' => 'Ana', 'apellido_paterno' => 'Pérez', 'plantel_id' => $plantelB->id])
            ->assertSessionHasErrors('plantel_id');
        $this->actingAs($usuario)->post('/alumnos', [
            'nombre' => 'Ana', 'apellido_paterno' => 'Pérez', 'plantel_id' => $plantelA->id, 'grupo_id' => $grupoB->id,
            'tutor' => ['modo' => 'existente', 'id' => $tutorB->id, 'parentesco' => 'Madre'],
        ])->assertSessionHasErrors(['grupo_id', 'tutor.id']);
        $this->assertSame(0, $this->enInstitucion($a, fn () => Alumno::query()->count()));
    }

    public function test_caja_no_puede_crear_alumnos(): void
    {
        [$a, $caja] = $this->institucionConUsuario('Caja');
        ['plantel' => $plantel] = $this->estructura($a);

        $this->actingAs($caja)->get('/alumnos')->assertOk();
        $this->actingAs($caja)->get('/alumnos/nuevo')->assertForbidden();
        $this->actingAs($caja)->post('/alumnos', ['nombre' => 'Ana', 'apellido_paterno' => 'Pérez', 'plantel_id' => $plantel->id])->assertForbidden();
        $this->actingAs($caja)->post('/alumnos/cambiar-grupo', ['alumnos' => [1], 'grupo_id' => 1])->assertForbidden();
    }

    public function test_datos_sensibles_se_enmascaran_sin_permiso(): void
    {
        [$a, $caja] = $this->institucionConUsuario('Caja');
        $escolar = $this->enInstitucion($a, function () use ($a): User {
            $u = User::factory()->create(['institucion_id' => $a->id]);
            $u->assignRole('Control escolar');

            return $u;
        });
        $alumno = $this->enInstitucion($a, function (): Alumno {
            $alumno = Alumno::factory()->create(['curp' => 'HERM150101HJCRZTA1', 'tipo_sangre' => 'O+', 'alergias' => 'Penicilina']);
            $alumno->tutores()->attach(Tutor::factory()->create(['telefono' => '3312345678'])->id, ['parentesco' => 'Madre']);

            return $alumno;
        });

        $this->actingAs($caja)->get("/alumnos/{$alumno->id}")
            ->assertInertia(fn (Assert $p) => $p->where('alumno.curp', 'HERM••••••••••••A1')
                ->where('alumno.fecha_nacimiento', null)
                ->where('alumno.alergias', null)
                ->where('alumno.tipo_sangre', null)
                ->where('alumno.tutores.0.telefono', '••••••5678')
                ->where('datosSensibles', false));

        $this->actingAs($escolar)->get("/alumnos/{$alumno->id}")
            ->assertInertia(fn (Assert $p) => $p->where('alumno.curp', 'HERM150101HJCRZTA1')
                ->where('alumno.alergias', 'Penicilina')
                ->where('alumno.tutores.0.telefono', '3312345678'));

        // Sin permiso, buscar por CURP no la revela.
        $this->actingAs($caja)->get('/alumnos?buscar=HERM150101')->assertInertia(fn (Assert $p) => $p->has('alumnos.data', 0));
    }

    public function test_edicion_y_baja_con_inscripcion_activa(): void
    {
        [$a, $usuario] = $this->institucionConUsuario('Control escolar');
        ['grupo' => $grupo, 'plantel' => $plantel] = $this->estructura($a);
        $alumno = $this->enInstitucion($a, fn () => Alumno::factory()->create(['plantel_id' => $plantel->id]));
        $inscripcion = $this->inscribir($a, $alumno, $grupo);

        $this->actingAs($usuario)->put("/alumnos/{$alumno->id}", [
            'nombre' => 'Renata', 'apellido_paterno' => 'Luna', 'matricula' => $alumno->matricula, 'plantel_id' => $plantel->id,
        ])->assertSessionHasNoErrors();
        $this->assertSame('Renata', $this->enInstitucion($a, fn () => $alumno->fresh())->nombre);

        $this->actingAs($usuario)->post("/alumnos/{$alumno->id}/baja", ['tipo' => 'baja', 'fecha' => '2026-12-01', 'motivo' => 'Cambio de ciudad'])
            ->assertSessionHasNoErrors();

        $alumno = $this->enInstitucion($a, fn () => $alumno->fresh());
        $this->assertSame(EstatusAlumno::Baja, $alumno->estatus);
        $this->assertSame('Cambio de ciudad', $alumno->motivo_baja);
        $this->assertSame(EstadoInscripcion::Baja, $this->enInstitucion($a, fn () => $inscripcion->fresh())->estado);

        // Reactivación con reingreso al mismo ciclo.
        $this->actingAs($usuario)->post("/alumnos/{$alumno->id}/reactivar", ['grupo_id' => $grupo->id])->assertSessionHasNoErrors();
        $this->assertSame(EstatusAlumno::Activo, $this->enInstitucion($a, fn () => $alumno->fresh())->estatus);
        $this->assertSame(EstadoInscripcion::Activa, $this->enInstitucion($a, fn () => $inscripcion->fresh())->estado);
    }

    public function test_cambio_de_grupo_masivo_respeta_cupo_e_institucion(): void
    {
        [$a, $usuario] = $this->institucionConUsuario('Control escolar');
        [$b] = $this->institucionConUsuario();
        ['grupo' => $origen, 'plantel' => $plantel, 'ciclo' => $ciclo] = $this->estructura($a);
        ['grupo' => $grupoB] = $this->estructura($b);
        $destino = $this->enInstitucion($a, fn () => Grupo::factory()->create([
            'plantel_id' => $plantel->id, 'grado_id' => $origen->grado_id, 'ciclo_escolar_id' => $ciclo->id, 'nombre' => 'B', 'cupo' => 1,
        ]));
        $alumnos = $this->enInstitucion($a, fn () => Alumno::factory()->count(2)->create(['plantel_id' => $plantel->id]));
        $alumnos->each(fn (Alumno $al) => $this->inscribir($a, $al, $origen));

        $this->actingAs($usuario)->post('/alumnos/cambiar-grupo', ['alumnos' => $alumnos->pluck('id')->all(), 'grupo_id' => $destino->id])
            ->assertSessionHasErrors('grupo_id');

        $this->actingAs($usuario)->post('/alumnos/cambiar-grupo', ['alumnos' => [$alumnos[0]->id], 'grupo_id' => $destino->id])
            ->assertSessionHasNoErrors();
        $this->assertSame($destino->id, $this->enInstitucion($a, fn () => $alumnos[0]->inscripcionActual()->first()->grupo_id));
        $this->assertTrue($this->enInstitucion($a, fn () => Actividad::query()->where('description', 'like', 'Cambio de grupo%')->exists()));

        $this->actingAs($usuario)->post('/alumnos/cambiar-grupo', ['alumnos' => [$alumnos[1]->id], 'grupo_id' => $grupoB->id])
            ->assertSessionHasErrors('grupo_id');
    }

    public function test_exportar_csv_de_la_seleccion(): void
    {
        [$a, $usuario] = $this->institucionConUsuario('Control escolar');
        [$b] = $this->institucionConUsuario();
        $propio = $this->enInstitucion($a, fn () => Alumno::factory()->create(['apellido_paterno' => 'Zamora']));
        $ajeno = $this->enInstitucion($b, fn () => Alumno::factory()->create(['apellido_paterno' => 'Quintero']));

        $csv = $this->actingAs($usuario)->get('/alumnos/exportar?ids[]='.$propio->id.'&ids[]='.$ajeno->id)->assertOk()->streamedContent();

        $this->assertStringContainsString('Zamora', $csv);
        $this->assertStringNotContainsString('Quintero', $csv);
    }

    public function test_vincular_y_desvincular_tutor(): void
    {
        [$a, $usuario] = $this->institucionConUsuario('Control escolar');
        [$alumno, $tutor] = $this->enInstitucion($a, fn () => [Alumno::factory()->create(), Tutor::factory()->create()]);

        $this->actingAs($usuario)->post("/alumnos/{$alumno->id}/tutores", ['modo' => 'existente', 'id' => $tutor->id, 'parentesco' => 'Padre', 'responsable_pago' => true])
            ->assertSessionHasNoErrors();
        $this->assertTrue($this->enInstitucion($a, fn () => $alumno->tutores()->whereKey($tutor->id)->exists()));

        $this->actingAs($usuario)->put("/alumnos/{$alumno->id}/tutores/{$tutor->id}", ['parentesco' => 'Tutor legal', 'responsable_pago' => false, 'contacto_emergencia' => true])
            ->assertSessionHasNoErrors();
        $this->assertSame('Tutor legal', $this->enInstitucion($a, fn () => $alumno->tutores()->first()->pivot->parentesco));

        $this->actingAs($usuario)->delete("/alumnos/{$alumno->id}/tutores/{$tutor->id}")->assertSessionHasNoErrors();
        $this->assertFalse($this->enInstitucion($a, fn () => $alumno->tutores()->exists()));
    }
}
