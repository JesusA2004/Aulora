<?php

namespace App\Http\Controllers\Caja;

use App\Enums\EstadoCargo;
use App\Enums\EstatusAlumno;
use App\Enums\MetodoPago;
use App\Http\Controllers\Controller;
use App\Http\Requests\Caja\CobrarRequest;
use App\Models\Alumno;
use App\Models\Cargo;
use App\Models\CicloEscolar;
use App\Models\Grupo;
use App\Models\Producto;
use App\Models\TurnoCaja;
use App\Models\User;
use App\Models\Venta;
use App\Services\Caja\Comprobante;
use App\Services\Caja\DatosCargo;
use App\Services\Caja\GestionTurnos;
use App\Services\Caja\ProcesarCobro;
use App\Services\Caja\ResolverCodigo;
use App\Services\Finanzas\FiltroAlumno;
use App\Services\Inventario\GeneradorQr;
use App\Services\Pdf\DatosMembrete;
use App\Services\Pdf\GeneradorPdf;
use App\Services\Pdf\PdfNoDisponibleException;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Pantalla de caja (punto de venta) y sus consultas rápidas en JSON.
 */
class CajaController extends Controller
{
    public function index(Request $request, GestionTurnos $turnos): Response
    {
        /** @var User $usuario */
        $usuario = $request->user();
        $turno = TurnoCaja::abiertoDe($usuario);

        return Inertia::render('caja/index', [
            'turno' => $turno ? [
                'id' => $turno->id,
                'abierto_en' => $turno->abierto_en->toIso8601String(),
                'fondo_inicial' => (string) $turno->fondo_inicial,
                'resumen' => $turnos->resumen($turno),
            ] : null,
            'productos' => Producto::query()->with('categoria:id,nombre')->where('activo', true)
                ->orderBy('categoria_producto_id')->orderBy('nombre')->limit(240)->get()
                ->map(fn (Producto $p): array => ResolverCodigo::producto($p)),
            'recientes' => $turno ? Venta::query()->where('turno_caja_id', $turno->id)->latest('id')->limit(8)->get()
                ->map(fn (Venta $v): array => [
                    'id' => $v->id,
                    'folio' => $v->folio,
                    'total' => (string) $v->total,
                    'estado' => $v->estado->value,
                    'clave' => $v->clave_idempotencia,
                    'vendida_en' => $v->vendida_en->toIso8601String(),
                ]) : [],
            'metodos' => array_map(
                fn (MetodoPago $m): array => ['valor' => $m->value, 'etiqueta' => $m->etiqueta()],
                [MetodoPago::Efectivo, MetodoPago::TarjetaDebito, MetodoPago::TarjetaCredito, MetodoPago::Transferencia],
            ),
            'grupos' => fn () => $this->gruposActuales(),
            'periodoActual' => now()->format('Y-m'),
        ]);
    }

    public function buscarProductos(Request $request): JsonResponse
    {
        $texto = trim((string) $request->query('q', ''));

        if (mb_strlen($texto) < 2) {
            return response()->json([]);
        }

        $like = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\%', '\_'], $texto).'%';

        return response()->json(
            Producto::query()->with('categoria:id,nombre')->where('activo', true)
                ->where(fn (Builder $q) => $q->where('nombre', 'like', $like)->orWhere('codigo', $texto)->orWhere('sku', 'like', $like))
                ->orderBy('nombre')->limit(20)->get()
                ->map(fn (Producto $p): array => ResolverCodigo::producto($p)),
        );
    }

    public function escanear(Request $request, ResolverCodigo $resolver): JsonResponse
    {
        $codigo = (string) $request->query('codigo', '');
        $resultado = $resolver->resolver($codigo);

        if ($resultado === null) {
            return response()->json(['message' => sprintf('No encontramos «%s» en tu institución.', mb_substr(trim($codigo), 0, 40))], 404);
        }

        return response()->json($resultado);
    }

    public function buscarAlumnos(Request $request): JsonResponse
    {
        $texto = trim((string) $request->query('q', ''));

        if (mb_strlen($texto) < 2) {
            return response()->json([]);
        }

        $alumnos = FiltroAlumno::aplicar(Alumno::query(), $texto)
            ->with('inscripcionActual.grupo.grado')
            ->where('estatus', EstatusAlumno::Activo->value)
            ->orderBy('apellido_paterno')->limit(10)->get();

        return response()->json($alumnos->map(fn (Alumno $a): array => [
            'id' => $a->id,
            'nombre' => $a->nombreCompleto(),
            'matricula' => $a->matricula,
            'grupo' => $a->inscripcionActual?->grupo ? $a->inscripcionActual->grupo->etiqueta() : null,
        ]));
    }

