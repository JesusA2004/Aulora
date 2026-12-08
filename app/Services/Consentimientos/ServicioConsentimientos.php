<?php

namespace App\Services\Consentimientos;

use App\Models\Alumno;
use App\Models\AvisoPrivacidad;
use App\Models\Consentimiento;
use App\Models\Documento;
use App\Models\Tutor;
use App\Models\User;
use App\Services\Expedientes\GestorDocumentos;
use App\Services\Pdf\DatosMembrete;
use App\Services\Pdf\GeneradorPdf;
use App\Services\Pdf\PdfNoDisponibleException;
use App\Support\Tenancy\InstitucionActual;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Consentimiento del tutor para tratar los datos personales del alumno
 * (LFPDPPP). Se firma en la escuela o desde un enlace de un solo uso; queda
 * la firma, el PDF con el texto íntegro del aviso aceptado y su huella.
 */
class ServicioConsentimientos
{
    public const DIAS_VIGENCIA_ENLACE = 7;

    public function __construct(
        private readonly InstitucionActual $contexto,
        private readonly GeneradorPdf $pdf,
        private readonly DatosMembrete $membrete,
        private readonly GestorDocumentos $documentos,
    ) {}

    public static function hashToken(string $token): string
    {
        return hash('sha256', $token);
    }

    /**
     * Crea un enlace de firma remota. El token solo existe en la respuesta;
     * en la base de datos queda su hash. Los enlaces pendientes anteriores del
     * alumno dejan de servir.
     *
     * @return array{consentimiento: Consentimiento, token: string, url: string}
     */
    public function crearEnlace(Alumno $alumno, ?Tutor $tutor, User $usuario): array
    {
        $aviso = $this->avisoVigente();
        $token = Str::random(48);

        $consentimiento = DB::transaction(function () use ($alumno, $tutor, $usuario, $aviso, $token): Consentimiento {
            $this->expirarPendientes($alumno);

            $consentimiento = Consentimiento::query()->create([
                'alumno_id' => $alumno->id,
                'tutor_id' => $tutor?->id,
                'aviso_privacidad_id' => $aviso->id,
                'estado' => 'pendiente',
                'canal' => 'remoto',
                'token_hash' => self::hashToken($token),
                'token_expira_en' => CarbonImmutable::now()->addDays(self::DIAS_VIGENCIA_ENLACE),
                'solicitado_por' => $usuario->id,
            ]);

            activity('consentimientos')->performedOn($consentimiento)->causedBy($usuario)->event('enlace_generado')
                ->withProperties(['alumno_id' => $alumno->id, 'expira' => $consentimiento->token_expira_en?->toIso8601String()])
                ->log('Enlace de firma remota generado');

            return $consentimiento;
        });

        return ['consentimiento' => $consentimiento, 'token' => $token, 'url' => route('firma.mostrar', $token)];
    }

    /**
     * Firma presencial: el tutor firma en el dispositivo de la escuela.
     *
     * @param  array{firmante_nombre: string, firmante_parentesco?: string|null, acepta_uso_imagen?: bool, firma: string, tutor_id?: int|null}  $datos
     */
    public function firmarPresencial(Alumno $alumno, array $datos, User $usuario, string $ip, ?string $agente): Consentimiento
    {
        $aviso = $this->avisoVigente();

        $consentimiento = DB::transaction(function () use ($alumno, $datos, $usuario, $aviso): Consentimiento {
            $this->expirarPendientes($alumno);

            return Consentimiento::query()->create([
                'alumno_id' => $alumno->id,
                'tutor_id' => $datos['tutor_id'] ?? null,
                'aviso_privacidad_id' => $aviso->id,
                'estado' => 'pendiente',
                'canal' => 'presencial',
                'solicitado_por' => $usuario->id,
            ]);
        });

        return $this->firmar($consentimiento, $datos, $ip, $agente, $usuario);
    }

    /**
     * Registra la firma: guarda el PNG, marca firmado y genera el PDF. Si el
     * servicio de PDF falla, la firma ya quedó y el PDF se genera al descargar.
     *
     * @param  array{firmante_nombre: string, firmante_parentesco?: string|null, acepta_uso_imagen?: bool, firma: string}  $datos
     */
    public function firmar(Consentimiento $consentimiento, array $datos, string $ip, ?string $agente, ?User $usuario = null): Consentimiento
    {
        $png = $this->decodificarFirma($datos['firma']);
        $carpeta = $this->contexto->rutaArchivos('consentimientos/'.$consentimiento->id);
        $rutaFirma = $carpeta.'/firma-'.Str::random(8).'.png';

        DB::transaction(function () use ($consentimiento, $datos, $ip, $agente, $png, $rutaFirma, $usuario): void {
            /** @var Consentimiento $bloqueado */
            $bloqueado = Consentimiento::query()->whereKey($consentimiento->id)->lockForUpdate()->firstOrFail();

            if ($bloqueado->estado !== 'pendiente') {
                throw ValidationException::withMessages(['firma' => 'Este consentimiento ya no se puede firmar.']);
            }

            Storage::disk(GestorDocumentos::DISCO)->put($rutaFirma, $png);

            $consentimiento->forceFill([
                'estado' => 'firmado',
                'firmante_nombre' => Str::limit(trim($datos['firmante_nombre']), 155, ''),
                'firmante_parentesco' => $datos['firmante_parentesco'] ?? null,
                'acepta_uso_imagen' => (bool) ($datos['acepta_uso_imagen'] ?? false),
                'firma_ruta' => $rutaFirma,
                'firmado_en' => CarbonImmutable::now(),
                'ip' => $ip,
                'user_agent' => Str::limit((string) $agente, 295, ''),
                'token_expira_en' => null,
            ])->save();

            activity('consentimientos')->performedOn($consentimiento)->causedBy($usuario)->event('firmado')
                ->withProperties(['canal' => $consentimiento->canal, 'ip' => $ip, 'firma_hash' => hash('sha256', $png), 'aviso_id' => $consentimiento->aviso_privacidad_id])
                ->log('Consentimiento firmado');
        });

        try {
            $this->generarPdf($consentimiento->refresh(), $usuario);
        } catch (PdfNoDisponibleException) {
            // La firma ya está guardada; el PDF se genera en la primera descarga.
        }

        return $consentimiento;
    }

