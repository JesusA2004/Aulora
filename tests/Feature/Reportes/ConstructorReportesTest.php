<?php

namespace Tests\Feature\Reportes;

use App\Enums\Modulo;
use App\Models\ReporteGuardado;
use App\Services\Reportes\MotorReportes;
use App\Services\Reportes\ReportesPredefinidos;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Inertia\Testing\AssertableInertia;
use Spatie\Permission\PermissionRegistrar;
use Tests\Concerns\ConInstitucion;
use Tests\TestCase;

class ConstructorReportesTest extends TestCase
{
    use ConDatosDeReportes, ConInstitucion, RefreshDatabase;

    public function test_el_tablero_muestra_predefinidos_y_reportes_propios_y_compartidos(): void
    {
        [$colegio, $direccion] = $this->institucionConUsuario('Dirección');
        $otro = $this->usuarioCon($colegio, 'Contabilidad');
        $this->guardarReporte($colegio, $direccion, $this->definicion(), false, 'Mío');
        $this->guardarReporte($colegio, $otro, $this->definicion(), true, 'De contabilidad');
        $this->guardarReporte($colegio, $otro, $this->definicion(), false, 'Privado de contabilidad');

        $this->actingAs($direccion)->get('/reportes')->assertOk()->assertInertia(fn (AssertableInertia $p) => $p
            ->component('reportes/index')
            ->has('predefinidos', 6)
            ->has('mios', 1)
            ->where('mios.0.nombre', 'Mío')
            ->has('compartidos', 1)
            ->where('compartidos.0.nombre', 'De contabilidad')
            ->where('puedeExportar', true));
    }

    public function test_el_constructor_solo_ofrece_fuentes_y_campos_permitidos(): void
    {
        [$colegio] = $this->institucionConUsuario('Dirección', ['modulos' => [Modulo::ControlEscolar->value, Modulo::Reportes->value]]);
        $caja = $this->usuarioCon($colegio, 'Caja');

        $this->actingAs($caja)->get('/reportes/constructor')->assertOk()->assertInertia(function (AssertableInertia $p): void {
            $p->component('reportes/constructor');
            $fuentes = collect($p->toArray()['props']['fuentes']);
            $this->assertSame(['alumnos', 'inscripciones', 'tutores'], $fuentes->pluck('clave')->all());
            $campos = collect($fuentes->firstWhere('clave', 'alumnos')['campos'])->pluck('clave');
            $this->assertNotContains('curp', $campos);
            $this->assertNotContains('saldo', $campos, 'Sin módulo de finanzas no se ofrece el saldo.');
            $this->assertContains('matricula', $campos);
        });
    }

    public function test_normalizar_rechaza_campos_fuera_del_catalogo_o_sin_permiso(): void
    {
        [$colegio, $direccion] = $this->institucionConUsuario('Dirección');
        $caja = $this->usuarioCon($colegio, 'Caja');

        $this->actingAs($direccion)->postJson('/reportes/vista-previa', ['definicion' => $this->definicion(['columnas' => ['matricula', 'password']])])
            ->assertStatus(422)->assertJsonValidationErrors('columnas');

        $this->actingAs($direccion)->postJson('/reportes/vista-previa', ['definicion' => $this->definicion(['fuente' => 'users'])])
            ->assertStatus(422)->assertJsonValidationErrors('fuente');

        $this->actingAs($direccion)->postJson('/reportes/vista-previa', ['definicion' => $this->definicion(['filtros' => [['campo' => 'matricula', 'operador' => 'sql', 'valor' => '1=1']]])])
            ->assertStatus(422)->assertJsonValidationErrors('filtros');

        // Caja no tiene datos sensibles: ni como columna ni como filtro.
        $this->actingAs($caja)->postJson('/reportes/vista-previa', ['definicion' => $this->definicion(['columnas' => ['matricula', 'curp']])])
            ->assertStatus(422)->assertJsonValidationErrors('columnas');
        $this->actingAs($caja)->postJson('/reportes/vista-previa', ['definicion' => $this->definicion(['filtros' => [['campo' => 'curp', 'operador' => 'contiene', 'valor' => 'A']]])])
            ->assertStatus(422)->assertJsonValidationErrors('filtros');

        // Caja no tiene personal.ver.
        $this->actingAs($caja)->postJson('/reportes/vista-previa', ['definicion' => ['fuente' => 'personal', 'columnas' => ['numero_empleado']]])
            ->assertStatus(422)->assertJsonValidationErrors('fuente');
    }

