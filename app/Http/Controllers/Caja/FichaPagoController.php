<?php

namespace App\Http\Controllers\Caja;

use App\Enums\EstadoCargo;
use App\Enums\NivelEducativo;
use App\Enums\TipoConcepto;
use App\Http\Controllers\Controller;
use App\Models\Cargo;
use App\Models\CicloEscolar;
use App\Models\ConceptoCobro;
use App\Models\Grado;
use App\Models\Grupo;
use App\Models\User;
use App\Services\Caja\DatosCargo;
use App\Services\Caja\FichasDelMes;
use App\Services\Finanzas\GestionCargos;
use App\Services\Pdf\DatosMembrete;
use App\Services\Pdf\GeneradorPdf;
use App\Services\Pdf\PdfNoDisponibleException;
use App\Support\Tenancy\InstitucionActual;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

/**
 * Fichas de pago con QR: una por cargo. Dos salidas: vista de impresión
 * HTML (instantánea, tres por hoja carta) y PDF (Browsershot, dos por hoja).
 * En caja basta escanear el QR para cargar la colegiatura.
 */
class FichaPagoController extends Controller
{
    public function __construct(
        private readonly FichasDelMes $fichasDelMes,
        private readonly GeneradorPdf $pdf,
        private readonly DatosMembrete $membrete,
    ) {}

    public function show(Cargo $cargo): HttpResponse|RedirectResponse|JsonResponse
    {
        abort_if($cargo->estado === EstadoCargo::Cancelado, 404);

        return $this->pdf(collect([$cargo]), sprintf('ficha-%s.pdf', $cargo->periodo ?? $cargo->id));
    }

    /**
     * PDF en lote: `cargos[]` o todas las colegiaturas pendientes de un
     * periodo para el colegio, un grupo o un nivel.
     */
    public function store(Request $request): HttpResponse|RedirectResponse|JsonResponse
    {
        $cargos = $this->seleccion($request, periodoObligatorio: true);

        if ($cargos->isEmpty()) {
            $mensaje = 'No hay colegiaturas pendientes para esa selección. Revisa que ya estén generadas en Finanzas.';

            if ($request->expectsJson()) {
                return response()->json(['message' => $mensaje], 422);
            }

            Inertia::flash('toast', ['type' => 'warning', 'message' => $mensaje]);

            return back();
        }

        return $this->pdf($cargos, sprintf('fichas-%s.pdf', $request->input('periodo') ?? 'pago'));
    }

    /**
     * Vista de impresión rápida (HTML, sin Browsershot): tres fichas por hoja
     * carta con QR SVG en línea; se abre en otra pestaña y lanza la impresión.
     */
    public function imprimir(Request $request): HttpResponse
    {
        $inicio = hrtime(true);
        $cargos = $this->seleccion($request);
        $fichas = $this->fichasDelMes->fichas($cargos);
        $periodo = empty($request->input('cargos')) ? ($request->input('periodo') ?: now()->addMonthNoOverflow()->format('Y-m')) : null;

        $html = view('pdf.fichas-pago-impresion', [
            ...$this->membrete->obtener(),
            'fichas' => $fichas,
            'periodoEtiqueta' => DatosCargo::periodo(is_string($periodo) ? $periodo : null),
            'alcance' => $this->etiquetaAlcance($request),
            'autoImprimir' => ! $request->boolean('sin_imprimir'),
        ])->render();

        $ms = (hrtime(true) - $inicio) / 1e6;

        return response($html, 200, [
            'Content-Type' => 'text/html; charset=UTF-8',
            'Cache-Control' => 'no-store, private',
            'Server-Timing' => sprintf('fichas;desc="%d fichas";dur=%.1f', count($fichas), $ms),
        ]);
    }

