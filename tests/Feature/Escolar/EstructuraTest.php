<?php

namespace Tests\Feature\Escolar;

use App\Models\Alumno;
use App\Models\CicloEscolar;
use App\Models\Grado;
use App\Models\Grupo;
use App\Models\Inscripcion;
use App\Models\Plantel;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\ConInstitucion;
use Tests\TestCase;

class EstructuraTest extends TestCase
{
    use ConInstitucion, RefreshDatabase;

    public function test_crud_de_plantel(): void
    {
        [$a, $director] = $this->institucionConUsuario('Dirección');

        $this->actingAs($director)->post('/estructura/planteles', [
            'nombre' => 'Plantel Centro', 'clave_ct' => '14ppr0123a', 'niveles' => ['primaria', 'secundaria'], 'telefono' => '3312345678',
        ])->assertSessionHasNoErrors();

        $plantel = $this->enInstitucion($a, fn () => Plantel::query()->firstOrFail());
        $this->assertSame('14PPR0123A', $plantel->clave_ct);
        $this->assertSame(['primaria', 'secundaria'], $plantel->niveles);
        $this->assertTrue($plantel->activo);

        $this->actingAs($director)->get('/estructura/planteles')
            ->assertOk()
            ->assertInertia(fn (Assert $p) => $p->component('estructura/planteles')->has('planteles', 1)->where('planteles.0.nombre', 'Plantel Centro'));

        $this->actingAs($director)->put("/estructura/planteles/{$plantel->id}", [
            'nombre' => 'Plantel Centro Histórico', 'niveles' => ['primaria'], 'activo' => false,
        ])->assertSessionHasNoErrors();

        $plantel = $this->enInstitucion($a, fn () => $plantel->fresh());
        $this->assertSame('Plantel Centro Histórico', $plantel->nombre);
        $this->assertFalse($plantel->activo);

        $this->actingAs($director)->delete("/estructura/planteles/{$plantel->id}")->assertSessionHasNoErrors();
        $this->assertSame(0, $this->enInstitucion($a, fn () => Plantel::query()->count()));
    }

    public function test_respeta_el_limite_de_planteles(): void
    {
        [$a, $director] = $this->institucionConUsuario('Dirección', ['limite_planteles' => 1]);

        $this->actingAs($director)->post('/estructura/planteles', ['nombre' => 'Uno', 'niveles' => ['primaria']])->assertSessionHasNoErrors();
        $this->actingAs($director)->post('/estructura/planteles', ['nombre' => 'Dos', 'niveles' => ['primaria']])->assertSessionHasErrors('nombre');

        $this->assertSame(1, $this->enInstitucion($a, fn () => Plantel::query()->count()));
    }

    public function test_plantel_con_alumnos_no_se_elimina(): void
    {
        [$a, $director] = $this->institucionConUsuario('Dirección');
        $plantel = $this->enInstitucion($a, function (): Plantel {
            $plantel = Plantel::factory()->create();
            Alumno::factory()->create(['plantel_id' => $plantel->id]);

            return $plantel;
        });

        $this->actingAs($director)->delete("/estructura/planteles/{$plantel->id}")->assertSessionHasErrors('plantel');
        $this->assertTrue($this->enInstitucion($a, fn () => Plantel::query()->whereKey($plantel->id)->exists()));
    }

    public function test_ciclo_valida_fechas_y_marca_un_solo_actual(): void
    {
        [$a, $director] = $this->institucionConUsuario('Dirección');
        [$b] = $this->institucionConUsuario();
        $ajeno = $this->enInstitucion($b, fn () => CicloEscolar::factory()->create(['actual' => true]));

        $this->actingAs($director)->post('/estructura/ciclos', ['nombre' => '2026-2027', 'inicia_en' => '2027-07-01', 'termina_en' => '2026-08-20'])
            ->assertSessionHasErrors('termina_en');

        $this->actingAs($director)->post('/estructura/ciclos', ['nombre' => '2025-2026', 'inicia_en' => '2025-08-25', 'termina_en' => '2026-07-10'])
            ->assertSessionHasNoErrors();
        $this->actingAs($director)->post('/estructura/ciclos', ['nombre' => '2026-2027', 'inicia_en' => '2026-08-24', 'termina_en' => '2027-07-09'])
            ->assertSessionHasNoErrors();

        // El primero se marca solo como actual al no haber otro.
        [$primero, $segundo] = $this->enInstitucion($a, fn () => [
            CicloEscolar::query()->where('nombre', '2025-2026')->firstOrFail(),
            CicloEscolar::query()->where('nombre', '2026-2027')->firstOrFail(),
        ]);
        $this->assertTrue($primero->actual);
        $this->assertFalse($segundo->actual);

        $this->actingAs($director)->post("/estructura/ciclos/{$segundo->id}/actual")->assertSessionHasNoErrors();

        $this->assertSame([$segundo->id], $this->enInstitucion($a, fn () => CicloEscolar::query()->where('actual', true)->pluck('id')->all()));
        $this->assertTrue($this->enInstitucion($b, fn () => $ajeno->fresh())->actual);

        // El ciclo actual no se puede eliminar.
        $this->actingAs($director)->delete("/estructura/ciclos/{$segundo->id}")->assertSessionHasErrors('ciclo');
    }

