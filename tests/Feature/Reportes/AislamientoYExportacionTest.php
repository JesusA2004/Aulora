<?php

namespace Tests\Feature\Reportes;

use App\Models\Actividad;
use App\Services\Pdf\GeneradorPdf;
use App\Services\Pdf\PdfNoDisponibleException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Mockery;
use Mockery\MockInterface;
use PhpOffice\PhpSpreadsheet\IOFactory;
use Tests\Concerns\ConInstitucion;
use Tests\TestCase;

class AislamientoYExportacionTest extends TestCase
{
    use ConDatosDeReportes, ConInstitucion, RefreshDatabase;

    public function test_un_reporte_de_una_institucion_nunca_trae_filas_de_otra(): void
    {
        [$a, $directorA] = $this->institucionConUsuario('Dirección');
        [$b] = $this->institucionConUsuario('Dirección');
        $this->alumnosConCargos($a, [['A-1', '100.00'], ['A-2', '200.00']]);
        $this->alumnosConCargos($b, [['B-1', '300.00'], ['B-2', '400.00'], ['B-3', '500.00']]);

        foreach (['alumnos' => ['matricula'], 'cargos' => ['matricula'], 'tutores' => ['nombre_lista'], 'inscripciones' => ['matricula'], 'expedientes' => ['matricula']] as $fuente => $columnas) {
            $respuesta = $this->actingAs($directorA)->postJson('/reportes/vista-previa', ['definicion' => ['fuente' => $fuente, 'columnas' => $columnas]])->assertOk();
            $this->assertStringNotContainsString('B-', json_encode($respuesta->json('filas'), JSON_THROW_ON_ERROR), $fuente);
        }

        $respuesta = $this->actingAs($directorA)->postJson('/reportes/vista-previa', ['definicion' => $this->definicion()])->assertOk();
        $this->assertSame(['A-1', 'A-2'], array_column($respuesta->json('filas'), 0));
        $this->assertSame('$300.00', $respuesta->json('totales.2'));
    }

    public function test_no_se_puede_abrir_ni_ejecutar_un_reporte_de_otra_institucion(): void
    {
        [$a, $directorA] = $this->institucionConUsuario('Dirección');
        [$b, $directorB] = $this->institucionConUsuario('Dirección');
        $ajeno = $this->guardarReporte($b, $directorB, $this->definicion(), true, 'Compartido en B');

        $this->actingAs($directorA)->get("/reportes/constructor?reporte={$ajeno->id}")->assertNotFound();
        $this->actingAs($directorA)->get("/reportes/{$ajeno->id}/exportar/excel")->assertNotFound();
        $this->actingAs($directorA)->get("/reportes/{$ajeno->id}/exportar/pdf")->assertNotFound();
        $this->actingAs($directorA)->put("/reportes/{$ajeno->id}", ['nombre' => 'x', 'definicion' => $this->definicion()])->assertNotFound();
        $this->actingAs($directorA)->post("/reportes/{$ajeno->id}/duplicar")->assertNotFound();
        $this->actingAs($directorA)->delete("/reportes/{$ajeno->id}")->assertNotFound();
        $this->assertDatabaseHas('reportes_guardados', ['id' => $ajeno->id, 'nombre' => 'Compartido en B']);
    }

