<?php

namespace App\Http\Controllers\Expedientes;

use App\Http\Controllers\Controller;
use App\Models\AvisoPrivacidad;
use App\Models\Consentimiento;
use App\Support\Tenancy\InstitucionActual;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Aviso de privacidad versionado. Una versión publicada no se edita: cada
 * consentimiento queda ligado al texto exacto que se aceptó.
 */
class AvisoPrivacidadController extends Controller
{
    public function index(): Response
    {
        $firmas = Consentimiento::query()->selectRaw('aviso_privacidad_id, COUNT(*) as total')->where('estado', 'firmado')
            ->groupBy('aviso_privacidad_id')->pluck('total', 'aviso_privacidad_id');

        $versiones = AvisoPrivacidad::query()->orderByDesc('id')->get()->map(fn (AvisoPrivacidad $a): array => [
            ...$a->only(['id', 'version', 'titulo', 'contenido', 'vigente']),
            'publicado_en' => $a->publicado_en?->toIso8601String(),
            'actualizado_en' => $a->updated_at?->toIso8601String(),
            'borrador' => $a->publicado_en === null,
            'firmas' => (int) ($firmas[$a->id] ?? 0),
        ]);

        return Inertia::render('consentimientos/aviso', ['versiones' => $versiones]);
    }

    public function store(Request $request): RedirectResponse
    {
        $datos = $this->validar($request);
        $aviso = AvisoPrivacidad::query()->create([...$datos, 'vigente' => false]);

        activity('consentimientos')->performedOn($aviso)->causedBy($request->user())->event('aviso_creado')->log("Versión {$aviso->version} del aviso creada");
        Inertia::flash('toast', ['type' => 'success', 'message' => "Versión {$aviso->version} guardada como borrador"]);

        return back();
    }

    public function update(Request $request, int $aviso): RedirectResponse
    {
        $aviso = AvisoPrivacidad::query()->findOrFail($aviso);
        abort_if($aviso->publicado_en !== null, 422, 'Una versión publicada no se puede editar: crea una nueva versión.');

        $aviso->update($this->validar($request, $aviso));
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Borrador guardado']);

        return back();
    }

    public function publicar(Request $request, int $aviso): RedirectResponse
    {
        $aviso = AvisoPrivacidad::query()->findOrFail($aviso);
        DB::transaction(function () use ($aviso): void {
            AvisoPrivacidad::query()->where('vigente', true)->update(['vigente' => false]);
            $aviso->forceFill(['vigente' => true, 'publicado_en' => $aviso->publicado_en ?? CarbonImmutable::now()])->save();
        });

        activity('consentimientos')->performedOn($aviso)->causedBy($request->user())->event('aviso_publicado')->log("Versión {$aviso->version} del aviso publicada");
        Inertia::flash('toast', ['type' => 'success', 'message' => "Versión {$aviso->version} publicada"]);

        return back();
    }

    /**
     * @return array{version: string, titulo: string, contenido: string}
     */
    private function validar(Request $request, ?AvisoPrivacidad $aviso = null): array
    {
        /** @var array{version: string, titulo: string, contenido: string} */
        return $request->validate([
            'version' => [
                'required', 'string', 'max:20', 'regex:/^[0-9A-Za-z.\-]+$/',
                Rule::unique('avisos_privacidad', 'version')->where('institucion_id', app(InstitucionActual::class)->id())->ignore($aviso?->id),
            ],
            'titulo' => ['required', 'string', 'max:160'],
            'contenido' => ['required', 'string', 'min:200', 'max:60000'],
        ], [
            'version.unique' => 'Esa versión ya existe. Usa un número nuevo, por ejemplo 1.1.',
            'version.regex' => 'Usa solo números, letras, puntos o guiones (ej. 1.1).',
            'contenido.min' => 'El aviso es demasiado corto para cumplir con la ley.',
        ]);
    }
}
