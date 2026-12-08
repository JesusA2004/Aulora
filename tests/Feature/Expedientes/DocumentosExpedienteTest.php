<?php

namespace Tests\Feature\Expedientes;

use App\Models\Documento;
use App\Models\Empleado;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\Concerns\ConInstitucion;
use Tests\TestCase;

class DocumentosExpedienteTest extends TestCase
{
    use AyudasExpedientes, ConInstitucion, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        Storage::fake('local');
        $this->pdfFalso();
    }

    public function test_sube_un_archivo_pdf_al_expediente_del_alumno(): void
    {
        [$colegio, $escolar] = $this->institucionYUsuario('Control escolar');
        $alumno = $this->alumnoCon($colegio);
        $tipo = $this->tipo($colegio);

        $respuesta = $this->actingAs($escolar)->postJson("/expedientes/alumno/{$alumno->id}/documentos", [
            'tipo_documento_id' => $tipo->id,
            'archivo' => UploadedFile::fake()->create('acta.pdf', 300, 'application/pdf'),
        ]);

        $respuesta->assertCreated()->assertJsonPath('documento.estado', 'pendiente')->assertJsonPath('documento.tipo', 'Acta de nacimiento');

        $documento = $this->enInstitucion($colegio, fn () => Documento::query()->sole());
        $this->assertStringStartsWith("instituciones/{$colegio->id}/expedientes/alumno/{$alumno->id}/", $documento->ruta);
        Storage::disk('local')->assertExists($documento->ruta);
        $this->assertSame(hash('sha256', (string) Storage::disk('local')->get($documento->ruta)), $documento->hash);
        $this->assertSame('alumno', $documento->documentable_type);

        $this->enInstitucion($colegio, fn () => $this->assertDatabaseHas('activity_log', ['subject_id' => $documento->id, 'event' => 'subido', 'institucion_id' => $colegio->id]));
    }

    public function test_varias_fotos_se_combinan_en_un_solo_pdf(): void
    {
        [$colegio, $escolar] = $this->institucionYUsuario('Control escolar');
        $alumno = $this->alumnoCon($colegio);
        $tipo = $this->tipo($colegio);

        $this->actingAs($escolar)->post("/expedientes/alumno/{$alumno->id}/documentos", [
            'tipo_documento_id' => $tipo->id,
            'fotos' => [$this->foto('p1.jpg'), $this->foto('p2.jpg'), $this->foto('p3.jpg')],
        ], ['Accept' => 'application/json'])->assertCreated()->assertJsonPath('documento.es_pdf', true);

        $documento = $this->enInstitucion($colegio, fn () => Documento::query()->sole());
        $this->assertSame('application/pdf', $documento->mime);
        $this->assertSame('camara', $documento->origen);
        $this->assertStringEndsWith('.pdf', $documento->ruta);
        $this->assertContains('pdf.documento-fotos', $this->vistasPdf);
    }

    public function test_una_sola_foto_se_guarda_como_imagen(): void
    {
        [$colegio, $escolar] = $this->institucionYUsuario('Control escolar');
        $alumno = $this->alumnoCon($colegio);

        $this->actingAs($escolar)->post("/expedientes/alumno/{$alumno->id}/documentos", [
            'nombre' => 'Credencial escolar',
            'fotos' => [$this->foto()],
        ], ['Accept' => 'application/json'])->assertCreated()->assertJsonPath('documento.es_imagen', true);

        $this->assertSame([], $this->vistasPdf);
    }

    public function test_exige_vigencia_cuando_el_tipo_la_requiere_y_rechaza_formatos_no_permitidos(): void
    {
        [$colegio, $escolar] = $this->institucionYUsuario('Control escolar');
        $alumno = $this->alumnoCon($colegio);
        $tipo = $this->tipo($colegio, 'alumno', ['nombre' => 'INE del tutor', 'requiere_vigencia' => true]);

        $this->actingAs($escolar)->postJson("/expedientes/alumno/{$alumno->id}/documentos", [
            'tipo_documento_id' => $tipo->id,
            'archivo' => UploadedFile::fake()->create('ine.pdf', 100, 'application/pdf'),
        ])->assertUnprocessable()->assertJsonValidationErrors('vence_en');

        $this->actingAs($escolar)->postJson("/expedientes/alumno/{$alumno->id}/documentos", [
            'nombre' => 'Programa',
            'archivo' => UploadedFile::fake()->create('virus.exe', 10, 'application/x-msdownload'),
        ])->assertUnprocessable()->assertJsonValidationErrors('archivo');
    }

    public function test_caja_no_puede_subir_ni_ver_documentos(): void
    {
        [$colegio, $caja] = $this->institucionYUsuario('Caja');
        $alumno = $this->alumnoCon($colegio);

        $this->actingAs($caja)->postJson("/expedientes/alumno/{$alumno->id}/documentos", [
            'nombre' => 'Acta',
            'archivo' => UploadedFile::fake()->create('acta.pdf', 100, 'application/pdf'),
        ])->assertForbidden();

        $this->actingAs($caja)->getJson("/expedientes/alumno/{$alumno->id}/documentos")->assertForbidden();
        $this->actingAs($caja)->get('/expedientes')->assertForbidden();
    }

    public function test_ver_descargar_validar_y_eliminar(): void
    {
        [$colegio, $director] = $this->institucionYUsuario('Dirección');
        $alumno = $this->alumnoCon($colegio);
        $tipo = $this->tipo($colegio);

        $id = $this->actingAs($director)->postJson("/expedientes/alumno/{$alumno->id}/documentos", [
            'tipo_documento_id' => $tipo->id,
            'archivo' => UploadedFile::fake()->image('acta.png'),
        ])->json('documento.id');

        $this->get("/expedientes/documentos/{$id}/ver")->assertOk()->assertHeader('Content-Type', 'image/png')
            ->assertHeader('Content-Disposition', 'inline; filename=acta-de-nacimiento.png');
        $this->get("/expedientes/documentos/{$id}/descargar")->assertOk()
            ->assertHeader('Content-Disposition', 'attachment; filename=acta-de-nacimiento.png');

        $this->patchJson("/expedientes/documentos/{$id}/revision", ['estado' => 'rechazado'])->assertJsonValidationErrors('observaciones');
        $this->patchJson("/expedientes/documentos/{$id}/revision", ['estado' => 'validado'])->assertOk()->assertJsonPath('documento.estado', 'validado');

        $this->getJson("/expedientes/alumno/{$alumno->id}/documentos")->assertOk()
            ->assertJsonPath('resumen.completo', true)->assertJsonPath('requisitos.0.estado', 'validado');

        $this->deleteJson("/expedientes/documentos/{$id}")->assertOk();
        $this->assertSoftDeleted('documentos', ['id' => $id]);
        $this->getJson("/expedientes/alumno/{$alumno->id}/documentos")->assertJsonPath('requisitos.0.estado', 'falta');
    }

    public function test_control_escolar_no_puede_eliminar(): void
    {
        [$colegio, $escolar] = $this->institucionYUsuario('Control escolar');
        $alumno = $this->alumnoCon($colegio);
        $id = $this->actingAs($escolar)->postJson("/expedientes/alumno/{$alumno->id}/documentos", [
            'nombre' => 'Acta', 'archivo' => UploadedFile::fake()->create('acta.pdf', 50, 'application/pdf'),
        ])->json('documento.id');

        $this->deleteJson("/expedientes/documentos/{$id}")->assertForbidden();
    }

    public function test_reemplazar_conserva_el_anterior_en_historial(): void
    {
        [$colegio, $escolar] = $this->institucionYUsuario('Control escolar');
        $alumno = $this->alumnoCon($colegio);
        $tipo = $this->tipo($colegio);
        $id = $this->actingAs($escolar)->postJson("/expedientes/alumno/{$alumno->id}/documentos", [
            'tipo_documento_id' => $tipo->id, 'archivo' => UploadedFile::fake()->create('a.pdf', 50, 'application/pdf'),
        ])->json('documento.id');

        $nuevo = $this->postJson("/expedientes/documentos/{$id}/reemplazar", [
            'fotos' => [$this->foto(), $this->foto()],
        ])->assertOk()->json('documento.id');

        $this->assertNotSame($id, $nuevo);
        $this->assertSoftDeleted('documentos', ['id' => $id]);
        $this->assertDatabaseHas('documentos', ['id' => $nuevo, 'tipo_documento_id' => $tipo->id, 'deleted_at' => null]);
    }

    public function test_aislamiento_entre_instituciones(): void
    {
        [$colegioA, $directorA] = $this->institucionYUsuario('Dirección');
        [$colegioB, $directorB] = $this->institucionYUsuario('Dirección');
        $alumnoB = $this->alumnoCon($colegioB);

        $idB = $this->actingAs($directorB)->postJson("/expedientes/alumno/{$alumnoB->id}/documentos", [
            'nombre' => 'Acta secreta', 'archivo' => UploadedFile::fake()->create('a.pdf', 50, 'application/pdf'),
        ])->assertCreated()->json('documento.id');

        $this->actingAs($directorA);
        $this->get("/expedientes/documentos/{$idB}/ver")->assertNotFound();
        $this->get("/expedientes/documentos/{$idB}/descargar")->assertNotFound();
        $this->patchJson("/expedientes/documentos/{$idB}/revision", ['estado' => 'validado'])->assertNotFound();
        $this->deleteJson("/expedientes/documentos/{$idB}")->assertNotFound();
        $this->getJson("/expedientes/alumno/{$alumnoB->id}/documentos")->assertNotFound();
        $this->postJson("/expedientes/alumno/{$alumnoB->id}/documentos", [
            'nombre' => 'Intruso', 'archivo' => UploadedFile::fake()->create('a.pdf', 50, 'application/pdf'),
        ])->assertNotFound();

        $this->get('/expedientes?estado=todos')->assertOk()
            ->assertInertia(fn ($pagina) => $pagina->component('expedientes/index')->where('cola.total', 0));
    }

    public function test_documentos_de_empleado_requieren_modulo_de_personal(): void
    {
        [$colegio, $director] = $this->institucionYUsuario('Dirección', ['modulos' => ['control_escolar']]);
        $empleado = $this->enInstitucion($colegio, fn () => Empleado::query()->create([
            'numero_empleado' => 'E-1', 'nombre' => 'Ana', 'apellido_paterno' => 'Ruiz', 'tipo' => 'docente',
        ]));

        $this->actingAs($director)->getJson("/expedientes/empleado/{$empleado->id}/documentos")->assertForbidden();
    }

    public function test_panel_muestra_completitud_y_cola(): void
    {
        [$colegio, $director] = $this->institucionYUsuario('Dirección');
        $alumno = $this->alumnoCon($colegio);
        $tipo = $this->tipo($colegio);
        $this->actingAs($director)->postJson("/expedientes/alumno/{$alumno->id}/documentos", [
            'tipo_documento_id' => $tipo->id, 'archivo' => UploadedFile::fake()->create('a.pdf', 50, 'application/pdf'),
        ])->assertCreated();

        $this->get('/expedientes')->assertOk()->assertInertia(fn ($pagina) => $pagina
            ->component('expedientes/index')
            ->where('indicadores.pendientes', 1)
            ->where('indicadores.alumnos.total', 1)
            ->where('indicadores.alumnos.completos', 0)
            ->where('cola.total', 1));
    }
}