    public function test_un_reporte_privado_de_otro_usuario_no_existe_y_uno_compartido_no_se_modifica(): void
    {
        [$colegio, $direccion] = $this->institucionConUsuario('Dirección');
        $contabilidad = $this->usuarioCon($colegio, 'Contabilidad');
        $privado = $this->guardarReporte($colegio, $direccion, $this->definicion(), false, 'Privado');
        $compartido = $this->guardarReporte($colegio, $direccion, $this->definicion(), true, 'Compartido');

        $this->actingAs($contabilidad)->get("/reportes/constructor?reporte={$privado->id}")->assertNotFound();
        $this->actingAs($contabilidad)->get("/reportes/{$privado->id}/exportar/excel")->assertNotFound();
        $this->actingAs($contabilidad)->delete("/reportes/{$privado->id}")->assertNotFound();

        $this->actingAs($contabilidad)->get("/reportes/constructor?reporte={$compartido->id}")->assertOk();
        $this->actingAs($contabilidad)->get("/reportes/{$compartido->id}/exportar/excel")->assertOk();
        $this->actingAs($contabilidad)->put("/reportes/{$compartido->id}", ['nombre' => 'Mío', 'definicion' => $this->definicion()])->assertForbidden();
        $this->actingAs($contabilidad)->delete("/reportes/{$compartido->id}")->assertForbidden();

        // Sí puede copiarlo a sus reportes.
        $this->actingAs($contabilidad)->post("/reportes/{$compartido->id}/duplicar")->assertRedirect();
        $this->assertDatabaseHas('reportes_guardados', ['user_id' => $contabilidad->id, 'nombre' => 'Compartido (copia)', 'compartido' => false]);
    }

    public function test_excel_se_descarga_con_formato_y_se_registra_en_bitacora_sin_valores(): void
    {
        [$colegio, $direccion] = $this->institucionConUsuario('Dirección');
        $this->alumnosConCargos($colegio, [['A001', '1234.50'], ['=CMD', '10.00']]);
        $reporte = $this->guardarReporte($colegio, $direccion, $this->definicion(['agrupar' => 'grupo']));

        $respuesta = $this->actingAs($direccion)->get("/reportes/{$reporte->id}/exportar/excel")->assertOk();
        $this->assertStringContainsString('spreadsheetml', (string) $respuesta->headers->get('Content-Type'));
        $this->assertStringContainsString('saldos-de-prueba', (string) $respuesta->headers->get('Content-Disposition'));

        $contenido = $respuesta->streamedContent();
        $this->assertStringStartsWith('PK', $contenido);

        $archivo = tempnam(sys_get_temp_dir(), 'rep').'.xlsx';
        file_put_contents($archivo, $contenido);
        $libro = IOFactory::load($archivo);
        $hoja = $libro->getSheetByName('Reporte');
        $this->assertNotNull($hoja);
        $this->assertSame('Matrícula', $hoja->getCell('A4')->getValue());
        $this->assertSame('=CMD', $hoja->getCell('A5')->getValue(), 'El texto que empieza con = se guarda como texto, no como fórmula.');
        $this->assertSame('s', $hoja->getCell('A5')->getDataType());
        $this->assertEquals(1234.5, $hoja->getCell('C6')->getValue());
        $this->assertStringContainsString('$', $hoja->getStyle('C6')->getNumberFormat()->getFormatCode());
        $this->assertNotNull($libro->getSheetByName('Resumen'));
        @unlink($archivo);

        $actividad = $this->enInstitucion($colegio, fn () => Actividad::query()->where('log_name', 'reportes')->sole());
        $this->assertSame('alumnos', $actividad->properties['fuente']);
        $this->assertSame(['matricula', 'nombre_lista', 'saldo'], $actividad->properties['columnas']);
        $this->assertSame(2, $actividad->properties['registros']);
        $this->assertStringNotContainsString('A001', json_encode($actividad->properties, JSON_THROW_ON_ERROR));
    }

