<?php

namespace App\Http\Controllers\Expedientes;

use App\Http\Controllers\Controller;
use App\Models\Documento;
use App\Models\TipoDocumento;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Catálogo de documentos que la institución pide a alumnos y a personal.
 */
class TiposDocumentoController extends Controller
{
    public function index(Request $request): Response
    {
        $usos = Documento::query()->selectRaw('tipo_documento_id, COUNT(*) as total')->whereNotNull('tipo_documento_id')
            ->groupBy('tipo_documento_id')->pluck('total', 'tipo_documento_id');

        $tipos = TipoDocumento::query()->orderBy('aplica_a')->orderBy('orden')->orderBy('nombre')->get()
            ->map(fn (TipoDocumento $t): array => [
                ...$t->only(['id', 'aplica_a', 'nombre', 'descripcion', 'obligatorio', 'requiere_vigencia', 'activo', 'orden']),
                'documentos' => (int) ($usos[$t->id] ?? 0),
            ]);

        return Inertia::render('expedientes/tipos', [
            'tipos' => $tipos,
            'puedeEditar' => $request->user()->can('expedientes.validar'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $datos = $this->validar($request);
        $datos['orden'] ??= (int) TipoDocumento::query()->where('aplica_a', $datos['aplica_a'])->max('orden') + 1;

        $tipo = TipoDocumento::query()->create($datos);
        activity('expedientes')->performedOn($tipo)->causedBy($request->user())->event('tipo_creado')->log('Tipo de documento agregado');

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Documento agregado al catálogo']);

        return back();
    }

    public function update(Request $request, int $tipoDocumento): RedirectResponse
    {
        $tipoDocumento = TipoDocumento::query()->findOrFail($tipoDocumento);
        $tipoDocumento->update($this->validar($request, $tipoDocumento));
        activity('expedientes')->performedOn($tipoDocumento)->causedBy($request->user())->event('tipo_editado')
            ->withProperties($tipoDocumento->getChanges())->log('Tipo de documento editado');

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Catálogo actualizado']);

        return back();
    }

    /**
     * @return array<string, mixed>
     */
    private function validar(Request $request, ?TipoDocumento $tipo = null): array
    {
        $aplica = $tipo->aplica_a ?? $request->input('aplica_a');

        $datos = $request->validate([
            'aplica_a' => [$tipo ? 'prohibited' : 'required', 'in:alumno,empleado'],
            'nombre' => [
                'required', 'string', 'max:120',
                Rule::unique('tipos_documento', 'nombre')
                    ->where('institucion_id', app(InstitucionActual::class)->id())
                    ->where('aplica_a', $aplica)
                    ->ignore($tipo?->id),
            ],
            'descripcion' => ['nullable', 'string', 'max:300'],
            'obligatorio' => ['boolean'],
            'requiere_vigencia' => ['boolean'],
            'activo' => ['boolean'],
            'orden' => ['nullable', 'integer', 'min:0', 'max:999'],
        ], ['nombre.unique' => 'Ya existe un documento con ese nombre en el catálogo.']);

        if (($datos['orden'] ?? null) === null) {
            unset($datos['orden']);
        }

        return $datos;
    }
}
