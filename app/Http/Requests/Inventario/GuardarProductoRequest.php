<?php

namespace App\Http\Requests\Inventario;

use App\Models\Producto;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class GuardarProductoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('inventario.gestionar');
    }

    protected function prepareForValidation(): void
    {
        $codigo = trim((string) $this->input('codigo', ''));

        if (str_starts_with(strtoupper($codigo), Producto::PREFIJO_QR)) {
            $codigo = substr($codigo, strlen(Producto::PREFIJO_QR));
        }

        $this->merge([
            'codigo' => $codigo === '' ? null : $codigo,
            'sku' => trim((string) $this->input('sku', '')) ?: null,
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $institucion = app(InstitucionActual::class)->id();
        /** @var Producto|null $producto */
        $producto = $this->route('producto');
        $nuevo = $producto === null;

        return [
            'nombre' => ['required', 'string', 'max:140'],
            'categoria_producto_id' => ['nullable', 'integer', Rule::exists('categorias_producto', 'id')->where('institucion_id', $institucion)],
            'sku' => ['nullable', 'string', 'max:40', Rule::unique('productos', 'sku')->where('institucion_id', $institucion)->ignore($producto?->id)],
            'codigo' => ['nullable', 'string', 'max:64', 'regex:/^[A-Za-z0-9._\-]+$/', Rule::unique('productos', 'codigo')->where('institucion_id', $institucion)->ignore($producto?->id)],
            'descripcion' => ['nullable', 'string', 'max:500'],
            'precio' => ['required', 'numeric', 'min:0', 'max:9999999', 'decimal:0,2'],
            'costo' => ['nullable', 'numeric', 'min:0', 'max:9999999', 'decimal:0,2'],
            'existencia_inicial' => [$nuevo ? 'nullable' : 'prohibited', 'integer', 'min:0', 'max:1000000'],
            'existencia_minima' => ['required', 'integer', 'min:0', 'max:1000000'],
            'controla_inventario' => ['required', 'boolean'],
            'activo' => ['required', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'categoria_producto_id' => 'categoría',
            'codigo' => 'código',
            'existencia_minima' => 'existencia mínima',
            'existencia_inicial' => 'existencia inicial',
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'codigo.unique' => 'Ya hay un producto con ese código.',
            'sku.unique' => 'Ya hay un producto con ese SKU.',
            'codigo.regex' => 'El código solo admite letras, números, punto, guion y guion bajo.',
            'existencia_inicial.prohibited' => 'La existencia se cambia con entradas o ajustes.',
        ];
    }
}
