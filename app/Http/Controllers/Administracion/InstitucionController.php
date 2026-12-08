<?php

namespace App\Http\Controllers\Administracion;

use App\Enums\Modulo;
use App\Http\Controllers\Controller;
use App\Http\Requests\Administracion\ActualizarInstitucionRequest;
use App\Services\Administracion\Bitacora;
use App\Services\Plataforma\UsoInstituciones;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Identidad de la institución (datos fiscales, contacto, logotipo y
 * colores) y consulta de su plan, módulos y uso de límites.
 */
class InstitucionController extends Controller
{
    public function __construct(private readonly InstitucionActual $contexto) {}

    public function edit(UsoInstituciones $uso): Response
    {
        $institucion = $this->contexto->obtenerOFallar()->loadMissing('plan');
        $activos = $institucion->modulosActivos();

        return Inertia::render('administracion/institucion', [
            'datos' => [
                'nombre' => $institucion->nombre,
                'nombre_corto' => $institucion->nombre_corto,
                'razon_social' => $institucion->razon_social,
                'rfc' => $institucion->rfc,
                'correo_contacto' => $institucion->correo_contacto,
                'telefono' => $institucion->telefono,
                'color_primario' => $institucion->color_primario,
                'color_acento' => $institucion->color_acento,
                'logo_url' => $institucion->logoUrl(),
            ],
            'suscripcion' => [
                'estado' => $institucion->estado->value,
                'estado_etiqueta' => $institucion->estado->etiqueta(),
                'prueba_hasta' => $institucion->prueba_hasta?->toDateString(),
                'plan' => $institucion->plan?->only(['nombre', 'descripcion']),
            ],
            'modulos' => array_map(fn (array $m): array => [...$m, 'activo' => in_array($m['clave'], $activos, true)], Modulo::catalogo()),
            'uso' => $uso->de($institucion),
        ]);
    }

    public function update(ActualizarInstitucionRequest $request): RedirectResponse
    {
        $institucion = $this->contexto->obtenerOFallar();
        $institucion->fill($request->validated());
        $cambios = Bitacora::cambios($institucion);
        $institucion->save();

        if ($cambios !== []) {
            Bitacora::registrar('institucion', 'Actualizó los datos de la institución', $institucion, 'updated', $cambios);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Datos de la institución guardados.']);

        return back();
    }

    public function subirLogo(Request $request): RedirectResponse
    {
        $request->validate([
            'logo' => ['required', 'file', 'mimes:png,jpg,jpeg,webp', 'max:2048', 'dimensions:min_width=64,min_height=64'],
        ], [
            'logo.mimes' => 'El logotipo debe ser PNG, JPG o WEBP.',
            'logo.max' => 'El logotipo debe pesar menos de 2 MB.',
            'logo.dimensions' => 'El logotipo debe medir al menos 64 × 64 píxeles.',
        ]);

        $institucion = $this->contexto->obtenerOFallar();
        $anterior = $institucion->logo_path;
        $ruta = $request->file('logo')->store($this->contexto->rutaArchivos('marca'), 'local');

        $institucion->forceFill(['logo_path' => $ruta])->save();

        if ($anterior !== null && $anterior !== $ruta) {
            Storage::disk('local')->delete($anterior);
        }

        Bitacora::registrar('institucion', $anterior ? 'Cambió el logotipo' : 'Subió el logotipo', $institucion, 'updated');
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Logotipo actualizado.']);

        return back();
    }

    public function eliminarLogo(): RedirectResponse
    {
        $institucion = $this->contexto->obtenerOFallar();

        if ($institucion->logo_path !== null) {
            Storage::disk('local')->delete($institucion->logo_path);
            $institucion->forceFill(['logo_path' => null])->save();
            Bitacora::registrar('institucion', 'Quitó el logotipo', $institucion, 'updated');
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Logotipo quitado.']);

        return back();
    }
}