    /**
     * Genera (o regenera si falta) el PDF probatorio y lo registra en el
     * expediente del alumno.
     *
     * @throws PdfNoDisponibleException
     */
    public function generarPdf(Consentimiento $consentimiento, ?User $usuario = null): string
    {
        $disco = Storage::disk(GestorDocumentos::DISCO);

        if ($consentimiento->documento_ruta !== null && $disco->exists($consentimiento->documento_ruta)) {
            return $consentimiento->documento_ruta;
        }

        $consentimiento->loadMissing(['alumno.plantel', 'tutor', 'aviso']);
        $firma = $consentimiento->firma_ruta ? (string) $disco->get($consentimiento->firma_ruta) : '';

        $contenido = $this->pdf->desdeVista('pdf.consentimiento', [
            ...$this->membrete->obtener(),
            'titulo' => 'Consentimiento de tratamiento de datos',
            'subtitulo' => sprintf('Folio C-%06d · Aviso versión %s', $consentimiento->id, $consentimiento->aviso->version),
            'c' => $consentimiento,
            'firmaData' => $firma !== '' ? 'data:image/png;base64,'.base64_encode($firma) : null,
            'hashAviso' => hash('sha256', $consentimiento->aviso->contenido),
            'hashFirma' => $firma !== '' ? hash('sha256', $firma) : null,
        ], ['pie' => sprintf('Consentimiento C-%06d', $consentimiento->id)]);

        $ruta = $this->contexto->rutaArchivos(sprintf('consentimientos/%d/consentimiento-%06d.pdf', $consentimiento->id, $consentimiento->id));

        $this->documentos->registrarContenido($consentimiento->alumno, $contenido, 'pdf', 'application/pdf', [
            'nombre' => sprintf('Consentimiento de tratamiento de datos (aviso v%s)', $consentimiento->aviso->version),
            'origen' => 'firma',
            'estado' => 'validado',
        ], $usuario, $ruta);

        $consentimiento->forceFill(['documento_ruta' => $ruta, 'documento_hash' => hash('sha256', $contenido)])->save();

        return $ruta;
    }

    public function revocar(Consentimiento $consentimiento, string $motivo, User $usuario): void
    {
        abort_unless($consentimiento->estado === 'firmado', 422, 'Solo se puede revocar un consentimiento firmado.');

        $consentimiento->forceFill([
            'estado' => 'revocado',
            'revocado_en' => CarbonImmutable::now(),
            'motivo_revocacion' => Str::limit($motivo, 295, ''),
        ])->save();

        if ($consentimiento->documento_ruta) {
            Documento::query()->where('ruta', $consentimiento->documento_ruta)->update([
                'observaciones' => Str::limit('Revocado el '.now()->format('d/m/Y').': '.$motivo, 495, ''),
            ]);
        }

        activity('consentimientos')->performedOn($consentimiento)->causedBy($usuario)->event('revocado')
            ->withProperties(['motivo' => $motivo])->log('Consentimiento revocado');
    }

    public function avisoVigente(): AvisoPrivacidad
    {
        return AvisoPrivacidad::vigente()
            ?? throw ValidationException::withMessages(['aviso' => 'Publica un aviso de privacidad antes de recabar consentimientos.']);
    }

    private function expirarPendientes(Alumno $alumno): void
    {
        Consentimiento::query()
            ->where('alumno_id', $alumno->id)
            ->where('estado', 'pendiente')
            ->update(['estado' => 'expirado', 'token_hash' => null, 'token_expira_en' => null]);
    }

    /**
     * Acepta solo un PNG en data URI de tamaño razonable.
     */
    private function decodificarFirma(string $dataUri): string
    {
        if (! preg_match('#^data:image/png;base64,([A-Za-z0-9+/=]+)$#', $dataUri, $m)) {
            throw ValidationException::withMessages(['firma' => 'La firma no es válida. Vuelve a firmar.']);
        }

        $png = (string) base64_decode($m[1], true);
        $info = $png !== '' ? @getimagesizefromstring($png) : false;

        if ($info === false || $info[2] !== IMAGETYPE_PNG || strlen($png) > 1_500_000 || $info[0] < 50 || $info[1] < 20) {
            throw ValidationException::withMessages(['firma' => 'La firma no es válida. Vuelve a firmar.']);
        }

        return $png;
    }
}
