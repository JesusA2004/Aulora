<?php

namespace App\Http\Requests\Finanzas;

use App\Enums\MetodoPago;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RegistrarPagoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('finanzas.cobrar');
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $institucion = app(InstitucionActual::class)->id();

        return [
            'alumno_id' => ['required', 'integer', Rule::exists('alumnos', 'id')->where('institucion_id', $institucion)->whereNull('deleted_at')],
            'monto' => ['required', 'numeric', 'gt:0', 'max:9999999999', 'decimal:0,2'],
            'metodo' => ['required', Rule::enum(MetodoPago::class)],
            'referencia' => [Rule::requiredIf(fn (): bool => in_array($this->input('metodo'), ['transferencia', 'deposito', 'cheque'], true)), 'nullable', 'string', 'max:100'],
            'pagado_en' => ['required', 'date_format:Y-m-d', 'before_or_equal:today', 'after:2000-01-01'],
            'clave_idempotencia' => ['required', 'uuid'],
            'modo' => ['required', Rule::in(['automatico', 'manual'])],
            // Modo manual: {cargo_id: monto}. Que cada cargo sea del alumno lo verifica RegistrarPago.
            'aplicaciones' => ['exclude_unless:modo,manual', 'required', 'array', 'min:1', 'max:100'],
            'aplicaciones.*' => ['numeric', 'min:0', 'decimal:0,2'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'alumno_id' => 'alumno',
            'pagado_en' => 'fecha de pago',
            'metodo' => 'método de pago',
            'aplicaciones.*' => 'importe aplicado',
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'aplicaciones.required' => 'Indica a qué cargos se aplica el pago.',
            'referencia.required' => 'Captura la referencia o número de operación.',
            'pagado_en.before_or_equal' => 'La fecha de pago no puede ser futura.',
            'alumno_id.exists' => 'Selecciona un alumno de tu institución.',
        ];
    }
}
