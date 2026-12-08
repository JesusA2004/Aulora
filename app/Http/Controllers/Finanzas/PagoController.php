<?php

namespace App\Http\Controllers\Finanzas;

use App\Enums\MetodoPago;
use App\Http\Controllers\Controller;
use App\Http\Requests\Finanzas\CancelarConMotivoRequest;
use App\Http\Requests\Finanzas\RegistrarPagoRequest;
use App\Models\Alumno;
use App\Models\Pago;
use App\Models\User;
use App\Services\Finanzas\CancelarPago;
use App\Services\Finanzas\EstadoCuenta;
use App\Services\Finanzas\FiltroAlumno;
use App\Services\Finanzas\RegistrarPago;
use App\Services\Pdf\DatosMembrete;
use App\Services\Pdf\GeneradorPdf;
use App\Services\Pdf\PdfNoDisponibleException;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class PagoController extends Controller
{
    public function index(Request $request): Response
    {
        $filtros = [
            'buscar' => trim((string) $request->query('buscar', '')),
            'metodo' => (string) $request->query('metodo', ''),
            'estado' => (string) $request->query('estado', ''),
            'desde' => $this->fecha($request->query('desde')),
            'hasta' => $this->fecha($request->query('hasta')),
        ];

        $consulta = Pago::query()
            ->with(['alumno:id,nombre,apellido_paterno,apellido_materno,matricula', 'registrador:id,name,apellidos'])
            ->when($filtros['buscar'] !== '', function (Builder $q) use ($filtros): void {
                $texto = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\%', '\_'], $filtros['buscar']).'%';
                $q->where(function (Builder $q) use ($texto, $filtros): void {
                    $q->where('folio', 'like', $texto)
                        ->orWhere('referencia', 'like', $texto)
                        ->orWhereHas('alumno', fn (Builder $a) => FiltroAlumno::aplicar($a, $filtros['buscar']));
                });
            })
            ->when(MetodoPago::tryFrom($filtros['metodo']), fn (Builder $q, MetodoPago $m) => $q->where('metodo', $m->value))
            ->when($filtros['estado'] === 'vigentes', fn (Builder $q) => $q->whereNull('cancelado_en'))
            ->when($filtros['estado'] === 'cancelados', fn (Builder $q) => $q->whereNotNull('cancelado_en'))
            ->when($filtros['desde'], fn (Builder $q, string $d) => $q->where('pagado_en', '>=', CarbonImmutable::parse($d)->startOfDay()))
            ->when($filtros['hasta'], fn (Builder $q, string $h) => $q->where('pagado_en', '<=', CarbonImmutable::parse($h)->endOfDay()));

        $totales = (clone $consulta)->whereNull('cancelado_en')->selectRaw('COALESCE(SUM(monto), 0) as total, COUNT(*) as pagos')->toBase()->first();

        $pagos = $consulta->orderByDesc('pagado_en')->orderByDesc('id')->paginate(25)->withQueryString()
            ->through(fn (Pago $p): array => $this->fila($p));

        return Inertia::render('finanzas/pagos', [
            'pagos' => $pagos,
            'filtros' => $filtros,
            'totales' => ['total' => round((float) ($totales->total ?? 0), 2), 'pagos' => (int) ($totales->pagos ?? 0)],
            'metodos' => MetodoPago::opciones(),
            'alumnoInicial' => $request->integer('alumno') ?: null,
        ]);
    }

    public function show(int $pago, EstadoCuenta $estadoCuenta): JsonResponse
    {
        $pago = Pago::query()->findOrFail($pago);
        $pago->load(['alumno', 'aplicaciones.cargo:id,descripcion', 'registrador:id,name,apellidos']);
        $cancelador = $pago->cancelado_por ? User::query()->find($pago->cancelado_por) : null;

        return response()->json([
            ...$estadoCuenta->pago($pago),
            'alumno' => ['id' => $pago->alumno->id, 'nombre' => $pago->alumno->nombreCompleto(), 'matricula' => $pago->alumno->matricula],
            'cancelado_en' => $pago->cancelado_en?->toIso8601String(),
            'cancelado_por' => $cancelador?->nombreCompleto(),
        ]);
    }

    public function store(RegistrarPagoRequest $request, RegistrarPago $registrar): RedirectResponse
    {
        /** @var User $usuario */
        $usuario = $request->user();
        $datos = $request->validated();
        $dia = CarbonImmutable::parse($datos['pagado_en'])->startOfDay();

        $pago = $registrar->ejecutar(
            alumno: Alumno::query()->findOrFail($datos['alumno_id']),
            monto: (string) $datos['monto'],
            metodo: MetodoPago::from($datos['metodo']),
            claveIdempotencia: $datos['clave_idempotencia'],
            pagadoEn: $dia->isToday() ? CarbonImmutable::now() : $dia->setTime(12, 0),
            referencia: $datos['referencia'] ?? null,
            aplicaciones: $datos['modo'] === 'manual' ? $datos['aplicaciones'] : null,
            registradoPor: $usuario,
        );
        $nuevo = $pago->wasRecentlyCreated;

        Inertia::flash('toast', $nuevo
            ? ['type' => 'success', 'message' => sprintf('Pago %s registrado', $pago->folio)]
            : ['type' => 'info', 'message' => sprintf('El pago %s ya estaba registrado', $pago->folio)]);
        Inertia::flash('pago', $this->fila($pago->load(['alumno', 'registrador'])));

        return back();
    }

    public function cancelar(CancelarConMotivoRequest $request, int $pago, CancelarPago $cancelar): RedirectResponse
    {
        $pago = Pago::query()->findOrFail($pago);
        /** @var User $usuario */
        $usuario = $request->user();
        $cancelar->ejecutar($pago, (string) $request->validated('motivo'), $usuario);

        Inertia::flash('toast', ['type' => 'success', 'message' => sprintf('Pago %s cancelado', $pago->folio)]);

        return back();
    }

    public function recibo(int $pago, GeneradorPdf $pdf, DatosMembrete $membrete, EstadoCuenta $estadoCuenta): HttpResponse|RedirectResponse
    {
        $pago = Pago::query()->findOrFail($pago);
        $pago->load(['alumno.inscripcionActual.grupo.grado', 'aplicaciones.cargo', 'registrador']);

        try {
            $contenido = $pdf->desdeVista('pdf.recibo', [
                ...$membrete->obtener(),
                'titulo' => 'Recibo de pago',
                'subtitulo' => sprintf('Folio %s', $pago->folio),
                'pago' => $pago,
                'datos' => $estadoCuenta->pago($pago),
                'saldo' => $estadoCuenta->de($pago->alumno)['resumen']['saldo'],
            ], ['numerar' => false, 'pie' => sprintf('Recibo %s · generado %s', $pago->folio, now()->format('d/m/Y H:i'))]);
        } catch (PdfNoDisponibleException $e) {
            Inertia::flash('toast', ['type' => 'error', 'message' => $e->getMessage()]);

            return back();
        }

        $nombre = sprintf('recibo-%s-%s.pdf', $pago->folio, Str::slug($pago->alumno->apellido_paterno));

        return response($contenido, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => sprintf('inline; filename="%s"', $nombre),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function fila(Pago $pago): array
    {
        return [
            'id' => $pago->id,
            'folio' => $pago->folio,
            'monto' => (string) $pago->monto,
            'metodo' => $pago->metodo->value,
            'metodo_etiqueta' => $pago->metodo->etiqueta(),
            'referencia' => $pago->referencia,
            'pagado_en' => $pago->pagado_en->toIso8601String(),
            'cancelado' => $pago->cancelado(),
            'alumno' => [
                'id' => $pago->alumno->id,
                'nombre' => $pago->alumno->nombreCompleto(),
                'matricula' => $pago->alumno->matricula,
            ],
            'registrado_por' => $pago->registrador?->nombreCompleto(),
        ];
    }

    private function fecha(mixed $valor): ?string
    {
        return is_string($valor) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $valor) ? $valor : null;
    }
}