    /**
     * Datos del diálogo «Fichas del mes»: conteos del alcance y catálogos.
     */
    public function resumen(Request $request): JsonResponse
    {
        [$periodo, $grupoId, $nivel] = $this->alcance($request);
        /** @var User $usuario */
        $usuario = $request->user();
        $ciclo = CicloEscolar::actual();

        return response()->json([
            'periodo' => $periodo,
            'periodo_etiqueta' => DatosCargo::periodo($periodo),
            'resumen' => $this->fichasDelMes->resumen($periodo, $grupoId, $nivel),
            'puede_generar' => $usuario->can('finanzas.cargos'),
            // Sin elegir concepto: una colegiatura por nivel (por nombre) o la única que haya.
            'generacion_automatica' => $this->conceptosPorNivel($grupoId, $nivel) !== null,
            'conceptos' => ConceptoCobro::query()
                ->where('tipo', TipoConcepto::Colegiatura->value)->where('activo', true)->orderBy('nombre')
                ->get(['id', 'nombre', 'monto'])
                ->map(fn (ConceptoCobro $c): array => ['valor' => $c->id, 'etiqueta' => $c->nombre, 'monto' => (string) $c->monto])
                ->all(),
            'grupos' => $ciclo === null ? [] : Grupo::query()->with('grado')->where('ciclo_escolar_id', $ciclo->id)->get()
                ->sortBy(fn (Grupo $g): string => sprintf('%d-%03d-%s', array_search($g->grado->nivel, NivelEducativo::cases(), true), $g->grado->orden, $g->nombre))
                ->map(fn (Grupo $g): array => ['valor' => $g->id, 'etiqueta' => $g->etiqueta(), 'grupo' => $g->grado->nivel->etiqueta()])
                ->values()->all(),
            'niveles' => $this->niveles(),
        ]);
    }

    /**
     * Genera las colegiaturas que falten del mes para el alcance con el
     * servicio de Finanzas, que omite a quien ya tiene ese concepto y mes
     * (sin duplicar). Sin `concepto_cobro_id` usa la colegiatura de cada
     * nivel («Colegiatura primaria»…) o la única que exista.
     */
    public function colegiaturas(Request $request, GestionCargos $gestion): JsonResponse
    {
        [$periodo, $grupoId, $nivel] = $this->alcance($request);
        $request->validate([
            'concepto_cobro_id' => ['nullable', 'integer', Rule::exists('conceptos_cobro', 'id')
                ->where('institucion_id', app(InstitucionActual::class)->id())
                ->where('tipo', TipoConcepto::Colegiatura->value)->where('activo', true)],
        ]);

        if ($request->filled('concepto_cobro_id')) {
            $plan = [$nivel ?? '' => ConceptoCobro::query()->findOrFail($request->integer('concepto_cobro_id'))];
        } else {
            $plan = $this->conceptosPorNivel($grupoId, $nivel) ?? throw ValidationException::withMessages([
                'concepto_cobro_id' => ConceptoCobro::query()->where('tipo', TipoConcepto::Colegiatura->value)->where('activo', true)->exists()
                    ? 'Elige qué colegiatura generar.'
                    : 'No hay un concepto de colegiatura activo. Créalo en Finanzas › Conceptos.',
            ]);
        }

        /** @var User $usuario */
        $usuario = $request->user();
        $mes = CarbonImmutable::createFromFormat('!Y-m', $periodo);
        $total = ['generados' => 0, 'omitidos' => 0];
        $error = null;

        foreach ($plan as $nivelPlan => $concepto) {
            $vence = $mes->setDay(min($concepto->dia_vencimiento ?: 10, $mes->daysInMonth))->toDateString();

            try {
                $r = $gestion->generarColegiaturas($concepto, $periodo, $vence, $grupoId ? null : ($nivelPlan !== '' ? $nivelPlan : null), $grupoId ? [$grupoId] : [], $usuario);
            } catch (ValidationException $e) {
                // Un nivel sin alumnos inscritos no detiene a los demás.
                $error = $e;

                continue;
            }

            $total['generados'] += $r['generados'];
            $total['omitidos'] += $r['omitidos'];
        }

        if ($error !== null && $total['generados'] + $total['omitidos'] === 0) {
            throw $error;
        }

        return response()->json([
            'message' => $total['generados'] === 0
                ? 'Todos los alumnos ya tenían la colegiatura de ese mes.'
                : sprintf('Se generaron %d colegiaturas.', $total['generados']),
            ...$total,
            'resumen' => $this->fichasDelMes->resumen($periodo, $grupoId, $nivel),
        ]);
    }

