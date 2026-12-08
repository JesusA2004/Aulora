<?php

namespace App\Http\Controllers\Plataforma;

use App\Enums\MetodoPago;
use App\Http\Controllers\Controller;
use App\Models\Institucion;
use App\Models\PagoSuscripcion;
use App\Services\Plataforma\Suscripciones;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

/**
 * Pagos manuales de la suscripción (efectivo, transferencia, tarjeta…)
 * registrados por el personal de la plataforma.
 */
class SuscripcionController extends Controller
{
    public const MESES = [1, 3, 6, 12];

    public function __construct(private readonly Suscripciones $suscripciones) {}

    public function store(Request $request, Institucion $institucion): RedirectResponse
    {
        $datos = $request->validate([
            'monto' => ['required', 'numeric', 'min:0', 'max:9999999'],
            'metodo' => ['required', Rule::enum(MetodoPago::class)],
            'meses' => ['required', 'integer', Rule::in(self::MESES)],
            'fecha_pago' => ['nullable', 'date_format:Y-m-d', 'before_or_equal:today'],
            'referencia' => ['nullable', 'string', 'max:120'],
            'notas' => ['nullable', 'string', 'max:500'],
        ], [
            'meses.in' => 'Elige 1, 3, 6 o 12 meses.',
            'fecha_pago.before_or_equal' => 'La fecha de pago no puede ser futura.',
        ], ['fecha_pago' => 'fecha de pago', 'metodo' => 'método']);

        $pago = $this->suscripciones->registrarPago($institucion, $datos, $request->user()?->id);

        Inertia::flash('toast', ['type' => 'success', 'message' => sprintf('Pago registrado. Vigente hasta el %s.', $pago->periodo_fin->translatedFormat('j \d\e F \d\e Y'))]);

        return back();
    }

    public function cancelar(Request $request, Institucion $institucion, PagoSuscripcion $pago): RedirectResponse
    {
        abort_unless($pago->institucion_id === $institucion->id, 404);

        $datos = $request->validate([
            'motivo' => ['required', 'string', 'max:300'],
        ], ['motivo.required' => 'Escribe el motivo: queda en el historial.']);

        $this->suscripciones->cancelarPago($pago, $datos['motivo'], $request->user()?->id);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Pago cancelado. La vigencia se recalculó.']);

        return back();
    }
}
