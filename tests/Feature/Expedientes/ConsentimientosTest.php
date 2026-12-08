<?php

namespace Tests\Feature\Expedientes;

use App\Models\AvisoPrivacidad;
use App\Models\Consentimiento;
use App\Models\Documento;
use App\Services\Consentimientos\ServicioConsentimientos;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\Concerns\ConInstitucion;
use Tests\TestCase;

class ConsentimientosTest extends TestCase
{
    use AyudasExpedientes, ConInstitucion, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        Storage::fake('local');
        $this->pdfFalso();
    }

    public function test_genera_enlace_y_en_bd_solo_queda_el_hash(): void
    {
        [$colegio, $escolar] = $this->institucionYUsuario('Control escolar');
        $alumno = $this->alumnoCon($colegio);
        $this->avisoVigente($colegio);

        $respuesta = $this->actingAs($escolar)->postJson("/consentimientos/alumnos/{$alumno->id}/enlace")->assertCreated();
        $token = basename((string) parse_url($respuesta->json('url'), PHP_URL_PATH));

        $this->assertGreaterThanOrEqual(40, strlen($token));
        $this->assertStringContainsString('wa.me/523312345678', $respuesta->json('whatsapp'));

        $c = $this->enInstitucion($colegio, fn () => Consentimiento::query()->sole());
        $this->assertSame(hash('sha256', $token), $c->token_hash);
        $this->assertNotSame($token, $c->token_hash);
        $this->assertDatabaseMissing('consentimientos', ['token_hash' => $token]);
        $this->assertTrue($c->token_expira_en->between(now()->addDays(6), now()->addDays(8)));
        $this->assertArrayNotHasKey('token_hash', $respuesta->json('consentimiento'));
    }

    public function test_sin_aviso_vigente_no_genera_enlaces(): void
    {
        [$colegio, $escolar] = $this->institucionYUsuario('Control escolar');
        $alumno = $this->alumnoCon($colegio);

        $this->actingAs($escolar)->postJson("/consentimientos/alumnos/{$alumno->id}/enlace")->assertJsonValidationErrors('aviso');
    }

    public function test_firma_presencial_guarda_firma_pdf_y_documento_del_expediente(): void
    {
        [$colegio, $escolar] = $this->institucionYUsuario('Control escolar');
        $alumno = $this->alumnoCon($colegio);
        $this->avisoVigente($colegio);

        $this->actingAs($escolar)->post("/consentimientos/alumnos/{$alumno->id}/presencial", [
            'firmante_nombre' => 'María López Pérez',
            'firmante_parentesco' => 'madre',
            'acepta_tratamiento' => true,
            'acepta_uso_imagen' => false,
            'firma' => $this->firmaPng(),
        ])->assertRedirect()->assertSessionHasNoErrors();

        $c = $this->enInstitucion($colegio, fn () => Consentimiento::query()->sole());
        $this->assertSame('firmado', $c->estado);
        $this->assertSame('presencial', $c->canal);
        Storage::disk('local')->assertExists($c->firma_ruta);
        Storage::disk('local')->assertExists($c->documento_ruta);
        $this->assertSame(hash('sha256', (string) Storage::disk('local')->get($c->documento_ruta)), $c->documento_hash);
        $this->assertContains('pdf.consentimiento', $this->vistasPdf);

        $documento = $this->enInstitucion($colegio, fn () => Documento::query()->sole());
        $this->assertSame($alumno->id, $documento->documentable_id);
        $this->assertSame('validado', $documento->estado);

        $this->get("/consentimientos/{$c->id}/pdf")->assertOk()->assertHeader('Content-Type', 'application/pdf');

        $this->postJson("/consentimientos/{$c->id}/revocar", ['motivo' => 'Lo solicitó la madre por escrito'])->assertOk()
            ->assertJsonPath('consentimiento.estado', 'revocado');
    }

    public function test_firma_sin_aceptar_o_sin_trazo_se_rechaza(): void
    {
        [$colegio, $escolar] = $this->institucionYUsuario('Control escolar');
        $alumno = $this->alumnoCon($colegio);
        $this->avisoVigente($colegio);

        $this->actingAs($escolar)->post("/consentimientos/alumnos/{$alumno->id}/presencial", [
            'firmante_nombre' => 'María López', 'acepta_tratamiento' => false, 'firma' => 'data:image/png;base64,AAAA',
        ])->assertSessionHasErrors('acepta_tratamiento');

        $this->post("/consentimientos/alumnos/{$alumno->id}/presencial", [
            'firmante_nombre' => 'María López', 'acepta_tratamiento' => true, 'firma' => 'data:image/png;base64,AAAA',
        ])->assertSessionHasErrors('firma');
    }

    public function test_caja_no_gestiona_consentimientos(): void
    {
        [$colegio, $caja] = $this->institucionYUsuario('Caja');
        $alumno = $this->alumnoCon($colegio);
        $this->avisoVigente($colegio);

        $this->actingAs($caja)->postJson("/consentimientos/alumnos/{$alumno->id}/enlace")->assertForbidden();
        $this->get('/consentimientos')->assertForbidden();
        $this->getJson("/consentimientos/alumnos/{$alumno->id}")->assertOk()->assertJsonPath('puede_gestionar', false);
    }

    public function test_aislamiento_de_consentimientos(): void
    {
        [, $directorA] = $this->institucionYUsuario('Dirección');
        [$colegioB] = $this->institucionYUsuario('Dirección');
        $alumnoB = $this->alumnoCon($colegioB);
        $avisoB = $this->avisoVigente($colegioB);
        $cB = $this->enInstitucion($colegioB, fn () => Consentimiento::query()->create([
            'alumno_id' => $alumnoB->id, 'aviso_privacidad_id' => $avisoB->id, 'estado' => 'firmado', 'canal' => 'presencial',
            'firmante_nombre' => 'Tutor B', 'firmado_en' => now(),
        ]));

        $this->actingAs($directorA);
        $this->get("/consentimientos/{$cB->id}/pdf")->assertNotFound();
        $this->postJson("/consentimientos/{$cB->id}/revocar", ['motivo' => 'Intento externo'])->assertNotFound();
        $this->getJson("/consentimientos/alumnos/{$alumnoB->id}")->assertNotFound();
        $this->postJson("/consentimientos/alumnos/{$alumnoB->id}/enlace")->assertNotFound();
        $this->postJson('/consentimientos/enlaces', ['alumnos' => [$alumnoB->id]])->assertNotFound();
        $this->put("/consentimientos/aviso/{$avisoB->id}", ['version' => '9', 'titulo' => 'x', 'contenido' => str_repeat('x', 300)])->assertNotFound();

        $this->get('/consentimientos')->assertOk()->assertInertia(fn ($p) => $p->component('consentimientos/index')
            ->where('alumnos.total', 0)->where('aviso', null));
    }

    public function test_publicar_nueva_version_del_aviso(): void
    {
        [$colegio, $director] = $this->institucionYUsuario('Dirección');
        $v1 = $this->avisoVigente($colegio);

        $this->actingAs($director)->post('/consentimientos/aviso', [
            'version' => '1.1', 'titulo' => 'Aviso actualizado', 'contenido' => str_repeat('Nuevo texto del aviso. ', 15),
        ])->assertRedirect()->assertSessionHasNoErrors();

        $v2 = $this->enInstitucion($colegio, fn () => AvisoPrivacidad::query()->where('version', '1.1')->sole());
        $this->assertFalse($v2->vigente);

        $this->post("/consentimientos/aviso/{$v2->id}/publicar")->assertRedirect();
        $this->assertTrue($v2->refresh()->vigente);
        $this->assertFalse($v1->refresh()->vigente);

        // Publicada ya no se edita.
        $this->put("/consentimientos/aviso/{$v2->id}", ['version' => '1.1', 'titulo' => 'x', 'contenido' => str_repeat('x', 300)])->assertStatus(422);
    }

    public function test_hash_de_token(): void
    {
        $this->assertSame(hash('sha256', 'abc'), ServicioConsentimientos::hashToken('abc'));
    }
}
