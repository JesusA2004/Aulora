<?php

namespace App\Http\Controllers\Expedientes;

use App\Http\Controllers\Controller;
use App\Http\Requests\Expedientes\SubirDocumentoRequest;
use App\Models\Alumno;
use App\Models\Documento;
use App\Models\Empleado;
use App\Models\User;
use App\Policies\DocumentoPolicy;
use App\Services\Expedientes\GestorDocumentos;
use App\Services\Expedientes\ResumenExpediente;
use App\Services\Pdf\PdfNoDisponibleException;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Documentos del expediente de un alumno o empleado. Responde JSON para que
 * el componente `DocumentosExpediente` se incruste en cualquier ficha.
 */
class DocumentosController extends Controller
{
    public function __construct(
        private readonly GestorDocumentos $gestor,
        private readonly ResumenExpediente $resumen,
    ) {}

    public function index(Request $request, string $tipo, int $id): JsonResponse
    {
        $dueno = $this->dueno($request->user(), $tipo, $id, 'expedientes.ver');
        $usuario = $request->user();

        return response()->json([
            ...$this->resumen->paraDueno($dueno),
            'permisos' => [
                'subir' => DocumentoPolicy::puedeEnTipo($usuario, $tipo, 'expedientes.subir'),
                'validar' => DocumentoPolicy::puedeEnTipo($usuario, $tipo, 'expedientes.validar'),
                'eliminar' => DocumentoPolicy::puedeEnTipo($usuario, $tipo, 'expedientes.eliminar'),
            ],
            'limites' => ['mb' => SubirDocumentoRequest::MAX_KB / 1024, 'fotos' => SubirDocumentoRequest::MAX_FOTOS],
        ]);
    }

    public function store(SubirDocumentoRequest $request, string $tipo, int $id): JsonResponse
    {
        /** @var User $usuario */
        $usuario = $request->user();
        $dueno = $this->dueno($usuario, $tipo, $id, 'expedientes.subir');

        try {
            $documento = $this->guardar($request, $dueno, $usuario);
        } catch (PdfNoDisponibleException $e) {
            return response()->json(['message' => $e->getMessage()], 503);
        }

        return response()->json([
            'message' => 'Documento agregado al expediente',
            'documento' => $this->resumen->documento($documento->load(['tipo', 'subidoPor'])),
        ], 201);
    }

    public function reemplazar(SubirDocumentoRequest $request, int $documento): JsonResponse
    {
        $documento = $this->buscar($documento);
        Gate::authorize('reemplazar', $documento);
        /** @var User $usuario */
        $usuario = $request->user();
        /** @var Alumno|Empleado $dueno */
        $dueno = $documento->documentable;

        try {
            $nuevo = $this->guardar($request, $dueno, $usuario);
        } catch (PdfNoDisponibleException $e) {
            return response()->json(['message' => $e->getMessage()], 503);
        }

        $this->gestor->reemplazar($documento, $nuevo, $usuario);

        return response()->json([
            'message' => 'Documento reemplazado',
            'documento' => $this->resumen->documento($nuevo->load(['tipo', 'subidoPor'])),
        ]);
    }

    public function ver(Request $request, int $documento): StreamedResponse
    {
        return $this->entregar($request, $documento, 'inline');
    }

    public function descargar(Request $request, int $documento): StreamedResponse
    {
        return $this->entregar($request, $documento, 'attachment');
    }

    public function revisar(Request $request, int $documento): JsonResponse
    {
        $documento = $this->buscar($documento);
        Gate::authorize('validar', $documento);

        $datos = $request->validate([
            'estado' => ['required', 'in:validado,rechazado'],
            'observaciones' => ['nullable', 'string', 'max:500', 'required_if:estado,rechazado'],
            'vence_en' => ['nullable', 'date_format:Y-m-d'],
        ], ['observaciones.required_if' => 'Escribe por qué se rechaza para que se pueda corregir.']);

        $documento->forceFill([
            'estado' => $datos['estado'],
            'observaciones' => $datos['observaciones'] ?? null,
            'vence_en' => array_key_exists('vence_en', $datos) ? $datos['vence_en'] : $documento->vence_en,
            'revisado_por' => $request->user()->id,
            'revisado_en' => CarbonImmutable::now(),
        ])->save();

        activity('expedientes')->performedOn($documento)->causedBy($request->user())->event($datos['estado'])
            ->withProperties(['observaciones' => $datos['observaciones'] ?? null, 'hash' => $documento->hash])
            ->log($datos['estado'] === 'validado' ? 'Documento validado' : 'Documento rechazado');

        return response()->json([
            'message' => $datos['estado'] === 'validado' ? 'Documento validado' : 'Documento rechazado',
            'documento' => $this->resumen->documento($documento->load(['tipo', 'subidoPor'])),
        ]);
    }

    public function destroy(Request $request, int $documento): JsonResponse
    {
        $documento = $this->buscar($documento);
        Gate::authorize('delete', $documento);

        $documento->delete();

        activity('expedientes')->performedOn($documento)->causedBy($request->user())->event('eliminado')
            ->withProperties(['hash' => $documento->hash])->log('Documento eliminado del expediente');

        return response()->json(['message' => 'Documento eliminado']);
    }

    private function guardar(SubirDocumentoRequest $request, Alumno|Empleado $dueno, User $usuario): Documento
    {
        $datos = [
            'tipo_documento_id' => $request->filled('tipo_documento_id') ? (int) $request->input('tipo_documento_id') : null,
            'nombre' => $request->input('nombre'),
            'vence_en' => $request->input('vence_en'),
            'origen' => $request->input('origen', 'archivo'),
        ];

        $fotos = $request->file('fotos');

        return is_array($fotos) && $fotos !== []
            ? $this->gestor->guardarFotos($dueno, array_values($fotos), $datos, $usuario)
            : $this->gestor->guardarArchivo($dueno, $request->file('archivo'), $datos, $usuario);
    }

    private function entregar(Request $request, int $id, string $disposicion): StreamedResponse
    {
        $documento = $this->buscar($id);
        Gate::authorize('view', $documento);

        $disco = Storage::disk(GestorDocumentos::DISCO);
        abort_unless($disco->exists($documento->ruta), 404, 'El archivo ya no está disponible.');

        activity('expedientes')->performedOn($documento)->causedBy($request->user())
            ->event($disposicion === 'inline' ? 'consultado' : 'descargado')
            ->log($disposicion === 'inline' ? 'Documento consultado' : 'Documento descargado');

        return $disco->response($documento->ruta, GestorDocumentos::nombreDescarga($documento), [
            'Content-Type' => $documento->mime,
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store',
            'X-Frame-Options' => 'SAMEORIGIN',
        ], $disposicion);
    }

    /**
     * Se resuelve aquí (no con route model binding) para que la búsqueda
     * ocurra con la institución del usuario ya establecida.
     */
    private function buscar(int $id): Documento
    {
        return Documento::query()->findOrFail($id);
    }

    private function dueno(User $usuario, string $tipo, int $id, string $permiso): Alumno|Empleado
    {
        abort_unless(DocumentoPolicy::puedeEnTipo($usuario, $tipo, $permiso), 403);

        return $tipo === 'alumno'
            ? Alumno::query()->findOrFail($id)
            : Empleado::query()->findOrFail($id);
    }
}