    public function test_grado_exige_un_nivel_del_plantel(): void
    {
        [$a, $director] = $this->institucionConUsuario('Dirección');
        $plantel = $this->enInstitucion($a, fn () => Plantel::factory()->create(['niveles' => ['primaria']]));

        $this->actingAs($director)->post('/estructura/grados', ['plantel_id' => $plantel->id, 'nivel' => 'secundaria', 'nombre' => '1°'])
            ->assertSessionHasErrors('nivel');
        $this->actingAs($director)->post('/estructura/grados', ['plantel_id' => $plantel->id, 'nivel' => 'primaria', 'nombre' => '1°'])
            ->assertSessionHasNoErrors();

        $this->assertSame(1, $this->enInstitucion($a, fn () => Grado::query()->count()));
    }

    public function test_crear_grupo_y_ver_ocupacion(): void
    {
        [$a, $director] = $this->institucionConUsuario('Dirección');
        [$plantel, $ciclo, $grado] = $this->enInstitucion($a, function (): array {
            $plantel = Plantel::factory()->create(['niveles' => ['primaria']]);

            return [$plantel, CicloEscolar::factory()->create(['actual' => true]), Grado::factory()->create(['plantel_id' => $plantel->id, 'nombre' => '1°'])];
        });

        $this->actingAs($director)->post('/estructura/grupos', [
            'grado_id' => $grado->id, 'ciclo_escolar_id' => $ciclo->id, 'nombre' => 'a', 'turno' => 'matutino', 'cupo' => 25,
        ])->assertSessionHasNoErrors();

        $grupo = $this->enInstitucion($a, fn () => Grupo::query()->firstOrFail());
        $this->assertSame('A', $grupo->nombre);
        $this->assertSame($plantel->id, $grupo->plantel_id);

        $this->enInstitucion($a, function () use ($plantel, $grupo): void {
            $alumno = Alumno::factory()->create(['plantel_id' => $plantel->id]);
            Inscripcion::query()->create([
                'alumno_id' => $alumno->id, 'ciclo_escolar_id' => $grupo->ciclo_escolar_id, 'grupo_id' => $grupo->id,
                'tipo' => 'nuevo_ingreso', 'estado' => 'activa', 'fecha' => now()->toDateString(),
            ]);
        });

        $this->actingAs($director)->get("/estructura/grupos?plantel={$plantel->id}&ciclo={$ciclo->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $p) => $p->component('estructura/grupos')
                ->has('grados', 1)
                ->where('grados.0.grupos.0.inscritos', 1)
                ->where('grados.0.grupos.0.cupo', 25));

        // Con inscripciones, ni se elimina ni el cupo baja de los inscritos.
        $this->actingAs($director)->put("/estructura/grupos/{$grupo->id}", [
            'grado_id' => $grado->id, 'ciclo_escolar_id' => $ciclo->id, 'nombre' => 'A', 'turno' => 'matutino', 'cupo' => 0,
        ])->assertSessionHasErrors('cupo');
        $this->actingAs($director)->delete("/estructura/grupos/{$grupo->id}")->assertSessionHasErrors('grupo');
    }

    public function test_control_escolar_consulta_pero_no_gestiona(): void
    {
        [, $escolar] = $this->institucionConUsuario('Control escolar');

        $this->actingAs($escolar)->get('/estructura/grupos')->assertOk();
        $this->actingAs($escolar)->get('/estructura/planteles')->assertOk();
        $this->actingAs($escolar)->post('/estructura/planteles', ['nombre' => 'Nuevo', 'niveles' => ['primaria']])->assertForbidden();
        $this->actingAs($escolar)->post('/estructura/ciclos', ['nombre' => 'X', 'inicia_en' => '2026-01-01', 'termina_en' => '2026-12-01'])->assertForbidden();
    }

    public function test_aislamiento_entre_instituciones(): void
    {
        [$a, $director] = $this->institucionConUsuario('Dirección');
        [$b] = $this->institucionConUsuario();
        [$cicloA] = $this->enInstitucion($a, fn () => [CicloEscolar::factory()->create(['actual' => true])]);
        [$plantelB, $gradoB, $cicloB] = $this->enInstitucion($b, function (): array {
            $plantel = Plantel::factory()->create();

            return [$plantel, Grado::factory()->create(['plantel_id' => $plantel->id]), CicloEscolar::factory()->create()];
        });

        $this->actingAs($director)->put("/estructura/planteles/{$plantelB->id}", ['nombre' => 'Robado', 'niveles' => ['primaria']])->assertNotFound();
        $this->actingAs($director)->delete("/estructura/ciclos/{$cicloB->id}")->assertNotFound();

        $this->actingAs($director)->post('/estructura/grupos', [
            'grado_id' => $gradoB->id, 'ciclo_escolar_id' => $cicloA->id, 'nombre' => 'A', 'turno' => 'matutino', 'cupo' => 30,
        ])->assertSessionHasErrors('grado_id');
        $this->actingAs($director)->post('/estructura/grados', ['plantel_id' => $plantelB->id, 'nivel' => 'primaria', 'nombre' => '9°'])
            ->assertSessionHasErrors('plantel_id');

        $this->assertSame(0, $this->enInstitucion($a, fn () => Grupo::query()->count()));
        $this->assertNotSame('Robado', $this->enInstitucion($b, fn () => $plantelB->fresh())->nombre);
        $this->actingAs($director)->get('/estructura/grupos')->assertInertia(fn (Assert $p) => $p->has('planteles', 0)->has('grados', 0));
    }
}
