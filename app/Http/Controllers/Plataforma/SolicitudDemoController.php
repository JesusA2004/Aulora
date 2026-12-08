<?php

namespace App\Http\Controllers\Plataforma;

use App\Http\Controllers\Controller;
use App\Models\Actividad;
use App\Models\SolicitudDemo;
use App\Models\User;
use App\Services\Administracion\Bitacora;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Bandeja comercial de solicitudes de demostración. Las notas de
 * seguimiento y los cambios de estado viven en la bitácora (log
 * «solicitudes»), así quedan con autor y fecha.
 */
class SolicitudDemoController extends Controller
{
    public const ESTADOS = [
        'nueva' => 'Nueva',
        'contactada' => 'Contactada',
        'demo_agendada' => 'Demo agendada',
        'convertida' => 'Convertida',
        'descartada' => 'Descartada',
    ];

    public function index(Request $request): Response
    {
        $buscar = trim((string) $request->query('buscar', ''));
        $estado = (string) $request->query('estado', '');

        $pagina = SolicitudDemo::query()
            ->when($buscar !== '', fn (Builder $q) => $q->where(fn (Builder $q) => $q
                ->where('nombre', 'like', "%{$buscar}%")
                ->orWhere('correo', 'like', "%{$buscar}%")
                ->orWhere('institucion', 'like', "%{$buscar}%")))
            ->when(array_key_exists($estado, self::ESTADOS), fn (Builder $q) => $q->where('estado', $estado))
            ->latest('id')
            ->paginate(25)
            ->withQueryString();

        $seguimiento = Actividad::query()
            ->where('log_name', 'solicitudes')
            ->where('subject_type', (new SolicitudDemo)->getMorphClass())
            ->whereIn('subject_id', $pagina->getCollection()->pluck('id'))
            ->with('causer')
            ->latest('id')
            ->get()
            ->groupBy('subject_id');

        $conteos = SolicitudDemo::query()->selectRaw('estado, count(*) as total')->groupBy('estado')->pluck('total', 'estado');

        return Inertia::render('plataforma/solicitudes/index', [
            'solicitudes' => $pagina->through(fn (SolicitudDemo $s): array => [
                ...$s->only(['id', 'nombre', 'correo', 'telefono', 'institucion', 'cargo', 'numero_alumnos', 'mensaje', 'estado']),
                'recibida_en' => $s->created_at?->toIso8601String(),
                'seguimiento' => ($seguimiento->get($s->id) ?? collect())->map(fn (Actividad $a): array => [
                    'id' => $a->id,
                    'tipo' => $a->event,
                    'texto' => $a->event === 'nota' ? (string) $a->properties?->get('nota') : $a->description,
                    'autor' => $a->causer instanceof User ? $a->causer->nombreCompleto() : null,
                    'fecha' => $a->created_at?->toIso8601String(),
                ])->values(),
            ]),
            'filtros' => ['buscar' => $buscar, 'estado' => $estado],
            'estados' => collect(self::ESTADOS)->map(fn (string $etiqueta, string $valor): array => [
                'valor' => $valor,
                'etiqueta' => $etiqueta,
                'total' => (int) ($conteos[$valor] ?? 0),
            ])->values(),
            'total' => (int) $conteos->sum(),
        ]);
    }

    public function update(Request $request, SolicitudDemo $solicitud): RedirectResponse
    {
        $datos = $request->validate(['estado' => ['required', Rule::in(array_keys(self::ESTADOS))]]);
        $anterior = $solicitud->estado;

        if ($anterior !== $datos['estado']) {
            $solicitud->update(['estado' => $datos['estado']]);
            Bitacora::registrar('solicitudes', sprintf('Cambió el estado a «%s»', self::ESTADOS[$datos['estado']]), $solicitud, 'estado', [
                'attributes' => ['estado' => $datos['estado']],
                'old' => ['estado' => $anterior],
            ]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => sprintf('Solicitud marcada como «%s».', self::ESTADOS[$datos['estado']])]);

        return back();
    }

    public function nota(Request $request, SolicitudDemo $solicitud): RedirectResponse
    {
        $datos = $request->validate(['nota' => ['required', 'string', 'max:2000']], ['nota.required' => 'Escribe la nota antes de guardarla.']);

        Bitacora::registrar('solicitudes', 'Agregó una nota de seguimiento', $solicitud, 'nota', propiedades: ['nota' => trim($datos['nota'])]);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Nota agregada.']);

        return back();
    }
}
