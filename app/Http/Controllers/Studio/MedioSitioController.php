<?php

namespace App\Http\Controllers\Studio;

use App\Http\Controllers\Controller;
use App\Http\Requests\Studio\SubirMedioRequest;
use App\Models\MedioSitio;
use App\Services\Studio\ProcesadorMedios;
use App\Services\Studio\ValidadorBloques;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as RespuestaHttp;

/**
 * Biblioteca de imágenes del sitio comercial.
 * Responde JSON al selector del editor y una página Inertia a la biblioteca.
 */
class MedioSitioController extends Controller
{
    public function index(Request $request): Response|JsonResponse
    {
        $medios = MedioSitio::query()->latest('id')->get()->map(fn (MedioSitio $medio): array => $medio->paraEditor());

        if ($this->quiereJson($request)) {
            return response()->json(['medios' => $medios]);
        }

        return Inertia::render('studio/medios', ['medios' => $medios]);
    }

    public function store(SubirMedioRequest $request, ProcesadorMedios $procesador): JsonResponse|RedirectResponse
    {
        $medio = $procesador->guardar($request->file('archivo'), $request->user(), $request->input('alt'));

        if ($this->quiereJson($request)) {
            return response()->json(['medio' => $medio->paraEditor()], RespuestaHttp::HTTP_CREATED);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Imagen subida.']);

        return back();
    }

    public function update(Request $request, MedioSitio $medio): JsonResponse|RedirectResponse
    {
        $datos = $request->validate(['alt' => ['nullable', 'string', 'max:200']]);

        $medio->update(['alt' => isset($datos['alt']) ? ValidadorBloques::texto($datos['alt']) : null]);

        if ($this->quiereJson($request)) {
            return response()->json(['medio' => $medio->paraEditor()]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Texto alternativo guardado.']);

        return back();
    }

    public function destroy(Request $request, MedioSitio $medio): JsonResponse|RedirectResponse
    {
        if ($medio->enUso()) {
            $mensaje = 'La imagen se usa en una página. Quítala de la página antes de eliminarla.';

            if ($this->quiereJson($request)) {
                return response()->json(['message' => $mensaje], RespuestaHttp::HTTP_CONFLICT);
            }

            Inertia::flash('toast', ['type' => 'error', 'message' => $mensaje]);

            return back();
        }

        Storage::disk(config('studio.medios.disco', 'public'))->delete($medio->ruta);
        $medio->delete();

        if ($this->quiereJson($request)) {
            return response()->json(['eliminado' => true]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Imagen eliminada.']);

        return back();
    }

    private function quiereJson(Request $request): bool
    {
        return $request->expectsJson() && ! $request->header('X-Inertia');
    }
}
