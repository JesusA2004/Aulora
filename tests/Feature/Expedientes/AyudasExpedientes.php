<?php

namespace Tests\Feature\Expedientes;

use App\Models\Alumno;
use App\Models\AvisoPrivacidad;
use App\Models\Institucion;
use App\Models\TipoDocumento;
use App\Models\Tutor;
use App\Models\User;
use App\Services\Pdf\GeneradorPdf;
use Illuminate\Http\UploadedFile;

/**
 * Datos y dobles compartidos por las pruebas de expedientes y consentimientos.
 */
trait AyudasExpedientes
{
    /** @var list<string> Vistas que se pidieron al generador de PDF falso. */
    public array $vistasPdf = [];

    /**
     * Sustituye el generador (Chrome) por uno que renderiza la vista Blade y
     * devuelve un PDF mínimo.
     */
    protected function pdfFalso(): void
    {
        $prueba = $this;

        app()->instance(GeneradorPdf::class, new class($prueba) extends GeneradorPdf
        {
            public function __construct(private readonly object $prueba) {}

            public function desdeVista(string $vista, array $datos, array $opciones = []): string
            {
                view($vista, $datos)->render();
                $this->prueba->vistasPdf[] = $vista;

                return "%PDF-1.4\n% falso ".$vista."\n%%EOF";
            }
        });
    }

    /**
     * institucionConUsuario() con el usuario recargado de la BD (así trae los
     * valores por omisión de columnas como `activo`).
     *
     * @param  array<string, mixed>  $atributos
     * @return array{0: Institucion, 1: User}
     */
    protected function institucionYUsuario(string $rol = 'Dirección', array $atributos = []): array
    {
        [$institucion, $usuario] = $this->institucionConUsuario($rol, $atributos);

        return [$institucion, $usuario->refresh()];
    }

    protected function alumnoCon(Institucion $institucion, bool $conTutor = true): Alumno
    {
        return $this->enInstitucion($institucion, function () use ($conTutor): Alumno {
            $alumno = Alumno::factory()->create();

            if ($conTutor) {
                $alumno->tutores()->attach(Tutor::factory()->create(['telefono' => '3312345678']), ['parentesco' => 'madre']);
            }

            return $alumno;
        });
    }

    protected function tipo(Institucion $institucion, string $aplica = 'alumno', array $extra = []): TipoDocumento
    {
        return $this->enInstitucion($institucion, fn () => TipoDocumento::query()->create([
            'aplica_a' => $aplica, 'nombre' => $extra['nombre'] ?? 'Acta de nacimiento', 'obligatorio' => true, ...$extra,
        ]));
    }

    protected function avisoVigente(Institucion $institucion): AvisoPrivacidad
    {
        return $this->enInstitucion($institucion, fn () => AvisoPrivacidad::query()->create([
            'version' => '1.0', 'titulo' => 'Aviso de privacidad', 'contenido' => str_repeat('Texto del aviso de privacidad. ', 20),
            'vigente' => true, 'publicado_en' => now(),
        ]));
    }

    protected function firmaPng(): string
    {
        $img = imagecreatetruecolor(300, 100);
        imageline($img, 10, 50, 290, 60, imagecolorallocate($img, 255, 255, 255));
        ob_start();
        imagepng($img);

        return 'data:image/png;base64,'.base64_encode((string) ob_get_clean());
    }

    protected function foto(string $nombre = 'foto.jpg'): UploadedFile
    {
        return UploadedFile::fake()->image($nombre, 300, 400);
    }
}
