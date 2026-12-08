<?php

namespace App\Http\Controllers\Caja;

use App\Enums\MetodoPago;
use App\Http\Controllers\Controller;
use App\Models\CobroCaja;
use App\Models\TurnoCaja;
use App\Models\User;
use App\Models\Venta;
use App\Services\Caja\GestionTurnos;
use App\Services\Pdf\DatosMembrete;
use App\Services\Pdf\GeneradorPdf;
use App\Services\Pdf\PdfNoDisponibleException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class TurnoController extends Controller
{
    public function index(Request $request): Response
    {
        /** @var User $usuario */
        $usuario = $request->user();
        $todos = $usuario->can('caja.supervisar');
        $estado = in_array($request->query('estado'), ['abierto', 'cerrado'], true) ? (string) $request->query('estado') : '';

        $turnos = TurnoCaja::query()
            ->with('usuario:id,name,apellidos')
            ->when(! $todos, fn ($q) => $q->where('user_id', $usuario->id))
            ->when($estado !== '', fn ($q) => $q->where('estado', $estado))
            ->withSum(['ventas as total_ventas' => fn ($q) => $q->where('estado', 'completada')], 'total')
            ->withCount(['ventas as num_ventas' => fn ($q) => $q->where('estado', 'completada')])
            ->orderByDesc('abierto_en')
            ->paginate(25)
            ->withQueryString()
            ->through(fn (TurnoCaja $t): array => [
                'id' => $t->id,
                'cajero' => $t->usuario->nombreCompleto(),
                'abierto_en' => $t->abierto_en->toIso8601String(),
                'cerrado_en' => $t->cerrado_en?->toIso8601String(),
                'estado' => $t->estado->value,
                'fondo_inicial' => (string) $t->fondo_inicial,
                'efectivo_contado' => $t->efectivo_contado !== null ? (string) $t->efectivo_contado : null,
                'diferencia' => $t->diferencia !== null ? (string) $t->diferencia : null,
                'total_ventas' => bcadd((string) ($t->getAttribute('total_ventas') ?? '0'), '0', 2),
                'num_ventas' => (int) $t->getAttribute('num_ventas'),
                'propio' => $t->user_id === $usuario->id,
            ]);

        return Inertia::render('caja/turnos', [
            'turnos' => $turnos,
            'filtros' => ['estado' => $estado],
            'todos' => $todos,
        ]);
    }

    public function abrir(Request $request, GestionTurnos $gestion): RedirectResponse
    {
        $datos = $request->validate([
            'fondo_inicial' => ['required', 'numeric', 'min:0', 'max:999999', 'decimal:0,2'],
            'notas' => ['nullable', 'string', 'max:300'],
        ], [], ['fondo_inicial' => 'fondo inicial']);

        /** @var User $usuario */
        $usuario = $request->user();
        $gestion->abrir($usuario, bcadd((string) $datos['fondo_inicial'], '0', 2), $datos['notas'] ?? null);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Turno abierto. Ya puedes cobrar.']);

        return back();
    }

    public function show(TurnoCaja $turno, GestionTurnos $gestion): JsonResponse
    {
        Gate::authorize('ver', $turno);

        return response()->json($this->detalle($turno, $gestion));
    }

    public function cerrar(Request $request, TurnoCaja $turno, GestionTurnos $gestion): RedirectResponse
    {
        Gate::authorize('cerrar', $turno);

        $datos = $request->validate([
            'efectivo_contado' => ['required', 'numeric', 'min:0', 'max:9999999', 'decimal:0,2'],
            'notas' => ['nullable', 'string', 'max:300'],
        ], [], ['efectivo_contado' => 'efectivo contado']);

        /** @var User $usuario */
        $usuario = $request->user();
        $cerrado = $gestion->cerrar($turno, bcadd((string) $datos['efectivo_contado'], '0', 2), $datos['notas'] ?? null, $usuario);
        $diferencia = (string) $cerrado->diferencia;

        Inertia::flash('toast', [
            'type' => bccomp($diferencia, '0', 2) === 0 ? 'success' : 'warning',
            'message' => bccomp($diferencia, '0', 2) === 0
                ? 'Turno cerrado. La caja cuadra.'
                : sprintf('Turno cerrado con %s de $%s.', bccomp($diferencia, '0', 2) > 0 ? 'sobrante' : 'faltante', number_format(abs((float) $diferencia), 2)),
        ]);
        Inertia::flash('turnoCerrado', $cerrado->id);

        return back();
    }

    public function corte(TurnoCaja $turno, GestionTurnos $gestion, GeneradorPdf $pdf, DatosMembrete $membrete): HttpResponse|RedirectResponse
    {
        Gate::authorize('ver', $turno);

        try {
            $contenido = $pdf->desdeVista('pdf.corte-caja', [
                ...$membrete->obtener(),
                'titulo' => 'Corte de caja',
                'subtitulo' => sprintf('Turno #%d · %s', $turno->id, $turno->usuario->nombreCompleto()),
                'd' => $this->detalle($turno, $gestion),
            ], ['pie' => sprintf('Corte del turno #%d · generado %s', $turno->id, now()->format('d/m/Y H:i'))]);
        } catch (PdfNoDisponibleException $e) {
            Inertia::flash('toast', ['type' => 'error', 'message' => $e->getMessage()]);

            return back();
        }

        return response($contenido, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => sprintf('inline; filename="corte-caja-%d.pdf"', $turno->id),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function detalle(TurnoCaja $turno, GestionTurnos $gestion): array
    {
        $turno->loadMissing('usuario');
        $cerradoPor = $turno->cerrado_por ? User::query()->find($turno->cerrado_por) : null;

        $ventas = Venta::query()->with('pagos')->where('turno_caja_id', $turno->id)->orderBy('id')->get()
            ->map(fn (Venta $v): array => [
                'id' => $v->id,
                'folio' => $v->folio,
                'clave' => $v->clave_idempotencia,
                'hora' => $v->vendida_en->toIso8601String(),
                'total' => (string) $v->total,
                'estado' => $v->estado->value,
                'metodos' => $v->pagos->map(fn ($p): string => $p->metodo->etiqueta())->unique()->values()->implode(', '),
            ]);

        $cobros = CobroCaja::query()->with(['pago', 'cargo.alumno'])->where('turno_caja_id', $turno->id)->orderBy('id')->get()
            ->map(fn (CobroCaja $c): array => [
                'folio' => $c->pago->folio,
                'clave' => $c->clave_operacion,
                'hora' => $c->pago->pagado_en->toIso8601String(),
                'alumno' => $c->cargo?->alumno->nombreCompleto(),
                'descripcion' => $c->cargo?->descripcion,
                'monto' => (string) $c->pago->monto,
                'metodo' => $c->pago->metodo->etiqueta(),
                'cancelado' => $c->pago->cancelado(),
            ]);

        $resumen = $gestion->resumen($turno);

        // Un turno cerrado conserva lo esperado al momento del corte.
        if (! $turno->abierto() && is_array($turno->esperado_por_metodo)) {
            $resumen['esperado_al_cierre'] = collect($turno->esperado_por_metodo)
                ->except('efectivo_en_caja')
                ->map(fn ($monto, $metodo): array => ['metodo' => $metodo, 'etiqueta' => MetodoPago::tryFrom((string) $metodo)?->etiqueta() ?? (string) $metodo, 'total' => (string) $monto])
                ->values()->all();
            $resumen['efectivo_esperado'] = (string) ($turno->esperado_por_metodo['efectivo_en_caja'] ?? $resumen['efectivo_esperado']);
        }

        return [
            'id' => $turno->id,
            'cajero' => $turno->usuario->nombreCompleto(),
            'estado' => $turno->estado->value,
            'abierto_en' => $turno->abierto_en->toIso8601String(),
            'cerrado_en' => $turno->cerrado_en?->toIso8601String(),
            'cerrado_por' => $cerradoPor?->nombreCompleto(),
            'efectivo_contado' => $turno->efectivo_contado !== null ? (string) $turno->efectivo_contado : null,
            'diferencia' => $turno->diferencia !== null ? (string) $turno->diferencia : null,
            'notas' => $turno->notas,
            'resumen' => $resumen,
            'ventas' => $ventas,
            'cobros' => $cobros,
        ];
    }
}