    public function test_pdf_se_genera_con_el_diseno_elegido(): void
    {
        [$colegio, $direccion] = $this->institucionConUsuario('Dirección');
        $this->alumnosConCargos($colegio, [['A001', '1500.00']]);
        $html = null;
        $opciones = null;

        $this->mock(GeneradorPdf::class, function (MockInterface $mock) use (&$html, &$opciones): void {
            $mock->shouldReceive('desdeHtml')->once()->andReturnUsing(function (string $h, array $o) use (&$html, &$opciones): string {
                $html = $h;
                $opciones = $o;

                return '%PDF-1.7 prueba';
            });
        });

        $respuesta = $this->actingAs($direccion)->post('/reportes/exportar', [
            'formato' => 'pdf',
            'definicion' => $this->definicion([
                'agrupar' => 'grupo',
                'diseno' => ['titulo' => 'Saldos de prueba', 'subtitulo' => 'Ciclo vigente', 'orientacion' => 'vertical', 'tamano' => 'oficio', 'color' => 'laton', 'grafica' => ['tipo' => 'pastel', 'campo' => 'grupo', 'valor' => 'conteo']],
                'filtros' => [['campo' => 'saldo', 'operador' => 'mayor', 'valor' => 1]],
            ]),
        ])->assertOk();

        $this->assertSame('application/pdf', $respuesta->headers->get('Content-Type'));
        $this->assertStringStartsWith('attachment;', (string) $respuesta->headers->get('Content-Disposition'));
        $this->assertSame('%PDF-1.7 prueba', $respuesta->getContent());
        $this->assertSame('Legal', $opciones['formato']);
        $this->assertFalse($opciones['horizontal']);
        $this->assertTrue($opciones['numerar']);
        $this->assertStringContainsString('size: legal portrait', $html);
        $this->assertStringContainsString('Saldos de prueba', $html);
        $this->assertStringContainsString('Ciclo vigente', $html);
        $this->assertStringContainsString('#D7A76B', $html);
        $this->assertStringContainsString('display: table-header-group', $html);
        $this->assertStringContainsString('<svg', $html);
        $this->assertStringContainsString('Saldo pendiente mayor que $1.00', $html);
        $this->assertStringContainsString('$1,500.00', $html);
        $this->assertSame(1, $this->enInstitucion($colegio, fn () => Actividad::query()->where('log_name', 'reportes')->count()));
    }

    public function test_si_chrome_no_esta_disponible_responde_un_mensaje_legible(): void
    {
        [, $direccion] = $this->institucionConUsuario('Dirección');

        $this->mock(GeneradorPdf::class, fn (MockInterface $mock) => $mock->shouldReceive('desdeHtml')->andThrow(new PdfNoDisponibleException('El servicio de impresión no está disponible en este momento. Intenta de nuevo en unos minutos.')));

        $this->actingAs($direccion)->postJson('/reportes/vista-previa/pdf', ['definicion' => $this->definicion()])
            ->assertStatus(503)
            ->assertExactJson(['message' => 'El servicio de impresión no está disponible en este momento. Intenta de nuevo en unos minutos.']);
    }

    public function test_exportar_requiere_permiso_de_exportar(): void
    {
        [$colegio, $direccion] = $this->institucionConUsuario('Dirección');
        $caja = $this->usuarioCon($colegio, 'Caja');
        $reporte = $this->guardarReporte($colegio, $direccion, $this->definicion(), true);
        $this->mock(GeneradorPdf::class, fn (MockInterface $mock) => $mock->shouldNotReceive('desdeHtml'));

        $this->actingAs($caja)->postJson('/reportes/vista-previa', ['definicion' => $this->definicion()])->assertOk();
        $this->actingAs($caja)->postJson('/reportes/exportar', ['formato' => 'excel', 'definicion' => $this->definicion()])->assertForbidden();
        $this->actingAs($caja)->postJson('/reportes/vista-previa/pdf', ['definicion' => $this->definicion()])->assertForbidden();
        $this->actingAs($caja)->get("/reportes/{$reporte->id}/exportar/pdf")->assertForbidden();
        $this->actingAs($caja)->get('/reportes/predefinidos/alumnos-con-adeudo/exportar/excel')->assertForbidden();
    }

    public function test_un_predefinido_se_descarga_en_un_clic(): void
    {
        [$colegio, $direccion] = $this->institucionConUsuario('Dirección');
        $this->alumnosConCargos($colegio, [['A001', '800.00']]);

        $this->actingAs($direccion)->get('/reportes/predefinidos/matricula-por-grupo/exportar/excel')->assertOk();
        $this->actingAs($direccion)->get('/reportes/predefinidos/no-existe/exportar/excel')->assertNotFound();
    }

    protected function tearDown(): void
    {
        Mockery::close();
        parent::tearDown();
    }
}
