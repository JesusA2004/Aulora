<?php

namespace Tests\Feature\Caja;

use App\Enums\EstadoCargo;
use App\Enums\EstadoInscripcion;
use App\Enums\NivelEducativo;
use App\Enums\TipoConcepto;
use App\Enums\TipoInscripcion;
use App\Models\Alumno;
use App\Models\Cargo;
use App\Models\CicloEscolar;
use App\Models\ConceptoCobro;
use App\Models\FichaPago;
use App\Models\Grado;
use App\Models\Grupo;
use App\Models\Inscripcion;
use App\Models\Institucion;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\ConInstitucion;
use Tests\TestCase;

/**
 * «Fichas del próximo mes»: vista de impresión rápida, alcance, generación
 * de colegiaturas faltantes, permisos, aislamiento y consultas acotadas.
 */
class FichasDelMesTest extends TestCase
{
    use ConInstitucion, DatosDeCaja, RefreshDatabase;

    private string $mes;

    protected function setUp(): void
    {
        parent::setUp();
        $this->mes = now()->addMonthNoOverflow()->format('Y-m');
    }

    /**
     * Ciclo actual con un grupo de primaria y uno de secundaria.
     *
     * @return array{ciclo: CicloEscolar, primaria: Grupo, secundaria: Grupo, concepto: ConceptoCobro}
     */
    private function escuela(Institucion $institucion): array
    {
        return $this->enInstitucion($institucion, function (): array {
            $ciclo = CicloEscolar::factory()->create(['actual' => true]);
            $grupos = [];

            foreach ([[NivelEducativo::Primaria, '3°', 'A'], [NivelEducativo::Secundaria, '1°', 'B']] as [$nivel, $grado, $nombre]) {
                $g = Grado::factory()->create(['nivel' => $nivel, 'nombre' => $grado, 'orden' => (int) $grado]);
                $grupos[] = Grupo::factory()->create(['grado_id' => $g->id, 'plantel_id' => $g->plantel_id, 'ciclo_escolar_id' => $ciclo->id, 'nombre' => $nombre]);
            }

            $concepto = ConceptoCobro::query()->create([
                'nombre' => 'Colegiatura', 'tipo' => TipoConcepto::Colegiatura, 'monto' => '3200.00', 'recurrente' => true,
                'recargo_porcentaje' => '10', 'dia_vencimiento' => 10, 'activo' => true,
            ]);

            return ['ciclo' => $ciclo, 'primaria' => $grupos[0], 'secundaria' => $grupos[1], 'concepto' => $concepto];
        });
    }

    /**
     * Alumno inscrito en el grupo, con colegiatura del mes si se indica estado.
     */
    private function alumno(Institucion $institucion, Grupo $grupo, ConceptoCobro $concepto, ?EstadoCargo $estado = EstadoCargo::Pendiente, string $nombre = 'Ana'): Alumno
    {
        return $this->enInstitucion($institucion, function () use ($grupo, $concepto, $estado, $nombre): Alumno {
            $alumno = Alumno::factory()->create(['plantel_id' => $grupo->plantel_id, 'nombre' => $nombre]);
            Inscripcion::query()->create([
                'alumno_id' => $alumno->id, 'ciclo_escolar_id' => $grupo->ciclo_escolar_id, 'grupo_id' => $grupo->id,
                'tipo' => TipoInscripcion::NuevoIngreso, 'estado' => EstadoInscripcion::Activa, 'fecha' => now()->subMonths(3)->toDateString(),
            ]);

            if ($estado !== null) {
                $pagada = $estado === EstadoCargo::Pagado;
                Cargo::query()->create([
                    'alumno_id' => $alumno->id, 'concepto_cobro_id' => $concepto->id, 'ciclo_escolar_id' => $grupo->ciclo_escolar_id,
                    'descripcion' => 'Colegiatura '.$this->mes, 'periodo' => $this->mes,
                    'monto' => '3200.00', 'descuento' => '320.00', 'recargo' => '0.00', 'pagado' => $pagada ? '2880.00' : '0.00',
                    'vence_en' => now()->addMonthNoOverflow()->startOfMonth()->addDays(9)->toDateString(), 'estado' => $estado,
                ]);
            }

            return $alumno;
        });
    }

