<?php

namespace App\Http\Controllers\Expedientes;

use App\Enums\EstatusAlumno;
use App\Http\Controllers\Controller;
use App\Models\Alumno;
use App\Models\AvisoPrivacidad;
use App\Models\Consentimiento;
use App\Models\Tutor;
use App\Models\User;
use App\Services\Consentimientos\ServicioConsentimientos;
use App\Services\Expedientes\GestorDocumentos;
use App\Services\Pdf\PdfNoDisponibleException;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Consentimientos de tratamiento de datos personales de los alumnos: estado,
 * enlaces de firma remota, firma presencial, PDF y revocación.
 */
class ConsentimientosController extends Controller
{
    public function __construct(private readonly ServicioConsentimientos $servicio) {}

    public function index(Request $request): Response
    {
        $filtros = [
            'estado' => (string) $request->string('estado'),
            'buscar' => trim((string) $request->string('buscar')),
        ];

        $actual = fn (): Builder => Consentimiento::query()->select('estado')->whereColumn('alumno_id', 'alumnos.id')
            ->where('estado', '!=', 'expirado')->orderByDesc('id')->limit(1);

        $base = fn (): Builder => Alumno::query()->where('estatus', EstatusAlumno::Activo->value);
        $porEstado = function (Builder $q, string $estado) use ($actual): Builder {
            return $estado === 'sin'
                ? $q->whereDoesntHave('consentimientos', fn ($c) => $c->where('estado', '!=', 'expirado'))
                : $q->where($actual(), $estado);
        };

        $alumnos = $base()
            ->with(['inscripcionActual.grupo.grado', 'tutores'])
            ->when(in_array($filtros['estado'], ['firmado', 'pendiente', 'revocado', 'sin'], true), fn ($q) => $porEstado($q, $filtros['estado']))
            ->when($filtros['buscar'] !== '', function ($q) use ($filtros) {
                foreach (array_slice(preg_split('/\s+/', $filtros['buscar']) ?: [], 0, 4) as $p) {
                    $like = '%'.str_replace(['%', '_'], ['\%', '\_'], $p).'%';
                    $q->where(fn ($w) => $w->where('matricula', 'like', $like)->orWhere('nombre', 'like', $like)
                        ->orWhere('apellido_paterno', 'like', $like)->orWhere('apellido_materno', 'like', $like));
                }
            })
            ->orderBy('apellido_paterno')->orderBy('nombre')
            ->paginate(25)->withQueryString();

        $ultimos = Consentimiento::query()->whereIn('alumno_id', $alumnos->pluck('id'))->where('estado', '!=', 'expirado')
            ->with('aviso:id,version')->orderByDesc('id')->get()->unique('alumno_id')->keyBy('alumno_id');

        $alumnos->through(fn (Alumno $a): array => [
            'id' => $a->id,
            'nombre' => $a->nombreCompleto(),
            'matricula' => $a->matricula,
            'grupo' => $a->inscripcionActual?->grupo?->etiqueta(),
            'tutores' => $a->tutores->map(fn (Tutor $t) => $this->tutor($t, true))->values(),
            'consentimiento' => isset($ultimos[$a->id]) ? $this->resumen($ultimos[$a->id]) : null,
        ]);

        $totales = ['' => $base()->count()];

        foreach (['firmado', 'pendiente', 'revocado', 'sin'] as $estado) {
            $totales[$estado] = $porEstado($base(), $estado)->count();
        }

        return Inertia::render('consentimientos/index', [
            'alumnos' => $alumnos,
            'filtros' => $filtros,
            'totales' => $totales,
            'aviso' => AvisoPrivacidad::vigente()?->only(['id', 'version', 'titulo', 'publicado_en']),
        ]);
    }

    /**
     * Estado e historial para la ficha del alumno (componente ConsentimientosAlumno).
     */
    public function alumno(Request $request, int $alumno): JsonResponse
    {
        $alumno = Alumno::query()->findOrFail($alumno);
        /** @var User $usuario */
        $usuario = $request->user();
        $gestiona = $usuario->can('consentimientos.gestionar');
        $historial = $alumno->consentimientos()->with(['aviso:id,version', 'tutor'])->orderByDesc('id')->limit(20)->get();
        $actual = $historial->first(fn (Consentimiento $c) => $c->estado !== 'expirado');
        $aviso = AvisoPrivacidad::vigente();

        return response()->json([
            'actual' => $actual ? $this->resumen($actual) : null,
            'historial' => $historial->map(fn (Consentimiento $c) => $this->resumen($c))->values(),
            'aviso' => $aviso?->only(['id', 'version', 'titulo']),
            'tutores' => $alumno->tutores->map(fn (Tutor $t) => $this->tutor($t, $gestiona || $usuario->can('alumnos.datos_sensibles')))->values(),
            'puede_gestionar' => $gestiona,
            'urls' => [
                'presencial' => route('consentimientos.presencial', $alumno),
                'enlace' => route('consentimientos.enlace', $alumno),
            ],
        ]);
    }

