<?php

namespace App\Http\Controllers\Firma;

use App\Http\Controllers\Controller;
use App\Http\Controllers\Expedientes\ConsentimientosController;
use App\Models\Consentimiento;
use App\Services\Consentimientos\ServicioConsentimientos;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

/**
 * Página pública donde el tutor firma desde su teléfono, sin cuenta. El
 * acceso es el token de un solo uso; en la base solo existe su hash.
 */
class FirmaRemotaController extends Controller
{
    public function __construct(
        private readonly InstitucionActual $contexto,
        private readonly ServicioConsentimientos $servicio,
    ) {}

    public function mostrar(string $token): Response|HttpResponse
    {
        $consentimiento = $this->resolver($token);

        if ($consentimiento === null) {
            return $this->estado('invalido', null, 404);
        }

        if ($consentimiento->estado === 'firmado') {
            return $this->estado('firmado', $consentimiento);
        }

        if ($consentimiento->estado !== 'pendiente' || $this->vencido($consentimiento)) {
            return $this->estado('vencido', $consentimiento, 410);
        }

        $consentimiento->load(['alumno', 'tutor', 'aviso']);

        return Inertia::render('firma/mostrar', [
            'estado' => 'pendiente',
            'institucion' => $this->institucion(),
            'alumno' => trim($consentimiento->alumno->nombre.' '.$consentimiento->alumno->apellido_paterno),
            'tutor' => $consentimiento->tutor?->nombreCompleto(),
            'parentesco' => $consentimiento->tutor
                ? $consentimiento->alumno->tutores()->whereKey($consentimiento->tutor_id)->first()?->pivot?->getAttribute('parentesco')
                : null,
            'aviso' => $consentimiento->aviso->only(['version', 'titulo', 'contenido']),
            'expira_en' => $consentimiento->token_expira_en?->toIso8601String(),
            'accion' => route('firma.firmar', $token),
        ]);
    }

    public function firmar(Request $request, string $token): RedirectResponse|HttpResponse
    {
        $consentimiento = $this->resolver($token);

        if ($consentimiento === null) {
            return $this->estado('invalido', null, 404);
        }

        if ($consentimiento->estado !== 'pendiente' || $this->vencido($consentimiento)) {
            throw ValidationException::withMessages(['firma' => 'Este enlace ya no es válido. Pide a la escuela uno nuevo.']);
        }

        $datos = $request->validate([
            'firmante_nombre' => ['required', 'string', 'min:5', 'max:150'],
            'firmante_parentesco' => ['nullable', 'string', 'max:30'],
            'acepta_tratamiento' => ['accepted'],
            'acepta_uso_imagen' => ['boolean'],
            'firma' => ['required', 'string', 'max:2100000'],
        ], ConsentimientosController::mensajes());

        $this->servicio->firmar($consentimiento, $datos, (string) $request->ip(), $request->userAgent());

        return to_route('firma.mostrar', $token);
    }

    /**
     * Único lugar que busca sin el scope de institución: el token determina
     * la institución y a partir de ahí todo queda aislado en ella.
     */
    private function resolver(string $token): ?Consentimiento
    {
        if (strlen($token) < 32 || strlen($token) > 128) {
            return null;
        }

        $consentimiento = Consentimiento::query()->withoutGlobalScope('institucion')
            ->where('token_hash', ServicioConsentimientos::hashToken($token))
            ->first();

        $institucion = $consentimiento?->institucion;

        if ($consentimiento === null || $institucion === null || ! $institucion->puedeOperar()) {
            return null;
        }

        $this->contexto->establecer($institucion);

        return $consentimiento;
    }

    private function vencido(Consentimiento $c): bool
    {
        return $c->token_expira_en === null || $c->token_expira_en->isPast();
    }

    private function estado(string $estado, ?Consentimiento $c, int $codigo = 200): HttpResponse
    {
        return Inertia::render('firma/mostrar', [
            'estado' => $estado,
            'institucion' => $c ? $this->institucion() : null,
            'firmado_en' => $estado === 'firmado' ? $c?->firmado_en?->toIso8601String() : null,
        ])->toResponse(request())->setStatusCode($codigo);
    }

    /**
     * @return array{nombre: string, logo_url: string|null, color_primario: string, color_acento: string, telefono: string|null}
     */
    private function institucion(): array
    {
        $i = $this->contexto->obtenerOFallar();

        return [
            'nombre' => $i->nombre,
            'logo_url' => $i->logoUrl(),
            'color_primario' => $i->color_primario ?? '#193F35',
            'color_acento' => $i->color_acento ?? '#D7A76B',
            'telefono' => $i->telefono,
        ];
    }
}
