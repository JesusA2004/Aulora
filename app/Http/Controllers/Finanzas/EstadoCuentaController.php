<?php

namespace App\Http\Controllers\Finanzas;

use App\Http\Controllers\Controller;
use App\Models\Alumno;
use App\Services\Finanzas\EstadoCuenta;
use App\Services\Pdf\DatosMembrete;
use App\Services\Pdf\GeneradorPdf;
use App\Services\Pdf\PdfNoDisponibleException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class EstadoCuentaController extends Controller
{
    public function show(int $alumno, EstadoCuenta $estadoCuenta): Response
    {
        $alumno = Alumno::query()->findOrFail($alumno);

        return Inertia::render('finanzas/estado-cuenta', $estadoCuenta->de($alumno));
    }

    public function pdf(int $alumno, EstadoCuenta $estadoCuenta, GeneradorPdf $pdf, DatosMembrete $membrete): HttpResponse|RedirectResponse
    {
        $alumno = Alumno::query()->findOrFail($alumno);
        $datos = $estadoCuenta->de($alumno);

        try {
            $contenido = $pdf->desdeVista('pdf.estado-cuenta', [
                ...$membrete->obtener(),
                ...$datos,
                'titulo' => 'Estado de cuenta',
                'subtitulo' => sprintf('Al %s', now()->locale('es')->translatedFormat('j \d\e F \d\e Y')),
            ], ['pie' => sprintf('Estado de cuenta de %s', $datos['alumno']['nombre'])]);
        } catch (PdfNoDisponibleException $e) {
            Inertia::flash('toast', ['type' => 'error', 'message' => $e->getMessage()]);

            return back();
        }

        return response($contenido, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => sprintf('inline; filename="estado-cuenta-%s-%s.pdf"', $alumno->matricula, Str::slug($alumno->apellido_paterno)),
        ]);
    }
}
