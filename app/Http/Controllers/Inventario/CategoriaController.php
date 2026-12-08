<?php

namespace App\Http\Controllers\Inventario;

use App\Http\Controllers\Controller;
use App\Models\CategoriaProducto;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class CategoriaController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $datos = $this->validar($request);
        $categoria = CategoriaProducto::query()->create([
            'nombre' => $datos['nombre'],
            'orden' => (int) CategoriaProducto::query()->max('orden') + 1,
        ]);

        activity('inventario')->performedOn($categoria)->causedBy($request->user())->event('categoria_creada')->log(sprintf('Creó la categoría %s', $categoria->nombre));
        Inertia::flash('toast', ['type' => 'success', 'message' => sprintf('Categoría «%s» creada', $categoria->nombre)]);

        return back();
    }

    public function update(Request $request, CategoriaProducto $categoria): RedirectResponse
    {
        $categoria->update($this->validar($request, $categoria));
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Categoría actualizada']);

        return back();
    }

    public function destroy(Request $request, CategoriaProducto $categoria): RedirectResponse
    {
        $nombre = $categoria->nombre;
        $categoria->delete(); // Los productos quedan sin categoría (nullOnDelete).

        activity('inventario')->causedBy($request->user())->event('categoria_eliminada')->log(sprintf('Eliminó la categoría %s', $nombre));
        Inertia::flash('toast', ['type' => 'success', 'message' => sprintf('Categoría «%s» eliminada', $nombre)]);

        return back();
    }

    /**
     * @return array{nombre: string}
     */
    private function validar(Request $request, ?CategoriaProducto $categoria = null): array
    {
        /** @var array{nombre: string} */
        return $request->validate([
            'nombre' => ['required', 'string', 'max:80', Rule::unique('categorias_producto', 'nombre')->where('institucion_id', app(InstitucionActual::class)->id())->ignore($categoria?->id)],
        ], ['nombre.unique' => 'Ya existe una categoría con ese nombre.']);
    }
}
