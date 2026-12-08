<?php

namespace App\Http\Requests\Studio;

use App\Models\PaginaSitio;
use App\Services\Studio\ValidadorBloques;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Crear una página o cambiar su configuración (título, dirección, SEO, menú).
 */
class GuardarPaginaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $slug = $this->input('slug');

        $this->merge([
            'slug' => Str::slug(is_string($slug) && trim($slug) !== '' ? $slug : (string) $this->input('titulo')),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var PaginaSitio|null $pagina */
        $pagina = $this->route('pagina');

        return [
            'titulo' => ['required', 'string', 'max:120'],
            'slug' => ['required', 'string', 'max:80', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', Rule::unique('paginas_sitio', 'slug')->ignore($pagina?->id)],
            'descripcion_seo' => ['nullable', 'string', 'max:300'],
            'imagen_social' => ['nullable', 'string', 'max:500', function (string $atributo, mixed $valor, Closure $fallar): void {
                if (is_string($valor) && ! ValidadorBloques::imagenPropia($valor)) {
                    $fallar('Elige la imagen social desde la biblioteca de medios.');
                }
            }],
            'en_menu' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'titulo.required' => 'Escribe el título de la página.',
            'slug.required' => 'Escribe la dirección de la página.',
            'slug.regex' => 'La dirección solo puede tener minúsculas, números y guiones.',
            'slug.unique' => 'Ya hay una página con esa dirección.',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function datos(): array
    {
        $datos = $this->safe()->only(['titulo', 'slug', 'descripcion_seo', 'imagen_social', 'en_menu']);

        foreach (['titulo', 'descripcion_seo'] as $campo) {
            if (isset($datos[$campo])) {
                $datos[$campo] = ValidadorBloques::texto((string) $datos[$campo]);
            }
        }

        return $datos;
    }
}