    public function test_la_ejecucion_omite_columnas_y_filtros_que_el_usuario_ya_no_puede_ver(): void
    {
        [$colegio, $direccion] = $this->institucionConUsuario('Dirección');
        $caja = $this->usuarioCon($colegio, 'Caja');
        $this->alumnosConCargos($colegio, [['A001', '500.00'], ['A002', '700.00']]);
        $definicion = $this->definicion([
            'columnas' => [['campo' => 'matricula', 'etiqueta' => ''], ['campo' => 'curp', 'etiqueta' => ''], ['campo' => 'tutor_telefono', 'etiqueta' => '']],
            'filtros' => [['campo' => 'curp', 'operador' => 'contiene', 'valor' => 'A001']],
        ]);

        $resultado = $this->enInstitucion($colegio, fn () => app(MotorReportes::class)->ejecutar($definicion, $caja));

        $this->assertSame(['matricula'], array_column($resultado['columnas'], 'clave'));
        $this->assertSame(['CURP', 'Teléfono del tutor'], $resultado['omitidas']);
        $this->assertSame(2, $resultado['total'], 'El filtro sobre un campo sin permiso no se aplica (revelaría su valor).');
        $this->assertNotEmpty($resultado['avisos']);
        $this->assertStringNotContainsString('CURPA001', json_encode($resultado, JSON_THROW_ON_ERROR));
    }

    public function test_vista_previa_filtra_ordena_agrupa_y_totaliza(): void
    {
        [$colegio, $direccion] = $this->institucionConUsuario('Dirección');
        $this->alumnosConCargos($colegio, [['A001', '500.00'], ['A002', '1500.00'], ['A003', '2500.00']], 'A');
        $this->alumnosConCargos($colegio, [['B001', '900.00']], 'B');

        $respuesta = $this->actingAs($direccion)->postJson('/reportes/vista-previa', ['definicion' => $this->definicion([
            'filtros' => [['campo' => 'saldo', 'operador' => 'mayor', 'valor' => 600]],
            'orden' => [['campo' => 'saldo', 'direccion' => 'desc']],
            'agrupar' => 'grupo',
            'diseno' => ['grafica' => ['tipo' => 'barras', 'campo' => 'grupo', 'valor' => 'saldo']],
        ])])->assertOk();

        $this->assertSame(3, $respuesta->json('total'));
        $matriculas = array_column($respuesta->json('filas'), 0);
        $this->assertEqualsCanonicalizing(['A003', 'A002', 'B001'], $matriculas);
        $this->assertLessThan(array_search('A002', $matriculas, true), array_search('A003', $matriculas, true), 'Dentro del grupo se ordena por saldo descendente.');
        $grupos = collect($respuesta->json('grupos'))->sortByDesc('conteo')->values();
        $this->assertSame('Alumno', $respuesta->json('columnas.1.etiqueta'));
        $this->assertSame([2, 1], $grupos->pluck('conteo')->all());
        $this->assertSame('$4,000.00', $grupos[0]['subtotales'][2]);
        $this->assertSame('$4,900.00', $respuesta->json('totales.2'));
        $this->assertSame([4000.0, 900.0], array_map('floatval', array_column($respuesta->json('grafica.puntos'), 'valor')), 'Barras de mayor a menor.');
        $this->assertSame(['Saldo pendiente mayor que $600.00'], $respuesta->json('filtros_texto'));
    }

    public function test_guardar_duplicar_y_eliminar_un_reporte_propio(): void
    {
        [$colegio, $direccion] = $this->institucionConUsuario('Dirección');

        $this->actingAs($direccion)->post('/reportes', ['nombre' => 'Saldos', 'compartido' => true, 'definicion' => $this->definicion()])->assertRedirect();
        $reporte = $this->enInstitucion($colegio, fn () => ReporteGuardado::query()->sole());
        $this->assertTrue($reporte->compartido);
        $this->assertSame('matricula', $reporte->definicion['columnas'][0]['campo']);

        $this->actingAs($direccion)->post('/reportes', ['nombre' => 'Saldos', 'definicion' => $this->definicion()])->assertSessionHasErrors('nombre');

        $this->actingAs($direccion)->put("/reportes/{$reporte->id}", ['nombre' => 'Saldos al día', 'compartido' => false, 'definicion' => $this->definicion()])->assertRedirect();
        $this->assertSame('Saldos al día', $reporte->refresh()->nombre);

        $this->actingAs($direccion)->post("/reportes/{$reporte->id}/duplicar")->assertRedirect('/reportes');
        $this->assertSame(2, $this->enInstitucion($colegio, fn () => ReporteGuardado::query()->count()));

        $this->actingAs($direccion)->delete("/reportes/{$reporte->id}")->assertRedirect('/reportes');
        $this->assertSame(['Saldos al día (copia)'], $this->enInstitucion($colegio, fn () => ReporteGuardado::query()->pluck('nombre')->all()));
    }