    /**
     * Qué colegiatura generar por nivel sin preguntar: la única activa, o la
     * que lleva el nombre del nivel. Null si algún nivel queda ambiguo.
     *
     * @return array<string, ConceptoCobro>|null nivel ('' = todos) => concepto
     */
    private function conceptosPorNivel(?int $grupoId, ?string $nivel): ?array
    {
        $conceptos = ConceptoCobro::query()->where('tipo', TipoConcepto::Colegiatura->value)->where('activo', true)->get();

        if ($conceptos->isEmpty()) {
            return null;
        }

        if ($conceptos->count() === 1) {
            return [$nivel ?? '' => $conceptos->first()];
        }

        $niveles = match (true) {
            $grupoId !== null => [Grupo::query()->with('grado')->findOrFail($grupoId)->grado->nivel->value],
            $nivel !== null => [$nivel],
            default => array_column($this->niveles(), 'valor'),
        };
        $normalizar = fn (string $texto): string => Str::lower(Str::ascii($texto));
        $plan = [];

        foreach ($niveles as $n) {
            $delNivel = $conceptos->filter(fn (ConceptoCobro $c): bool => Str::contains($normalizar($c->nombre), $normalizar(NivelEducativo::from($n)->etiqueta())));

            if ($delNivel->count() !== 1) {
                return null;
            }

            $plan[$n] = $delNivel->first();
        }

        return $plan === [] ? null : $plan;
    }

    /**
     * Mes y alcance validados. El grupo se busca con el aislamiento por
     * institución: uno ajeno responde 404.
     *
     * @return array{0: string, 1: int|null, 2: string|null}
     */
    private function alcance(Request $request): array
    {
        $datos = $request->validate([
            'periodo' => ['nullable', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'grupo_id' => ['nullable', 'integer'],
            'nivel' => ['nullable', Rule::enum(NivelEducativo::class)],
        ], ['periodo.regex' => 'El mes debe tener formato AAAA-MM.']);

        $grupoId = isset($datos['grupo_id']) ? Grupo::query()->findOrFail($datos['grupo_id'])->id : null;

        return [$datos['periodo'] ?? now()->addMonthNoOverflow()->format('Y-m'), $grupoId, $datos['nivel'] ?? null];
    }

    /**
     * Cargos elegidos (`cargos[]` o `cargos=1,2,3`) o los pendientes del mes
     * para el alcance (sin mes: el siguiente, salvo en el PDF).
     *
     * @return Collection<int, Cargo>
     */
    private function seleccion(Request $request, bool $periodoObligatorio = false): Collection
    {
        $lista = $request->input('cargos');

        if (is_string($lista)) {
            $request->merge(['cargos' => array_values(array_filter(explode(',', $lista), fn ($v) => $v !== ''))]);
        }

        $request->validate([
            'cargos' => ['nullable', 'array', 'max:1000'],
            'cargos.*' => ['integer'],
            'periodo' => [$periodoObligatorio ? 'required_without:cargos' : 'nullable', 'nullable'],
        ], ['periodo.required_without' => 'Elige el mes de las fichas.']);

        if (! empty($request->input('cargos'))) {
            return Cargo::query()->whereIn('id', array_map('intval', $request->input('cargos')))
                ->where('estado', '!=', EstadoCargo::Cancelado->value)->get();
        }

        [$periodo, $grupoId, $nivel] = $this->alcance($request);

        return $this->fichasDelMes->cargos($periodo, $grupoId, $nivel);
    }

    private function etiquetaAlcance(Request $request): string
    {
        if (! empty($request->input('cargos'))) {
            return 'Selección';
        }

        if ($request->filled('grupo_id')) {
            $grupo = Grupo::query()->with('grado')->find($request->integer('grupo_id'));

            return $grupo ? $grupo->etiqueta() : 'Grupo';
        }

        $nivel = NivelEducativo::tryFrom((string) $request->input('nivel'));

        return $nivel?->etiqueta() ?? 'Todo el colegio';
    }

    /**
     * @return list<array{valor: string, etiqueta: string}>
     */
    private function niveles(): array
    {
        $presentes = Grado::query()->distinct()->pluck('nivel')
            ->map(fn ($n): string => $n instanceof NivelEducativo ? $n->value : (string) $n)->all();

        return array_values(array_filter(NivelEducativo::opciones(), fn (array $o): bool => in_array($o['valor'], $presentes, true)));
    }

    /**
     * @param  Collection<int, Cargo>  $cargos
     */
    private function pdf(Collection $cargos, string $nombre): HttpResponse|RedirectResponse|JsonResponse
    {
        try {
            $contenido = $this->pdf->desdeVista('pdf.fichas-pago', [
                ...$this->membrete->obtener(),
                'titulo' => 'Ficha de pago',
                'fichas' => $this->fichasDelMes->fichas($cargos, '#17251F'),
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
