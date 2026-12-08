<?php

namespace Database\Seeders\Demo;

use App\Models\Alumno;
use App\Models\AvisoPrivacidad;
use App\Models\Consentimiento;
use App\Models\Documento;
use App\Models\Empleado;
use App\Models\Institucion;
use App\Models\TipoDocumento;
use App\Models\User;
use App\Support\Tenancy\InstitucionActual;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Catálogo de documentos para alumnos y personal, aviso de privacidad base
 * (plantilla a revisar por el área legal) y algunos expedientes y
 * consentimientos de muestra. Se puede ejecutar más de una vez.
 */
class ExpedientesDemoSeeder extends Seeder
{
    /**
     * @var array<string, list<array{0: string, 1: string, 2: bool, 3: bool}>> nombre, descripción, obligatorio, requiere vigencia
     */
    public const CATALOGO = [
        'alumno' => [
            ['Acta de nacimiento', 'Copia legible, ambas caras si aplica.', true, false],
            ['CURP', 'Formato impreso de la CURP vigente (gob.mx/curp).', true, false],
            ['Certificado del nivel anterior', 'Certificado o constancia de estudios del nivel previo.', true, false],
            ['Cartilla de vacunación', 'Hojas con el registro de vacunas.', true, false],
            ['Fotografía', 'Tamaño infantil, fondo blanco, reciente.', true, false],
            ['Comprobante de domicilio', 'No mayor a tres meses (luz, agua, teléfono).', true, true],
            ['INE del tutor', 'Identificación oficial vigente del padre, madre o tutor.', true, true],
        ],
        'empleado' => [
            ['Currículum vitae', 'CV actualizado con experiencia y formación.', true, false],
            ['Título profesional', 'Título del último grado de estudios.', true, false],
            ['Cédula profesional', 'Cédula expedida por la DGP (SEP).', false, false],
            ['INE', 'Identificación oficial vigente.', true, true],
            ['CURP', 'Formato impreso de la CURP.', true, false],
            ['Constancia de situación fiscal', 'RFC: constancia del SAT, no mayor a tres meses.', true, false],
            ['Comprobante de domicilio', 'No mayor a tres meses.', true, true],
            ['Certificado médico', 'Expedido por institución de salud.', false, true],
            ['Contrato firmado', 'Contrato laboral firmado por ambas partes.', true, false],
        ],
    ];

    public function run(InstitucionActual $contexto): void
    {
        foreach (Institucion::all() as $institucion) {
            $contexto->dentroDe($institucion, function () use ($institucion): void {
                $this->catalogo();
                $aviso = $this->aviso($institucion);
                $this->expedientesAlumnos();
                $this->consentimientos($aviso);
            });
        }
    }

    private function catalogo(): void
    {
        foreach (self::CATALOGO as $aplica => $tipos) {
            foreach ($tipos as $orden => [$nombre, $descripcion, $obligatorio, $vigencia]) {
                TipoDocumento::query()->firstOrCreate(
                    ['aplica_a' => $aplica, 'nombre' => $nombre],
                    ['descripcion' => $descripcion, 'obligatorio' => $obligatorio, 'requiere_vigencia' => $vigencia, 'activo' => true, 'orden' => $orden + 1],
                );
            }
        }
    }

    private function aviso(Institucion $institucion): AvisoPrivacidad
    {
        return AvisoPrivacidad::query()->firstOrCreate(['version' => '1.0'], [
            'titulo' => 'Aviso de privacidad integral para alumnos, padres, madres y tutores',
            'contenido' => self::textoAviso($institucion),
            'vigente' => true,
            'publicado_en' => CarbonImmutable::now()->subMonths(4),
        ]);
    }

    /**
     * Texto base de referencia. NO es asesoría legal: cada colegio debe
     * revisarlo con su área jurídica antes de usarlo.
     */
    public static function textoAviso(Institucion $institucion): string
    {
        $nombre = $institucion->razon_social ?: $institucion->nombre;
        $contacto = $institucion->correo_contacto ?: 'el correo de la dirección';

        return <<<TXT
        [PLANTILLA DE REFERENCIA — Debe revisarla y adaptarla el área legal del colegio antes de recabar firmas.]

        ## Identidad y domicilio del responsable
        {$nombre} («la Institución») es responsable del tratamiento de los datos personales que nos proporcionas como padre, madre o tutor, así como de los datos del alumno o alumna a tu cargo, conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP) y su Reglamento.

        ## Datos personales que tratamos
        Del alumno: nombre, CURP, fecha de nacimiento, sexo, fotografía, domicilio, historial académico, calificaciones, asistencia y conducta. Del padre, madre o tutor: nombre, parentesco, teléfono, correo electrónico, domicilio, identificación oficial y, en su caso, datos fiscales para facturación.

