<?php

namespace App\Services\Finanzas;

use App\Support\Tenancy\InstitucionActual;
use Closure;
use Illuminate\Support\Facades\Cache;

/**
 * Caché corta de agregados financieros por institución. Cada movimiento
 * (pago, cancelación, cargos) invalida subiendo la versión, así el tablero y
 * la cobranza nunca muestran cifras viejas después de un cambio propio.
 */
final class CacheFinanzas
{
    private const MINUTOS = 5;

    public function __construct(private readonly InstitucionActual $contexto) {}

    /**
     * @template T
     *
     * @param  Closure(): T  $calcular
     * @return T
     */
    public function recordar(string $clave, Closure $calcular): mixed
    {
        $version = (int) Cache::get($this->contexto->claveCache('finanzas:version'), 0);

        return Cache::remember(
            $this->contexto->claveCache(sprintf('finanzas:v%d:%s:%s', $version, $clave, now()->toDateString())),
            now()->addMinutes(self::MINUTOS),
            $calcular,
        );
    }

    public function invalidar(): void
    {
        $clave = $this->contexto->claveCache('finanzas:version');
        Cache::forever($clave, (int) Cache::get($clave, 0) + 1);
    }
}