    public function test_vista_de_impresion_del_proximo_mes_respeta_el_alcance_y_lleva_qr(): void
    {
        [$colegio, $cajero] = $this->institucionConUsuario('Caja');
        $e = $this->escuela($colegio);
        $this->alumno($colegio, $e['primaria'], $e['concepto'], EstadoCargo::Pendiente, 'Valeria');
        $this->alumno($colegio, $e['primaria'], $e['concepto'], EstadoCargo::Vencido, 'Mateo');
        $this->alumno($colegio, $e['primaria'], $e['concepto'], EstadoCargo::Pagado, 'Pagadito');
        $this->alumno($colegio, $e['secundaria'], $e['concepto'], EstadoCargo::Pendiente, 'Sofía');

        // Por defecto: el mes siguiente y todo el colegio.
        $todo = $this->actingAs($cajero)->get(route('caja.fichas.imprimir'))->assertOk()
            ->assertHeader('Content-Type', 'text/html; charset=UTF-8')
            ->assertSee('Valeria')->assertSee('Mateo')->assertSee('Sofía')->assertDontSee('Pagadito')
            ->assertSee("addEventListener('load'", false);
        $html = (string) $todo->getContent();
        $this->assertSame(3, substr_count($html, 'class="ficha"'));
        $this->assertSame(3, substr_count($html, '<svg'));
        $this->assertStringContainsString('Beca o descuento', $html);
        $this->enInstitucion($colegio, fn () => $this->assertSame(3, FichaPago::query()->count()));

        // Por nivel y por grupo.
        $this->actingAs($cajero)->get(route('caja.fichas.imprimir', ['periodo' => $this->mes, 'nivel' => 'secundaria']))
            ->assertOk()->assertSee('Sofía')->assertDontSee('Valeria');
        $this->actingAs($cajero)->get(route('caja.fichas.imprimir', ['periodo' => $this->mes, 'grupo_id' => $e['primaria']->id, 'sin_imprimir' => 1]))
            ->assertOk()->assertSee('Valeria')->assertSee('Mateo')->assertDontSee('Sofía')->assertDontSee("addEventListener('load'", false);

        // Reimprimir no crea fichas nuevas: el QR de cada cargo no cambia.
        $this->enInstitucion($colegio, fn () => $this->assertSame(3, FichaPago::query()->count()));

        // Un mes sin colegiaturas muestra el aviso en lugar de fichas.
        $this->actingAs($cajero)->get(route('caja.fichas.imprimir', ['periodo' => '2020-01']))
            ->assertOk()->assertSee('No hay fichas por imprimir')->assertDontSee('class="ficha"', false);
    }

    public function test_el_qr_impreso_es_el_que_resuelve_el_escaner_de_caja(): void
    {
        [$colegio, $cajero] = $this->institucionConUsuario('Caja');
        $e = $this->escuela($colegio);
        $this->alumno($colegio, $e['primaria'], $e['concepto']);

        $this->actingAs($cajero)->get(route('caja.fichas.imprimir', ['periodo' => $this->mes]))->assertOk();
        $ficha = $this->enInstitucion($colegio, fn () => FichaPago::query()->sole());

        $this->actingAs($cajero)->getJson(route('caja.escanear', ['codigo' => $ficha->contenidoQr()]))
            ->assertOk()->assertJsonPath('tipo', 'colegiatura')->assertJsonPath('cargo.id', $ficha->cargo_id);
    }