    public function enlace(Request $request, int $alumno): JsonResponse
    {
        $alumno = Alumno::query()->findOrFail($alumno);
        $datos = $request->validate(['tutor_id' => ['nullable', 'integer']]);
        $tutor = isset($datos['tutor_id']) ? $alumno->tutores()->whereKey($datos['tutor_id'])->firstOrFail() : $alumno->tutores()->first();

        $enlace = $this->servicio->crearEnlace($alumno, $tutor, $request->user());

        return response()->json([
            'message' => 'Enlace de firma generado',
            ...$this->datosEnlace($alumno, $tutor, $enlace),
        ], 201);
    }

    public function enlacesMasivos(Request $request): JsonResponse
    {
        $datos = $request->validate([
            'alumnos' => ['required', 'array', 'min:1', 'max:200'],
            'alumnos.*' => ['integer', 'distinct'],
        ]);

        $alumnos = Alumno::query()->whereIn('id', $datos['alumnos'])->with('tutores')->get();
        abort_if($alumnos->count() !== count($datos['alumnos']), 404);

        $enlaces = $alumnos->map(function (Alumno $alumno) use ($request): array {
            $tutor = $alumno->tutores->first();

            return [
                'alumno_id' => $alumno->id,
                'alumno' => $alumno->nombreCompleto(),
                ...$this->datosEnlace($alumno, $tutor, $this->servicio->crearEnlace($alumno, $tutor, $request->user())),
            ];
        })->values();

        return response()->json(['message' => sprintf('%d enlaces de firma generados', $enlaces->count()), 'enlaces' => $enlaces], 201);
    }

    public function presencial(Request $request, int $alumno): Response
    {
        $alumno = Alumno::query()->findOrFail($alumno);
        $aviso = AvisoPrivacidad::vigente();
        $firmado = $request->integer('firmado') ? $alumno->consentimientos()->whereKey($request->integer('firmado'))->first() : null;
        $alumno->load(['inscripcionActual.grupo.grado', 'tutores']);

        return Inertia::render('consentimientos/presencial', [
            'alumno' => [
                'id' => $alumno->id,
                'nombre' => $alumno->nombreCompleto(),
                'matricula' => $alumno->matricula,
                'grupo' => $alumno->inscripcionActual?->grupo?->etiqueta(),
            ],
            'tutores' => $alumno->tutores->map(fn (Tutor $t) => $this->tutor($t, false))->values(),
            'aviso' => $aviso?->only(['id', 'version', 'titulo', 'contenido']),
            'firmado' => $firmado ? $this->resumen($firmado) : null,
        ]);
    }

    public function firmarPresencial(Request $request, int $alumno): RedirectResponse
    {
        $alumno = Alumno::query()->findOrFail($alumno);
        $datos = $request->validate([
            'tutor_id' => ['nullable', 'integer', Rule::in($alumno->tutores()->pluck('tutores.id')->all())],
            'firmante_nombre' => ['required', 'string', 'min:5', 'max:150'],
            'firmante_parentesco' => ['nullable', 'string', 'max:30'],
            'acepta_tratamiento' => ['accepted'],
            'acepta_uso_imagen' => ['boolean'],
            'firma' => ['required', 'string', 'max:2100000'],
        ], self::mensajes());

        $consentimiento = $this->servicio->firmarPresencial($alumno, $datos, $request->user(), (string) $request->ip(), $request->userAgent());

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Consentimiento firmado']);

        return to_route('consentimientos.presencial', ['alumno' => $alumno->id, 'firmado' => $consentimiento->id]);
    }

