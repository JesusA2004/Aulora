<?php

namespace App\Http\Controllers\Caja;

use App\Enums\EstadoCargo;
use App\Enums\EstadoInscripcion;
use App\Enums\NivelEducativo;
use App\Http\Controllers\Controller;
use App\Models\Cargo;
use App\Models\CicloEscolar;
use App\Models\FichaPago;
use App\Models\Inscripcion;
use App\Services\Caja\DatosCargo;
use App\Services\Inventario\GeneradorQr;
use App\Services\Pdf\DatosMembrete;
use App\Services\Pdf\GeneradorPdf;
use App\Services\Pdf\PdfNoDisponibleException;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Collection;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

/**
 * Fichas de pago con QR: una por cargo (media carta, dos por hoja). En caja
 * basta escanear el QR para cargar la colegiatura.
 */
class FichaPagoController extends Controller
{
    public function __construct(
        private readonly DatosCargo $datosCargo,
        private readonly GeneradorQr $qr,
        private readonly GeneradorPdf $pdf,
        private readonly DatosMembrete $membrete,
    ) {}

    public function show(Cargo $cargo): HttpResponse|RedirectResponse|JsonResponse
    {
        abort_if($cargo->estado === EstadoCargo::Cancelado, 404);

        return $this->pdf(collect([$cargo]), sprintf('ficha-%s.pdf', $cargo->periodo ?? $cargo->id));
    }

    /**
     * Lote: `cargos[]` o todas las colegiaturas pendientes de un periodo para
     * un grupo o un nivel.
     */
    public function store(Request $request): HttpResponse|RedirectResponse|JsonResponse
    {
        $datos = $request->validate([
            'cargos' => ['nullable', 'array', 'max:500'],
            'cargos.*' => ['integer'],
            'periodo' => ['required_without:cargos', 'nullable', 'regex:/^\d{4}-\d{2}$/'],
            'grupo_id' => ['nullable', 'integer'],
            'nivel' => ['nullable', Rule::enum(NivelEducativo::class)],
        ], ['periodo.required_without' => 'Elige el mes de las fichas.', 'periodo.regex' => 'El mes debe tener formato AAAA-MM.']);

        if (! empty($datos['cargos'])) {
            $cargos = Cargo::query()->whereIn('id', $datos['cargos'])->where('estado', '!=', EstadoCargo::Cancelado->value)->get();
        } else {
            $cargos = Cargo::query()
                ->where('periodo', $datos['periodo'])
                ->whereIn('estado', [EstadoCargo::Pendiente->value, EstadoCargo::Parcial->value, EstadoCargo::Vencido->value])
                ->whereIn('alumno_id', $this->alumnosDe($datos['grupo_id'] ?? null, $datos['nivel'] ?? null))
                ->get();
        }

        if ($cargos->isEmpty()) {
            $mensaje = 'No hay colegiaturas pendientes para esa selección. Revisa que ya estén generadas en Finanzas.';

            if ($request->expectsJson()) {
                return response()->json(['message' => $mensaje], 422);
            }

            Inertia::flash('toast', ['type' => 'warning', 'message' => $mensaje]);

            return back();
        }

        return $this->pdf($cargos, sprintf('fichas-%s.pdf', $datos['periodo'] ?? 'pago'));
    }

    /**
     * @return Builder<Inscripcion>|list<int>
     */
    private function alumnosDe(?int $grupoId, ?string $nivel): Builder|array
    {
        $ciclo = CicloEscolar::actual();

        if ($ciclo === null && $grupoId === null) {
            return [];
        }

        return Inscripcion::query()
            ->select('alumno_id')
            ->where('estado', EstadoInscripcion::Activa->value)
            ->when($grupoId, fn (Builder $q, int $id) => $q->where('grupo_id', $id))
            ->when(! $grupoId && $ciclo, fn (Builder $q) => $q->where('ciclo_escolar_id', $ciclo->id))
            ->when($nivel && ! $grupoId, fn (Builder $q) => $q->whereHas('grupo.grado', fn (Builder $g) => $g->where('nivel', $nivel)));
    }

    /**
     * @param  Collection<int, Cargo>  $cargos
     */
    private function pdf(Collection $cargos, string $nombre): HttpResponse|RedirectResponse|JsonResponse
    {
        $this->datosCargo->precargar($cargos);

        $fichas = $cargos
            ->map(function (Cargo $cargo): array {
                $ficha = FichaPago::para($cargo);

                return [
                    'ficha' => $ficha,
                    'datos' => $this->datosCargo->de($cargo),
                    'qr' => $this->qr->svg($ficha->contenidoQr()),
                ];
            })
            ->sortBy(fn (array $f): string => sprintf('%s|%s|%s', $f['datos']['nivel'] ?? '', $f['datos']['grupo'] ?? '', $f['datos']['alumno']['nombre']))
            ->values()
            ->all();

        try {
            $contenido = $this->pdf->desdeVista('pdf.fichas-pago', [
                ...$this->membrete->obtener(),
                'titulo' => 'Ficha de pago',
                'fichas' => $fichas,
            ], ['numerar' => false]);
        } catch (PdfNoDisponibleException $e) {
            if (request()->expectsJson()) {
                return response()->json(['message' => $e->getMessage()], 503);
            }

            Inertia::flash('toast', ['type' => 'error', 'message' => $e->getMessage()]);

            return back();
        }

        return response($contenido, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => sprintf('inline; filename="%s"', $nombre),
        ]);
    }
}