    public function test_no_incluye_otra_institucion_y_lo_ajeno_responde_404(): void
    {
        [$colegio, $cajero] = $this->institucionConUsuario('Caja');
        [$otro] = $this->institucionConUsuario('Caja');
        $mio = $this->escuela($colegio);
        $ajeno = $this->escuela($otro);
        $this->alumno($colegio, $mio['primaria'], $mio['concepto'], EstadoCargo::Pendiente, 'Propio');
        $this->alumno($otro, $ajeno['primaria'], $ajeno['concepto'], EstadoCargo::Pendiente, 'Ajeno');
        $cargoAjeno = $this->enInstitucion($otro, fn () => Cargo::query()->sole());

        $this->actingAs($cajero)->get(route('caja.fichas.imprimir', ['periodo' => $this->mes]))
            ->assertOk()->assertSee('Propio')->assertDontSee('Ajeno');
        $this->actingAs($cajero)->get(route('caja.fichas.imprimir', ['cargos' => (string) $cargoAjeno->id]))
            ->assertOk()->assertDontSee('Ajeno');
        $this->actingAs($cajero)->get(route('caja.fichas.imprimir', ['grupo_id' => $ajeno['primaria']->id]))->assertNotFound();
        $this->actingAs($cajero)->getJson(route('caja.fichas.resumen', ['grupo_id' => $ajeno['primaria']->id]))->assertNotFound();
        $this->actingAs($cajero)->get(route('caja.fichas.show', $cargoAjeno))->assertNotFound();
        $this->enInstitucion($otro, fn () => $this->assertSame(0, FichaPago::query()->count()));
    }

    public function test_sin_permiso_responde_403(): void
    {
        [$colegio, $escolar] = $this->institucionConUsuario('Control escolar');
        [, $cajero] = $this->institucionConUsuario('Caja');
        $e = $this->escuela($colegio);

        $this->actingAs($escolar)->get(route('caja.fichas.imprimir'))->assertForbidden();
        $this->actingAs($escolar)->getJson(route('caja.fichas.resumen'))->assertForbidden();
        $this->actingAs($escolar)->post(route('caja.fichas.store'), ['periodo' => $this->mes])->assertForbidden();
        // Caja imprime, pero no genera cargos.
        $this->actingAs($cajero)->postJson(route('caja.fichas.colegiaturas'), ['periodo' => $this->mes])->assertForbidden();
        $this->assertNotNull($e['ciclo']);
    }

    public function test_resumen_avisa_faltantes_y_generar_no_duplica(): void
    {
        [$colegio, $contador] = $this->institucionConUsuario('Contabilidad');
        $e = $this->escuela($colegio);
        $this->alumno($colegio, $e['primaria'], $e['concepto']);
        $this->alumno($colegio, $e['primaria'], $e['concepto'], null, 'SinCargo1');
        $this->alumno($colegio, $e['secundaria'], $e['concepto'], null, 'SinCargo2');

        $this->actingAs($contador)->getJson(route('caja.fichas.resumen'))->assertOk()
            ->assertJsonPath('periodo', $this->mes)
            ->assertJsonPath('resumen.alumnos', 3)->assertJsonPath('resumen.fichas', 1)->assertJsonPath('resumen.sin_cargo', 2)
            ->assertJsonPath('puede_generar', true)->assertJsonCount(2, 'grupos')->assertJsonCount(1, 'conceptos');

        // Solo el grupo de primaria: genera 1 (el otro ya existía).
        $this->actingAs($contador)->postJson(route('caja.fichas.colegiaturas'), ['periodo' => $this->mes, 'grupo_id' => $e['primaria']->id])
            ->assertOk()->assertJsonPath('generados', 1)->assertJsonPath('omitidos', 1)->assertJsonPath('resumen.sin_cargo', 0);

        // Todo el colegio: solo falta el de secundaria; repetir no duplica.
        $this->actingAs($contador)->postJson(route('caja.fichas.colegiaturas'), ['periodo' => $this->mes])->assertOk()->assertJsonPath('generados', 1);
        $this->actingAs($contador)->postJson(route('caja.fichas.colegiaturas'), ['periodo' => $this->mes])->assertOk()->assertJsonPath('generados', 0);

        $this->enInstitucion($colegio, function (): void {
            $this->assertSame(3, Cargo::query()->where('periodo', $this->mes)->count());
            $this->assertSame(now()->addMonthNoOverflow()->format('Y-m').'-10', Cargo::query()->latest('id')->first()?->vence_en->toDateString());
        });
        $this->actingAs($contador)->getJson(route('caja.fichas.resumen'))->assertJsonPath('resumen.fichas', 3)->assertJsonPath('resumen.sin_cargo', 0);
    }