    public function pendientes(Alumno $alumno, DatosCargo $datos): JsonResponse
    {
        $cargos = Cargo::query()->where('alumno_id', $alumno->id)
            ->whereIn('estado', [EstadoCargo::Pendiente->value, EstadoCargo::Parcial->value, EstadoCargo::Vencido->value])
            ->orderBy('vence_en')->limit(24)->get();
        $datos->precargar($cargos);

        return response()->json($cargos->map(fn (Cargo $c): array => $datos->de($c))->values());
    }

    public function cobrar(CobrarRequest $request, ProcesarCobro $procesar): JsonResponse
    {
        /** @var User $usuario */
        $usuario = $request->user();
        /** @var array{clave: string, pagos: list<array{metodo: string, monto: string, referencia?: string|null}>} $datos */
        $datos = $request->validated();
        $comprobante = $procesar->ejecutar($datos, $usuario);
        $turno = TurnoCaja::abiertoDe($usuario);

        return response()->json([
            'comprobante' => $comprobante,
            'resumen' => $turno ? app(GestionTurnos::class)->resumen($turno) : null,
        ], $comprobante['repetido'] ? 200 : 201);
    }

    public function comprobante(Request $request, string $clave, Comprobante $comprobante): JsonResponse
    {
        abort_unless(preg_match('/^[0-9a-f-]{36}$/i', $clave) === 1, 404);
        $datos = $comprobante->de($clave);
        $this->autorizarComprobante($request, $datos);

        return response()->json($datos);
    }

    /**
     * Comprobante imprimible: ticket de 80 mm o media carta.
     */
    public function comprobantePdf(Request $request, string $clave, Comprobante $comprobante, GeneradorPdf $pdf, DatosMembrete $membrete, GeneradorQr $qr): HttpResponse|RedirectResponse
    {
        abort_unless(preg_match('/^[0-9a-f-]{36}$/i', $clave) === 1, 404);
        $datos = $comprobante->de($clave);
        $this->autorizarComprobante($request, $datos);
        $formato = $request->query('formato') === 'carta' ? 'carta' : 'ticket';

        try {
            $contenido = $pdf->desdeVista('pdf.ticket', [
                ...$membrete->obtener(),
                'titulo' => 'Comprobante de pago',
                'formato' => $formato,
                'c' => $datos,
            ], ['numerar' => false]);
        } catch (PdfNoDisponibleException $e) {
            Inertia::flash('toast', ['type' => 'error', 'message' => $e->getMessage()]);

            return back();
        }

        $nombre = sprintf('comprobante-%s.pdf', $datos['venta']['folio'] ?? ($datos['colegiaturas'][0]['folios'][0] ?? 'caja'));

        return response($contenido, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => sprintf('inline; filename="%s"', $nombre),
        ]);
    }

    /**
     * @param  array<string, mixed>  $datos
     */
    private function autorizarComprobante(Request $request, array $datos): void
    {
        /** @var User $usuario */
        $usuario = $request->user();

        if ($usuario->can('caja.supervisar') || $usuario->can('caja.cancelar')) {
            return;
        }

        $turno = TurnoCaja::query()->find($datos['turno_id']);
        abort_unless($turno !== null && $turno->user_id === $usuario->id, 403);
    }

    /**
     * @return list<array{id: int, etiqueta: string, nivel: string, nivel_etiqueta: string}>
     */
    private function gruposActuales(): array
    {
        $ciclo = CicloEscolar::actual();

        if ($ciclo === null) {
            return [];
        }

        return Grupo::query()->with('grado')->where('ciclo_escolar_id', $ciclo->id)->get()
            ->sortBy(fn (Grupo $g): string => sprintf('%s-%03d-%s', $g->grado->nivel->value, $g->grado->orden, $g->nombre))
            ->map(fn (Grupo $g): array => [
                'id' => $g->id,
                'etiqueta' => $g->etiqueta(),
                'nivel' => $g->grado->nivel->value,
                'nivel_etiqueta' => $g->grado->nivel->etiqueta(),
            ])->values()->all();
    }
}
