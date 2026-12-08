<?php

namespace App\Http\Controllers\Caja;

use App\Http\Controllers\Controller;
use App\Services\Caja\IngresosCaja;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Ingresos separados: colegiaturas y cuotas contra ventas de inventario.
 */
class IngresosController extends Controller
{
    public function __invoke(Request $request, IngresosCaja $ingresos): Response
    {
        $desde = $this->fecha($request->query('desde')) ?? now()->startOfMonth()->toImmutable();
        $hasta = $this->fecha($request->query('hasta')) ?? now()->toImmutable();

        if ($hasta->lt($desde)) {
            [$desde, $hasta] = [$hasta, $desde];
        }

        if ($desde->diffInDays($hasta) > 366) {
            $desde = $hasta->subDays(366);
        }

        return Inertia::render('caja/ingresos', [
            'rango' => ['desde' => $desde->toDateString(), 'hasta' => $hasta->toDateString()],
            'datos' => $ingresos->rango($desde, $hasta),
        ]);
    }

    private function fecha(mixed $valor): ?CarbonImmutable
    {
        return is_string($valor) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $valor) ? CarbonImmutable::parse($valor) : null;
    }
}