        ## Datos personales sensibles
        Para proteger la salud e integridad del alumno tratamos datos sensibles: tipo de sangre, alergias, padecimientos, medicamentos, cartilla de vacunación y, en su caso, información sobre necesidades educativas especiales. Estos datos requieren tu consentimiento expreso y por escrito, que otorgas con tu firma.

        ## Finalidades principales
        a) Inscribir, reinscribir y dar seguimiento académico al alumno; b) integrar y resguardar su expediente escolar; c) cumplir obligaciones ante la Secretaría de Educación Pública y autoridades educativas; d) atender emergencias médicas; e) comunicarnos contigo sobre asuntos escolares; f) cobrar colegiaturas y emitir comprobantes fiscales.

        ## Finalidades secundarias
        Uso de la imagen del alumno en fotografías o videos de actividades escolares para publicaciones y redes sociales institucionales. Puedes negarte a esta finalidad sin que afecte la prestación del servicio educativo; lo indicas en la casilla correspondiente al firmar.

        ## Transferencias
        Podremos transferir datos sin requerir tu consentimiento a autoridades educativas, de salud o judiciales cuando la ley lo exija (artículo 37 de la LFPDPPP). No vendemos ni compartimos tus datos con terceros para fines comerciales.

        ## Derechos ARCO y revocación del consentimiento
        Puedes acceder, rectificar, cancelar u oponerte al tratamiento de tus datos (derechos ARCO), así como revocar tu consentimiento, mediante solicitud por escrito dirigida a la dirección de la Institución o a {$contacto}. Responderemos en un plazo máximo de 20 días hábiles.

        ## Medidas de seguridad
        Los documentos del expediente se guardan en formato digital con acceso restringido al personal autorizado, registro de cada consulta y copias de seguridad.

        ## Cambios al aviso
        Cualquier cambio a este aviso se publicará como una nueva versión y, cuando sea necesario, solicitaremos de nuevo tu consentimiento.
        TXT;
    }

    private function expedientesAlumnos(): void
    {
        if (Documento::query()->where('documentable_type', 'alumno')->exists()) {
            return;
        }

        $tipos = TipoDocumento::query()->where('aplica_a', 'alumno')->orderBy('orden')->get();
        $revisor = User::query()->where('institucion_id', app(InstitucionActual::class)->id())->first();
        $alumnos = Alumno::query()->orderBy('id')->limit(40)->get();

        foreach ($alumnos as $i => $alumno) {
            // Unos completos, otros a medias, otros sin nada: el tablero muestra un caso real.
            $cuantos = match (true) {
                $i % 5 === 0 => $tipos->count(),
                $i % 5 === 4 => 0,
                default => ($i % $tipos->count()) + 1,
            };

            foreach ($tipos->take($cuantos) as $j => $tipo) {
                $estado = match (true) {
                    $i % 5 === 0 => 'validado',
                    $j === 0 && $i % 3 === 0 => 'rechazado',
                    $j % 2 === 0 => 'validado',
                    default => 'pendiente',
                };
                $vence = $tipo->requiere_vigencia ? CarbonImmutable::today()->addDays($i % 7 === 1 ? -10 : 120 + $i) : null;

                self::documentoDemo($alumno, $tipo, $estado, $vence, $revisor, $estado === 'rechazado' ? 'La imagen está borrosa; vuelve a tomar la foto con buena luz.' : null);
            }
        }
    }

    private function consentimientos(AvisoPrivacidad $aviso): void
    {
        if (Consentimiento::query()->exists()) {
            return;
        }

        $alumnos = Alumno::query()->with('tutores')->orderBy('id')->limit(30)->get();
        $usuario = User::query()->where('institucion_id', app(InstitucionActual::class)->id())->first();

        foreach ($alumnos as $i => $alumno) {
            $tutor = $alumno->tutores->first();

            if ($i % 4 === 3) {
                continue; // Sin consentimiento.
            }

            if ($i % 4 === 2) {
                Consentimiento::query()->create([
                    'alumno_id' => $alumno->id, 'tutor_id' => $tutor?->id, 'aviso_privacidad_id' => $aviso->id,
                    'estado' => 'pendiente', 'canal' => 'remoto', 'token_hash' => hash('sha256', Str::random(48)),
                    'token_expira_en' => CarbonImmutable::now()->addDays(5), 'solicitado_por' => $usuario?->id,
                ]);

                continue;
            }

            $firmado = CarbonImmutable::now()->subDays(20 + $i)->setTime(9 + $i % 8, 12);
            $consentimiento = Consentimiento::query()->create([
                'alumno_id' => $alumno->id, 'tutor_id' => $tutor?->id, 'aviso_privacidad_id' => $aviso->id,
                'estado' => 'firmado', 'canal' => $i % 2 === 0 ? 'presencial' : 'remoto',
                'firmante_nombre' => $tutor?->nombreCompleto() ?? 'Tutor de '.$alumno->nombre,
                'firmante_parentesco' => $tutor?->pivot?->getAttribute('parentesco'),
                'acepta_uso_imagen' => $i % 3 !== 0, 'firmado_en' => $firmado,
                'ip' => '189.203.'.($i + 10).'.'.(40 + $i), 'user_agent' => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Mobile/15E148',
                'solicitado_por' => $usuario?->id,
            ]);

            $ruta = app(InstitucionActual::class)->rutaArchivos("consentimientos/{$consentimiento->id}/firma-demo.png");
            Storage::disk('local')->put($ruta, self::firmaDemo($i));
            $consentimiento->forceFill(['firma_ruta' => $ruta])->save();
        }
    }

    /**
     * Documento de muestra: una imagen generada (nunca datos reales).
     */
    public static function documentoDemo(Alumno|Empleado $dueno, TipoDocumento $tipo, string $estado, ?CarbonImmutable $vence, ?User $revisor, ?string $observaciones = null): Documento
    {
        $contenido = self::imagenDemo($tipo->nombre, $dueno->nombreCompleto());
        $ruta = app(InstitucionActual::class)->rutaArchivos(sprintf('expedientes/%s/%d/%s.png', $dueno->getMorphClass(), $dueno->getKey(), Str::uuid()));
        Storage::disk('local')->put($ruta, $contenido);

        /** @var Documento $documento */
        $documento = $dueno->documentos()->make([
            'tipo_documento_id' => $tipo->id,
            'nombre' => $tipo->nombre,
            'ruta' => $ruta,
            'mime' => 'image/png',
            'tamano' => strlen($contenido),
            'hash' => hash('sha256', $contenido),
            'origen' => crc32($ruta) % 2 === 0 ? 'camara' : 'archivo',
            'estado' => $estado,
            'observaciones' => $observaciones,
            'vence_en' => $vence,
            'subido_por' => $revisor?->id,
            'revisado_por' => $estado !== 'pendiente' ? $revisor?->id : null,
            'revisado_en' => $estado !== 'pendiente' ? CarbonImmutable::now()->subDays(3) : null,
        ]);
        $documento->save();

        return $documento;
    }

    private static function imagenDemo(string $titulo, string $nombre): string
    {
        if (! function_exists('imagecreatetruecolor')) {
            // PNG 1×1 si GD no está disponible.
            return (string) base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=');
        }

        $img = imagecreatetruecolor(850, 1100);
        $papel = imagecolorallocate($img, 250, 250, 246);
        $tinta = imagecolorallocate($img, 23, 37, 31);
        $gris = imagecolorallocate($img, 200, 206, 200);
        $verde = imagecolorallocate($img, 25, 63, 53);
        imagefill($img, 0, 0, $papel);
        imagefilledrectangle($img, 0, 0, 850, 90, $verde);
        imagestring($img, 5, 40, 35, 'DOCUMENTO DE DEMOSTRACION', $papel);
        imagestring($img, 5, 40, 140, Str::ascii($titulo), $tinta);
        imagestring($img, 4, 40, 170, Str::ascii($nombre), $tinta);

        for ($y = 240; $y < 1000; $y += 34) {
            imagefilledrectangle($img, 40, $y, 40 + (($y * 7) % 400) + 340, $y + 10, $gris);
        }

        ob_start();
        imagepng($img, null, 9);
        imagedestroy($img);

        return (string) ob_get_clean();
    }

    private static function firmaDemo(int $semilla): string
    {
        if (! function_exists('imagecreatetruecolor')) {
            return self::imagenDemo('Firma', '');
        }

        $img = imagecreatetruecolor(600, 200);
        imagesavealpha($img, true);
        imagefill($img, 0, 0, imagecolorallocatealpha($img, 0, 0, 0, 127));
        $tinta = imagecolorallocate($img, 23, 37, 31);
        imagesetthickness($img, 3);
        $px = 40;
        $py = 120;

        for ($x = 40; $x < 540; $x += 6) {
            $y = (int) (110 + 45 * sin(($x + $semilla * 17) / 23) * cos($x / 61));
            imageline($img, $px, $py, $x, $y, $tinta);
            [$px, $py] = [$x, $y];
        }

        ob_start();
        imagepng($img);
        imagedestroy($img);

        return (string) ob_get_clean();
    }
}
