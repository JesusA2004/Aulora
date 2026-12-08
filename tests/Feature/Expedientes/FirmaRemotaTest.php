<?php

namespace Tests\Feature\Expedientes;

use App\Models\Consentimiento;
use App\Models\Institucion;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\Concerns\ConInstitucion;
use Tests\TestCase;

class FirmaRemotaTest extends TestCase
{
    use AyudasExpedientes, ConInstitucion, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        Storage::fake('local');
        $this->pdfFalso();
    }

    /**
     * @return array{0: Institucion, 1: string}
     */
    private function enlace(): array
    {
        [$colegio, $escolar] = $this->institucionYUsuario('Control escolar');
        $alumno = $this->alumnoCon($colegio);
        $this->avisoVigente($colegio);
        $url = $this->actingAs($escolar)->postJson("/consentimientos/alumnos/{$alumno->id}/enlace")->json('url');
        auth()->logout();

        return [$colegio, basename((string) parse_url($url, PHP_URL_PATH))];
    }

    private function datosFirma(): array
    {
        return [
            'firmante_nombre' => 'Laura Gómez Rivera',
            'firmante_parentesco' => 'madre',
            'acepta_tratamiento' => true,
            'acepta_uso_imagen' => true,
            'firma' => $this->firmaPng(),
        ];
    }

    public function test_token_valido_muestra_el_aviso_y_permite_firmar_una_sola_vez(): void
    {
        [$colegio, $token] = $this->enlace();

        $this->get("/firma/{$token}")->assertOk()->assertInertia(fn ($p) => $p
            ->component('firma/mostrar')
            ->where('estado', 'pendiente')
            ->where('aviso.version', '1.0')
            ->where('institucion.nombre', $colegio->nombre));

        $this->post("/firma/{$token}", $this->datosFirma())->assertRedirect("/firma/{$token}")->assertSessionHasNoErrors();

        $c = $this->enInstitucion($colegio, fn () => Consentimiento::query()->sole());
        $this->assertSame('firmado', $c->estado);
        $this->assertSame('remoto', $c->canal);
        $this->assertTrue($c->acepta_uso_imagen);
        $this->assertNotNull($c->ip);
        $this->assertNotNull($c->documento_hash);
        Storage::disk('local')->assertExists($c->documento_ruta);

        // Reutilizar el enlace no permite volver a firmar.
        $this->post("/firma/{$token}", $this->datosFirma())->assertSessionHasErrors('firma');
        $this->get("/firma/{$token}")->assertOk()->assertInertia(fn ($p) => $p->where('estado', 'firmado')->missing('aviso'));
        $this->assertSame(1, $this->enInstitucion($colegio, fn () => Consentimiento::query()->where('estado', 'firmado')->count()));
    }

    public function test_token_expirado(): void
    {
        [$colegio, $token] = $this->enlace();
        $this->enInstitucion($colegio, fn () => Consentimiento::query()->update(['token_expira_en' => now()->subMinute()]));

        $this->get("/firma/{$token}")->assertStatus(410)->assertInertia(fn ($p) => $p->where('estado', 'vencido')->missing('aviso'));
        $this->post("/firma/{$token}", $this->datosFirma())->assertSessionHasErrors('firma');
        $this->assertSame('pendiente', $this->enInstitucion($colegio, fn () => Consentimiento::query()->sole()->estado));
    }

    public function test_token_inexistente_o_reemplazado(): void
    {
        $this->get('/firma/'.str_repeat('x', 48))->assertNotFound();

        [$colegio, $token] = $this->enlace();
        // Un nuevo enlace invalida el anterior.
        $alumno = $this->enInstitucion($colegio, fn () => Consentimiento::query()->sole()->alumno);
        $escolar = User::query()->where('institucion_id', $colegio->id)->first();
        $this->actingAs($escolar)->postJson("/consentimientos/alumnos/{$alumno->id}/enlace")->assertCreated();
        auth()->logout();

        $this->get("/firma/{$token}")->assertNotFound();
    }
}