    public function test_con_una_colegiatura_por_nivel_genera_la_de_cada_nivel(): void
    {
        [$colegio, $contador] = $this->institucionConUsuario('Contabilidad');
        $e = $this->escuela($colegio);
        [$primaria, $secundaria] = $this->enInstitucion($colegio, function () use ($e): array {
            $e['concepto']->update(['nombre' => 'Colegiatura primaria', 'monto' => '4600.00']);

            return [$e['concepto'], ConceptoCobro::query()->create([
                'nombre' => 'Colegiatura secundaria', 'tipo' => TipoConcepto::Colegiatura, 'monto' => '5200.00', 'recurrente' => true,
                'recargo_porcentaje' => '5', 'dia_vencimiento' => 31, 'activo' => true,
            ])];
        });
        $this->alumno($colegio, $e['primaria'], $primaria, null, 'Prim');
        $this->alumno($colegio, $e['secundaria'], $secundaria, null, 'Secu');

        $this->actingAs($contador)->getJson(route('caja.fichas.resumen'))->assertJsonPath('generacion_automatica', true);
        $this->actingAs($contador)->postJson(route('caja.fichas.colegiaturas'), ['periodo' => $this->mes])
            ->assertOk()->assertJsonPath('generados', 2)->assertJsonPath('resumen.fichas', 2);

        $this->enInstitucion($colegio, function () use ($primaria, $secundaria): void {
            $cargos = Cargo::query()->where('periodo', $this->mes)->get()->keyBy('concepto_cobro_id');
            $this->assertSame('4600.00', (string) $cargos[$primaria->id]->monto);
            $this->assertSame('5200.00', (string) $cargos[$secundaria->id]->monto);
            // Día 31 se ajusta al último día del mes.
            $this->assertSame(now()->addMonthNoOverflow()->endOfMonth()->toDateString(), $cargos[$secundaria->id]->vence_en->toDateString());
        });

        // Un nombre ambiguo obliga a elegir el concepto.
        $this->enInstitucion($colegio, fn () => $secundaria->update(['nombre' => 'Colegiatura general']));
        $this->actingAs($contador)->getJson(route('caja.fichas.resumen'))->assertJsonPath('generacion_automatica', false);
        $this->actingAs($contador)->postJson(route('caja.fichas.colegiaturas'), ['periodo' => $this->mes])
            ->assertUnprocessable()->assertJsonValidationErrors('concepto_cobro_id');
    }

    public function test_consultas_acotadas_sin_n_mas_1(): void
    {
        [$colegio, $cajero] = $this->institucionConUsuario('Caja');
        $e = $this->escuela($colegio);

        $consultas = function (int $alumnos) use ($colegio, $cajero, $e): int {
            $this->enInstitucion($colegio, fn () => Cargo::query()->delete());

            for ($i = 0; $i < $alumnos; $i++) {
                $this->alumno($colegio, $i % 2 ? $e['primaria'] : $e['secundaria'], $e['concepto'], EstadoCargo::Pendiente, 'Alumno'.$i);
            }

            DB::flushQueryLog();
            DB::enableQueryLog();
            $respuesta = $this->actingAs($cajero)->get(route('caja.fichas.imprimir', ['periodo' => $this->mes]));
            $total = count(DB::getQueryLog());
            DB::disableQueryLog();

            $respuesta->assertOk();
            $this->assertSame($alumnos, substr_count((string) $respuesta->getContent(), 'class="ficha"'));

            return $total;
        };

        // Primera petición: sesión, institución y permisos quedan en caché.
        $this->actingAs($cajero)->get(route('caja.fichas.imprimir', ['periodo' => $this->mes]))->assertOk();

        $con5 = $consultas(5);
        $con50 = $consultas(50);

        $this->assertLessThanOrEqual(15, $con50, 'La vista de impresión no debe crecer con el número de alumnos.');
        $this->assertSame($con5, $con50, 'Mismo número de consultas para 5 y 50 fichas.');
    }
}