    public function test_al_guardar_se_valida_contra_el_catalogo(): void
    {
        [, $direccion] = $this->institucionConUsuario('Dirección');

        $this->actingAs($direccion)->post('/reportes', ['nombre' => 'Malo', 'definicion' => $this->definicion(['columnas' => ['matricula', 'password']])])
            ->assertSessionHasErrors('columnas');
        $this->actingAs($direccion)->post('/reportes', ['nombre' => 'Malo', 'definicion' => $this->definicion(['diseno' => ['grafica' => ['tipo' => 'barras', 'campo' => 'grupo', 'valor' => 'nombre']]])])
            ->assertSessionHasErrors('diseno.grafica');
    }

    public function test_sin_permiso_de_reportes_no_hay_acceso(): void
    {
        [$colegio] = $this->institucionConUsuario('Dirección');
        $usuario = $this->usuarioCon($colegio, 'Caja');
        $this->enInstitucion($colegio, fn () => $usuario->roles->first()->revokePermissionTo('reportes.ver'));
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $this->actingAs($usuario->fresh())->get('/reportes')->assertForbidden();
        $this->actingAs($usuario->fresh())->postJson('/reportes/vista-previa', ['definicion' => $this->definicion()])->assertForbidden();
    }

    public function test_sin_el_modulo_de_reportes_no_hay_acceso(): void
    {
        [, $direccion] = $this->institucionConUsuario('Dirección', ['modulos' => [Modulo::ControlEscolar->value]]);

        $this->actingAs($direccion)->get('/reportes')->assertForbidden();
    }

    public function test_los_predefinidos_se_ejecutan_con_el_motor(): void
    {
        [$colegio, $direccion] = $this->institucionConUsuario('Dirección');
        $this->alumnosConCargos($colegio, [['A001', '500.00']]);

        foreach (app(ReportesPredefinidos::class)->todos() as $predefinido) {
            $resultado = $this->enInstitucion($colegio, fn () => app(MotorReportes::class)->ejecutar(
                app(MotorReportes::class)->normalizar($predefinido['definicion'], $direccion),
                $direccion,
            ));
            $this->assertSame($predefinido['definicion']['diseno']['titulo'], $resultado['titulo']);
            $this->assertSame([], $resultado['avisos'], $predefinido['clave']);
        }

        $this->actingAs($direccion)->get('/reportes/constructor?predefinido=alumnos-con-adeudo')->assertOk()
            ->assertInertia(fn (AssertableInertia $p) => $p->where('predefinido.clave', 'alumnos-con-adeudo'));
        $this->actingAs($direccion)->get('/reportes/constructor?predefinido=no-existe')->assertNotFound();
    }

    public function test_opciones_de_catalogo_devuelven_valores_reales_y_respetan_permisos(): void
    {
        [$colegio, $direccion] = $this->institucionConUsuario('Dirección');
        $caja = $this->usuarioCon($colegio, 'Caja');
        $this->alumnosConCargos($colegio, [['A001', '100.00']]);

        $this->actingAs($direccion)->getJson('/reportes/opciones/alumnos/estatus')->assertOk()->assertJsonFragment(['Activo']);
        $this->actingAs($direccion)->getJson('/reportes/opciones/alumnos/matricula')->assertNotFound();
        $this->actingAs($caja)->getJson('/reportes/opciones/personal/tipo')->assertNotFound();
    }

    public function test_un_reporte_sin_columnas_se_rechaza(): void
    {
        [$colegio, $direccion] = $this->institucionConUsuario('Dirección');

        $this->expectException(ValidationException::class);
        $this->enInstitucion($colegio, fn () => app(MotorReportes::class)->normalizar($this->definicion(['columnas' => []]), $direccion));
    }
}