    public function pdf(Request $request, int $consentimiento): StreamedResponse|JsonResponse|RedirectResponse
    {
        $consentimiento = Consentimiento::query()->findOrFail($consentimiento);
        abort_unless(in_array($consentimiento->estado, ['firmado', 'revocado'], true), 404);

        try {
            $ruta = $this->servicio->generarPdf($consentimiento, $request->user());
        } catch (PdfNoDisponibleException $e) {
            Inertia::flash('toast', ['type' => 'error', 'message' => $e->getMessage()]);

            return back();
        }

        activity('consentimientos')->performedOn($consentimiento)->causedBy($request->user())->event('descargado')->log('PDF de consentimiento descargado');

        return Storage::disk(GestorDocumentos::DISCO)->response($ruta, sprintf('consentimiento-%06d.pdf', $consentimiento->id), [
            'Content-Type' => 'application/pdf',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store',
        ], 'inline');
    }

    public function revocar(Request $request, int $consentimiento): JsonResponse
    {
        $consentimiento = Consentimiento::query()->findOrFail($consentimiento);
        $datos = $request->validate(['motivo' => ['required', 'string', 'min:5', 'max:300']], [
            'motivo.required' => 'Escribe el motivo de la revocación.',
            'motivo.min' => 'Escribe el motivo de la revocación.',
        ]);

        $this->servicio->revocar($consentimiento, $datos['motivo'], $request->user());

        return response()->json(['message' => 'Consentimiento revocado', 'consentimiento' => $this->resumen($consentimiento->refresh()->load('aviso'))]);
    }

    /**
     * @return array<string, string>
     */
    public static function mensajes(): array
    {
        return [
            'firmante_nombre.required' => 'Escribe tu nombre completo.',
            'firmante_nombre.min' => 'Escribe tu nombre completo.',
            'acepta_tratamiento.accepted' => 'Para continuar, marca que aceptas el aviso de privacidad.',
            'firma.required' => 'Firma en el recuadro.',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function resumen(Consentimiento $c): array
    {
        return [
            'id' => $c->id,
            'estado' => $c->estado,
            'canal' => $c->canal,
            'aviso_version' => $c->aviso?->version,
            'firmante' => $c->firmante_nombre,
            'parentesco' => $c->firmante_parentesco,
            'acepta_uso_imagen' => $c->acepta_uso_imagen,
            'firmado_en' => $c->firmado_en?->toIso8601String(),
            'expira_en' => $c->token_expira_en?->toIso8601String(),
            'revocado_en' => $c->revocado_en?->toIso8601String(),
            'motivo_revocacion' => $c->motivo_revocacion,
            'creado_en' => $c->created_at?->toIso8601String(),
            'url_pdf' => in_array($c->estado, ['firmado', 'revocado'], true) ? route('consentimientos.pdf', $c) : null,
            'url_revocar' => $c->estado === 'firmado' ? route('consentimientos.revocar', $c) : null,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function tutor(Tutor $t, bool $contacto): array
    {
        return [
            'id' => $t->id,
            'nombre' => $t->nombreCompleto(),
            'parentesco' => $t->pivot?->getAttribute('parentesco'),
            'telefono' => $contacto ? $t->telefono : null,
        ];
    }

    /**
     * @param  array{consentimiento: Consentimiento, token: string, url: string}  $enlace
     * @return array<string, mixed>
     */
    private function datosEnlace(Alumno $alumno, ?Tutor $tutor, array $enlace): array
    {
        $institucion = app(InstitucionActual::class)->obtenerOFallar();
        $texto = sprintf(
            "Hola%s. %s te pide firmar el aviso de privacidad y consentimiento de tratamiento de datos de %s. Es desde tu celular y toma un par de minutos: %s\nEl enlace vence el %s.",
            $tutor ? ' '.$tutor->nombre : '',
            $institucion->nombre,
            $alumno->nombre,
            $enlace['url'],
            $enlace['consentimiento']->token_expira_en?->translatedFormat('j \d\e F'),
        );
        $telefono = preg_replace('/\D/', '', (string) $tutor?->telefono);
        $telefono = strlen((string) $telefono) === 10 ? '52'.$telefono : $telefono;

        return [
            'url' => $enlace['url'],
            'expira_en' => $enlace['consentimiento']->token_expira_en?->toIso8601String(),
            'tutor' => $tutor?->nombreCompleto(),
            'texto' => $texto,
            'whatsapp' => sprintf('https://wa.me/%s?text=%s', $telefono, rawurlencode($texto)),
            'consentimiento' => $this->resumen($enlace['consentimiento']->load('aviso')),
        ];
    }
}
