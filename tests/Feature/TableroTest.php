<?php

namespace Tests\Feature;

use App\Models\Pago;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;
use Tests\Concerns\ConInstitucion;
use Tests\Feature\Finanzas\ConDatosFinancieros;
use Tests\TestCase;

class TableroTest extends TestCase
{
    use ConDatosFinancieros, ConInstitucion, RefreshDatabase;

    private function pagar(User $usuario, int $alumnoId, string $monto): void
    {
        $this->actingAs($usuario)->post('/finanzas/pagos', [
            'alumno_id' => $alumnoId, 'monto' => $monto, 'metodo' => 'transferencia', 'referencia' => 'REF1',
            'pagado_en' => now()->toDateString(), 'clave_idempotencia' => (string) Str::uuid(), 'modo' => 'automatico',
        ])->assertSessionHasNoErrors();
    }

    public function test_tablero_agrega_solo_la_institucion_propia(): void
    {
        [, $director, $alumno] = $this->escenario('Dirección');
        [, $otroDirector, $otroAlumno] = $this->escenario('Dirección');

        $this->pagar($director, $alumno->id, '300.00');
        $this->pagar($otroDirector, $otroAlumno->id, '900.00');

        $this->actingAs($director)->get('/inicio')
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $p) => $p
                ->component('inicio')
                ->where('alumnos.activos', 1)
                ->where('finanzas.mes.total', '300.00')
                ->where('finanzas.mes.pagos', 1)
                ->where('finanzas.cartera.total', '700.00')
                ->where('finanzas.corriente.activos', 1)
                ->has('pagosRecientes', 1)
                ->where('pagosRecientes.0.monto', '300.00')
                ->where('ocupacion.inscritos', 1));
    }

    public function test_cada_bloque_respeta_permisos(): void
    {
        [, $escolar] = $this->escenario('Control escolar');
        [, $caja] = $this->escenario('Caja');

        $this->actingAs($escolar)->get('/inicio')
            ->assertInertia(fn (AssertableInertia $p) => $p->where('finanzas', null)->where('pagosRecientes', null)->whereNot('alumnos', null));

        $this->actingAs($caja)->get('/inicio')
            ->assertInertia(fn (AssertableInertia $p) => $p->whereNot('finanzas', null)->where('ocupacion', null));
    }

    public function test_el_tablero_refleja_un_pago_nuevo_aunque_haya_cache(): void
    {
        [$institucion, $director, $alumno] = $this->escenario('Dirección');

        $this->actingAs($director)->get('/inicio')->assertInertia(fn (AssertableInertia $p) => $p->where('finanzas.mes.total', '0.00'));
        $this->pagar($director, $alumno->id, '150.00');
        $this->actingAs($director)->get('/inicio')->assertInertia(fn (AssertableInertia $p) => $p->where('finanzas.mes.total', '150.00'));

        $this->enInstitucion($institucion, fn () => $this->assertSame(1, Pago::query()->count()));
    }
}
