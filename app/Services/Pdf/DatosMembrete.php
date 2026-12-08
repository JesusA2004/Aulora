<?php

namespace App\Services\Pdf;

use App\Models\Institucion;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Support\Facades\Storage;

/**
 * Datos del membrete para `pdf.layout`: institución activa y su logotipo
 * incrustado (data URI) para que Chrome no tenga que pedirlo por red.
 */
class DatosMembrete
{
    public function __construct(private readonly InstitucionActual $contexto) {}

    /**
     * @return array{institucion: Institucion|null, logoData: string|null}
     */
    public function obtener(): array
    {
        $institucion = $this->contexto->obtener();
        $logo = null;

        if ($institucion?->logo_path && Storage::disk('local')->exists($institucion->logo_path)) {
            $mime = Storage::disk('local')->mimeType($institucion->logo_path) ?: 'image/png';
            $logo = sprintf('data:%s;base64,%s', $mime, base64_encode((string) Storage::disk('local')->get($institucion->logo_path)));
        }

        return ['institucion' => $institucion, 'logoData' => $logo];
    }
}
