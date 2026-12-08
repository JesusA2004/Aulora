<?php

namespace App\Http\Controllers\Reportes;

use App\Http\Controllers\Controller;
use App\Models\ReporteGuardado;
use App\Models\User;
use App\Services\Pdf\PdfNoDisponibleException;
use App\Services\Reportes\CatalogoReportes;
use App\Services\Reportes\MotorReportes;
use App\Services\Reportes\ReporteExcel;
use App\Services\Reportes\ReportePdf;
use App\Services\Reportes\ReportesPredefinidos;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

/**
 * Ejecución de reportes: vista previa (JSON y PDF real), descargas en PDF y
 * Excel, y valores reales para los filtros de catálogo. Cada ejecución vuelve
 * a validar la definición y los permisos del usuario que la corre.
 */
class EjecucionReportesController extends Controller
{
    public function __construct(
        private readonly MotorReportes $motor,
        private readonly CatalogoReportes $catalogo,
        private readonly ReportePdf $pdf,
        private readonly ReporteExcel $excel,
        private readonly ReportesPredefinidos $predefinidos,
    ) {}

    public function vistaPrevia(Request $request): JsonResponse
    {
        $usuario = $this->usuario($request);
        $limite = (int) config('reportes.limites.vista_previa', 50);
        $resultado = $this->motor->ejecutar($this->motor->normalizar($this->definicion($request), $usuario), $usuario, $limite);
        $tipos = array_column($resultado['columnas'], 'tipo');
        $formatear = fn (array $fila): array => array_map(fn ($v, int $i): string => MotorReportes::formatear($v, $tipos[$i] ?? 'texto'), $fila, array_keys($fila));
        $formatearTotales = fn (array $t): array => array_map(fn ($v, int $i): ?string => $v === null ? null : (is_string($v) ? $v : MotorReportes::formatear($v, $tipos[$i] ?? 'numero')), $t, array_keys($t));

        return response()->json([
            'titulo' => $resultado['titulo'],
            'columnas' => $resultado['columnas'],
            'filas' => array_map($formatear, $resultado['filas']),
            'total' => $resultado['total'],
            'limite' => $limite,
            'totales' => $resultado['totales'] === null ? null : $formatearTotales($resultado['totales']),
            'grupos' => $resultado['grupos'] === null ? null : array_map(fn (array $g): array => [
                'etiqueta' => $g['etiqueta'],
                'conteo' => $g['conteo'],
                'subtotales' => $formatearTotales($g['subtotales']),
            ], $resultado['grupos']),
            'agrupado_por' => $resultado['agrupado_por'],
            'grafica' => $resultado['grafica'],
            'avisos' => $resultado['avisos'],
            'filtros_texto' => $resultado['filtros_texto'],
        ]);
    }

    /**
     * El PDF real con lo que está en pantalla, sin guardar nada.
     */
    public function vistaPreviaPdf(Request $request): Response
    {
        $usuario = $this->exportador($request);

        return $this->respuestaPdf($this->motor->normalizar($this->definicion($request), $usuario), $usuario, 'inline', registrar: false);
    }

    public function exportar(Request $request): Response
    {
        $usuario = $this->exportador($request);
        $definicion = $this->motor->normalizar($this->definicion($request), $usuario);

        return $request->input('formato') === 'pdf'
            ? $this->respuestaPdf($definicion, $usuario, 'attachment')
            : $this->respuestaExcel($definicion, $usuario);
    }

    public function exportarGuardado(Request $request, ReporteGuardado $reporte, string $formato): Response
    {
        $usuario = $this->exportador($request);
        abort_unless(ReportesController::visible($reporte, $usuario), 404);

        return $formato === 'pdf'
            ? $this->respuestaPdf($reporte->definicion, $usuario, 'attachment', $reporte->id)
            : $this->respuestaExcel($reporte->definicion, $usuario, $reporte->id);
    }

    public function exportarPredefinido(Request $request, string $clave, string $formato): Response
    {
        $usuario = $this->exportador($request);
        $predefinido = $this->predefinidos->buscar($usuario, $clave);
        abort_if($predefinido === null, 404);

        return $formato === 'pdf'
            ? $this->respuestaPdf($predefinido['definicion'], $usuario, 'attachment')
            : $this->respuestaExcel($predefinido['definicion'], $usuario);
    }

    public function opciones(Request $request, string $fuente, string $campo): JsonResponse
    {
        $opciones = $this->catalogo->opciones($this->usuario($request), $fuente, $campo);
        abort_if($opciones === null, 404);

        return response()->json($opciones);
    }

    /**
     * @param  array<string, mixed>  $definicion
     */
    private function respuestaPdf(array $definicion, User $usuario, string $disposicion, ?int $reporteId = null, bool $registrar = true): Response
    {
        $resultado = $this->motor->ejecutar($definicion, $usuario);

        try {
            $pdf = $this->pdf->generar($resultado, $usuario->name);
        } catch (PdfNoDisponibleException $e) {
            return response()->json(['message' => $e->getMessage()], 503);
        }

        if ($registrar) {
            $this->registrar($usuario, $resultado, 'pdf', $reporteId);
        }

        return response($pdf, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => sprintf('%s; filename="%s.pdf"', $disposicion, $this->archivo($resultado['titulo'])),
            'Cache-Control' => 'private, no-store',
        ]);
    }

    /**
     * @param  array<string, mixed>  $definicion
     */
    private function respuestaExcel(array $definicion, User $usuario, ?int $reporteId = null): Response
    {
        $resultado = $this->motor->ejecutar($definicion, $usuario);
        $libro = $this->excel->generar($resultado);
        $this->registrar($usuario, $resultado, 'excel', $reporteId);

        return response()->streamDownload(
            function () use ($libro): void {
                $this->excel->escritor($libro)->save('php://output');
                $libro->disconnectWorksheets();
            },
            $this->archivo($resultado['titulo']).'.xlsx',
            ['Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Cache-Control' => 'private, no-store'],
        );
    }

    /**
     * Bitácora: fuente, columnas y conteo. Nunca valores de los registros.
     *
     * @param  array<string, mixed>  $resultado
     */
    private function registrar(User $usuario, array $resultado, string $formato, ?int $reporteId): void
    {
        activity('reportes')
            ->causedBy($usuario)
            ->event('exportado')
            ->withProperties([
                'fuente' => $resultado['fuente'],
                'formato' => $formato,
                'columnas' => array_column($resultado['columnas'], 'clave'),
                'registros' => $resultado['total'],
                'reporte_id' => $reporteId,
            ])
            ->log(sprintf('Exportó un reporte de %s a %s', mb_strtolower((string) $resultado['fuente_etiqueta']), $formato === 'pdf' ? 'PDF' : 'Excel'));
    }

    private function archivo(string $titulo): string
    {
        return (Str::slug($titulo) ?: 'reporte').'-'.now('America/Mexico_City')->format('Ymd-Hi');
    }

    /**
     * @return array<string, mixed>
     */
    private function definicion(Request $request): array
    {
        return $request->validate(
            ['definicion' => ['required', 'array']],
            ['definicion.required' => 'Configura el reporte primero.'],
        )['definicion'];
    }

    private function exportador(Request $request): User
    {
        $usuario = $this->usuario($request);
        abort_unless($usuario->can('reportes.exportar'), 403, 'No tienes permiso para exportar reportes.');

        return $usuario;
    }

    private function usuario(Request $request): User
    {
        /** @var User $usuario */
        $usuario = $request->user();

        return $usuario;
    }
}
