<?php

namespace App\Http\Requests\Caja;

use App\Enums\MetodoPago;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class CobrarRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('caja.operar');
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $institucion = app(InstitucionActual::class)->id();
        $dinero = ['numeric', 'min:0', 'max:9999999', 'decimal:0,2'];

        return [
            'clave' => ['required', 'uuid'],
            'productos' => ['present', 'array', 'max:200'],
            'productos.*.producto_id' => ['required', 'integer', Rule::exists('productos', 'id')->where('institucion_id', $institucion)],
            'productos.*.cantidad' => ['required', 'integer', 'min:1', 'max:10000'],
            'productos.*.descuento' => ['nullable', ...$dinero],
            'descuento' => ['nullable', ...$dinero],
            'cargos' => ['present', 'array', 'max:50'],
            'cargos.*' => ['integer', 'distinct', Rule::exists('cargos', 'id')->where('institucion_id', $institucion)],
            'alumno_id' => ['nullable', 'integer', Rule::exists('alumnos', 'id')->where('institucion_id', $institucion)],
            'cliente_nombre' => ['nullable', 'string', 'max:120'],
            'pagos' => ['present', 'array', 'max:6'],
            'pagos.*.metodo' => ['required', Rule::enum(MetodoPago::class)->only([MetodoPago::Efectivo, MetodoPago::TarjetaCredito, MetodoPago::TarjetaDebito, MetodoPago::Transferencia, MetodoPago::Deposito, MetodoPago::Cheque])],
            'pagos.*.monto' => ['required', ...$dinero],
            'pagos.*.referencia' => ['nullable', 'string', 'max:100'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $v): void {
            foreach ((array) $this->input('pagos', []) as $i => $pago) {
                if (in_array($pago['metodo'] ?? null, ['transferencia', 'deposito', 'cheque'], true) && trim((string) ($pago['referencia'] ?? '')) === '') {
                    $v->errors()->add("pagos.{$i}.referencia", 'Captura la referencia o número de operación de la transferencia.');
                }
            }
        });
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'productos.*.producto_id.exists' => 'Uno de los productos no pertenece a tu institución.',
            'cargos.*.exists' => 'Una de las colegiaturas no pertenece a tu institución.',
            'productos.*.cantidad.min' => 'La cantidad mínima es 1.',
        ];
    }
}
