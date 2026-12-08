<?php

namespace App\Http\Controllers\Reportes;

use App\Http\Controllers\Controller;
use App\Models\ReporteGuardado;
use App\Models\User;
use App\Services\Reportes\CatalogoReportes;
use App\Services\Reportes\MotorReportes;
use App\Services\Reportes\ReportesPredefinidos;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Reportes: el tablero (predefinidos, mis reportes y compartidos), el
 * constructor y la administración de reportes guardados. Las reglas viven en
 * MotorReportes; aquí solo se decide quién puede ver o cambiar cada reporte.
 *
 * Un reporte guardado es visible para su autor y, si está compartido, para el
 * resto de la institución. Solo el autor lo cambia o lo elimina. Otra
 * institución nunca lo ve (scope de PerteneceAInstitucion → 404).
 */
class ReportesController extends Controller
{
    public function __construct(
        private readonly MotorReportes $motor,
        private readonly CatalogoReportes $catalogo,
        private readonly ReportesPredefinidos $predefinidos,
    ) {}

    public function index(Request $request): Response
    {
        $usuario = $this->usuario($request);
        $fuentes = collect($this->catalogo->paraUsuario($usuario))->pluck('etiqueta', 'clave');
        $resumen = fn (ReporteGuardado $r): array => [
            'id' => $r->id,
            'nombre' => $r->nombre,
            'fuente' => $r->fuente,
            'fuente_etiqueta' => $fuentes[$r->fuente] ?? null,
            'compartido' => $r->compartido,
            'autor' => $r->usuario?->name,
            'columnas' => count((array) ($r->definicion['columnas'] ?? [])),
            'actualizado' => $r->updated_at?->toIso8601String(),
        ];

        return Inertia::render('reportes/index', [
            'predefinidos' => array_map(fn (array $p): array => [
                'clave' => $p['clave'],
                'nombre' => $p['nombre'],
                'descripcion' => $p['descripcion'],
                'icono' => $p['icono'],
                'fuente_etiqueta' => $fuentes[$p['definicion']['fuente']] ?? '',
                'grafica' => $p['definicion']['diseno']['grafica']['tipo'] ?? 'ninguna',
            ], $this->predefinidos->para($usuario)),
            'mios' => ReporteGuardado::query()->with('usuario:id,name')->where('user_id', $usuario->id)->latest('updated_at')->get()->map($resumen),
            'compartidos' => ReporteGuardado::query()->with('usuario:id,name')->where('compartido', true)->where('user_id', '!=', $usuario->id)->orderBy('nombre')->get()->map($resumen),
            'fuentes' => $fuentes->map(fn ($etiqueta, $clave) => ['clave' => $clave, 'etiqueta' => $etiqueta])->values(),
            'puedeExportar' => $usuario->can('reportes.exportar'),
        ]);
    }

    public function constructor(Request $request): Response
    {
        $usuario = $this->usuario($request);
        $reporte = null;
        $predefinido = null;

        if ($request->filled('reporte')) {
            $guardado = ReporteGuardado::query()->with('usuario:id,name')->find($request->integer('reporte'));
            abort_if($guardado === null || ! $this->visible($guardado, $usuario), 404);
            $reporte = [
                'id' => $guardado->id,
                'nombre' => $guardado->nombre,
                'compartido' => $guardado->compartido,
                'propio' => $guardado->user_id === $usuario->id,
                'autor' => $guardado->usuario?->name,
                'definicion' => $guardado->definicion,
            ];
        } elseif ($request->filled('predefinido')) {
            $encontrado = $this->predefinidos->buscar($usuario, (string) $request->string('predefinido'));
            abort_if($encontrado === null, 404);
            $predefinido = ['clave' => $encontrado['clave'], 'nombre' => $encontrado['nombre'], 'definicion' => $encontrado['definicion']];
        }

        return Inertia::render('reportes/constructor', [
            'fuentes' => $this->catalogo->paraUsuario($usuario),
            'colores' => collect((array) config('reportes.colores'))->map(fn (array $c, string $clave): array => ['clave' => $clave, 'etiqueta' => $c['etiqueta'], 'hex' => $c['hex'], 'texto' => $c['texto']])->values(),
            'paleta' => array_values((array) config('reportes.grafica')),
            'disenoInicial' => $this->motor->disenoPorDefecto(),
            'operadores' => MotorReportes::OPERADORES,
            'limites' => (array) config('reportes.limites'),
            'reporte' => $reporte,
            'predefinido' => $predefinido,
            'puedeExportar' => $usuario->can('reportes.exportar'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $usuario = $this->usuario($request);
        $datos = $this->datos($request);
        $reporte = $this->motor->guardar($usuario, $datos['nombre'], $datos['definicion'], $datos['compartido']);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Reporte guardado.']);

        return to_route('reportes.constructor', ['reporte' => $reporte->id]);
    }

    public function update(Request $request, ReporteGuardado $reporte): RedirectResponse
    {
        $usuario = $this->usuario($request);
        $this->exigirAutor($reporte, $usuario);
        $datos = $this->datos($request);
        $this->motor->guardar($usuario, $datos['nombre'], $datos['definicion'], $datos['compartido'], $reporte);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Cambios guardados.']);

        return to_route('reportes.constructor', ['reporte' => $reporte->id]);
    }

    public function duplicar(Request $request, ReporteGuardado $reporte): RedirectResponse
    {
        $usuario = $this->usuario($request);
        abort_unless($this->visible($reporte, $usuario), 404);
        $copia = $this->motor->duplicar($reporte, $usuario);

        Inertia::flash('toast', ['type' => 'success', 'message' => sprintf('Reporte duplicado como «%s».', $copia->nombre)]);

        return $request->boolean('abrir')
            ? to_route('reportes.constructor', ['reporte' => $copia->id])
            : to_route('reportes.index');
    }

    public function destroy(Request $request, ReporteGuardado $reporte): RedirectResponse
    {
        $usuario = $this->usuario($request);
        $this->exigirAutor($reporte, $usuario);
        $reporte->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Reporte eliminado.']);

        return to_route('reportes.index');
    }

    public static function visible(ReporteGuardado $reporte, User $usuario): bool
    {
        return $reporte->user_id === $usuario->id || $reporte->compartido;
    }

    /**
     * Un reporte privado de otra persona no existe para ti (404); uno
     * compartido se puede ver y usar, pero solo su autor lo cambia (403).
     */
    private function exigirAutor(ReporteGuardado $reporte, User $usuario): void
    {
        abort_unless($this->visible($reporte, $usuario), 404);
        abort_unless($reporte->user_id === $usuario->id, 403, 'Solo quien creó el reporte puede cambiarlo.');
    }

    /**
     * @return array{nombre: string, definicion: array<string, mixed>, compartido: bool}
     */
    private function datos(Request $request): array
    {
        $datos = $request->validate([
            'nombre' => ['required', 'string', 'max:120'],
            'definicion' => ['required', 'array'],
            'compartido' => ['boolean'],
        ], [
            'nombre.required' => 'Ponle nombre al reporte.',
            'nombre.max' => 'El nombre admite hasta 120 caracteres.',
            'definicion.required' => 'Configura el reporte antes de guardarlo.',
        ]);

        return ['nombre' => $datos['nombre'], 'definicion' => $datos['definicion'], 'compartido' => (bool) ($datos['compartido'] ?? false)];
    }

    private function usuario(Request $request): User
    {
        /** @var User $usuario */
        $usuario = $request->user();

        return $usuario;
    }
}
