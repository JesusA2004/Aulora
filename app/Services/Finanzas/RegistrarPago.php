<?php

namespace App\Services\Finanzas;

use App\Enums\MetodoPago;
use App\Models\Alumno;
use App\Models\AplicacionPago;
use App\Models\Cargo;
use App\Models\Institucion;
use App\Models\Pago;
use App\Models\User;
use App\Support\Tenancy\InstitucionActual;
use Carbon\CarbonInterface;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Registra un pago y lo aplica a los cargos del alumno.
 *
 * - Idempotente: la misma `clave_idempotencia` devuelve el pago ya registrado.
 * - Concurrencia: bloquea la fila de la institución (folio consecutivo) y los
 *   cargos involucrados (`lockForUpdate`) dentro de una transacción.
 * - Importes con bcmath; nunca se aplica más que el saldo de un cargo.
 */
class RegistrarPago
{
    public function __construct(
        private readonly InstitucionActual $contexto,
        private readonly CacheFinanzas $cache,
    ) {}

    /**
     * Contrato público (también lo usa el punto de venta).
     *
     * @param  array<int|string, string|int|float>|null  $aplicaciones  [cargo_id => monto]; null = automático por antigüedad.
     *
     * @throws ValidationException
     */
    public function ejecutar(
        Alumno $alumno,
        string $monto,
        MetodoPago $metodo,
        string $claveIdempotencia,
        CarbonInterface $pagadoEn,
        ?string $referencia = null,
        ?array $aplicaciones = null,
        ?User $registradoPor = null,
    ): Pago {
        if ($existente = $this->buscarExistente($claveIdempotencia, $alumno->id)) {
            return $existente;
        }

        try {
            $pago = DB::transaction(fn (): Pago => $this->registrar($alumno, $monto, $metodo, $claveIdempotencia, $pagadoEn, $referencia, $aplicaciones, $registradoPor));
        } catch (UniqueConstraintViolationException) {
            // Dos envíos simultáneos con la misma clave: gana el primero.
            return $this->buscarExistente($claveIdempotencia, $alumno->id)
                ?? throw ValidationException::withMessages(['monto' => 'No se pudo registrar el pago. Intenta de nuevo.']);
        }

        $this->cache->invalidar();

        return $pago;
    }

    private function buscarExistente(string $clave, int $alumnoId): ?Pago
    {
        $pago = Pago::query()->where('clave_idempotencia', $clave)->first();

        if ($pago !== null && $pago->alumno_id !== $alumnoId) {
            throw ValidationException::withMessages(['clave_idempotencia' => 'Este formulario ya se usó para otro pago. Recarga la página.']);
        }

        return $pago;
    }

    /**
     * @param  array<int|string, string|int|float>|null  $aplicaciones
     */
    private function registrar(
        Alumno $alumno,
        string $monto,
        MetodoPago $metodo,
        string $clave,
        CarbonInterface $pagadoEn,
        ?string $referencia,
        ?array $aplicaciones,
        ?User $usuario,
    ): Pago {
        // Serializa los registros de pago de la institución: folio consecutivo sin huecos ni duplicados.
        Institucion::query()->whereKey($this->contexto->obtenerOFallar()->id)->lockForUpdate()->first();

        if ($existente = Pago::query()->where('clave_idempotencia', $clave)->first()) {
            return $existente;
        }

        // El alumno debe pertenecer a la institución activa (el scope global lo garantiza).
        if (! Alumno::query()->whereKey($alumno->id)->exists()) {
            throw ValidationException::withMessages(['alumno_id' => 'Selecciona un alumno de tu institución.']);
        }

        $monto = $this->normalizar($monto);

        if (bccomp($monto, '0', 2) <= 0) {
            throw ValidationException::withMessages(['monto' => 'El monto debe ser mayor a cero.']);
        }

        $cargos = Cargo::query()
            ->where('alumno_id', $alumno->id)
            ->whereIn('estado', EstadoDeCargo::conSaldo())
            ->orderBy('vence_en')
            ->orderBy('id')
            ->lockForUpdate()
            ->get()
            ->keyBy('id');

        $reparto = $aplicaciones !== null
            ? $this->repartoManual($aplicaciones, $cargos, $monto)
            : $this->repartoAutomatico($cargos, $monto);

        $pago = Pago::query()->create([
            'alumno_id' => $alumno->id,
            'folio' => $this->siguienteFolio(),
            'monto' => $monto,
            'metodo' => $metodo,
            'referencia' => $referencia !== null && trim($referencia) !== '' ? trim($referencia) : null,
            'pagado_en' => $pagadoEn,
            'clave_idempotencia' => $clave,
            'registrado_por' => $usuario?->id,
        ]);

        foreach ($reparto as $cargoId => $importe) {
            /** @var Cargo $cargo */
            $cargo = $cargos[$cargoId];
            AplicacionPago::query()->create(['pago_id' => $pago->id, 'cargo_id' => $cargo->id, 'monto' => $importe]);
            $cargo->pagado = bcadd((string) $cargo->pagado, $importe, 2);
            $cargo->estado = EstadoDeCargo::calcular($cargo);
            $cargo->save();
        }

        $actividad = activity('finanzas')
            ->performedOn($pago)
            ->event('pago_registrado')
            ->withProperties([
                'folio' => $pago->folio,
                'monto' => $monto,
                'metodo' => $metodo->value,
                'alumno_id' => $alumno->id,
                'aplicaciones' => $reparto,
            ]);

        if ($usuario !== null) {
            $actividad->causedBy($usuario);
        }

        $actividad->log(sprintf('Registró el pago %s por %s', $pago->folio, $monto));

        return $pago;
    }

    /**
     * Aplica el monto del más antiguo al más reciente.
     *
     * @param  Collection<int, Cargo>  $cargos
     * @return array<int, string>
     */
    private function repartoAutomatico($cargos, string $monto): array
    {
        $saldoTotal = $cargos->reduce(fn (string $suma, Cargo $c): string => bcadd($suma, $c->saldo(), 2), '0.00');

        if (bccomp($monto, $saldoTotal, 2) > 0) {
            throw ValidationException::withMessages([
                'monto' => sprintf('El monto excede el saldo pendiente del alumno ($%s).', number_format((float) $saldoTotal, 2)),
            ]);
        }

        $reparto = [];
        $restante = $monto;

        foreach ($cargos as $cargo) {
            if (bccomp($restante, '0', 2) <= 0) {
                break;
            }

            $saldo = $cargo->saldo();

            if (bccomp($saldo, '0', 2) <= 0) {
                continue;
            }

            $importe = bccomp($restante, $saldo, 2) >= 0 ? $saldo : $restante;
            $reparto[$cargo->id] = $importe;
            $restante = bcsub($restante, $importe, 2);
        }

        return $reparto;
    }

    /**
     * @param  array<int|string, string|int|float>  $aplicaciones  [cargo_id => monto]
     * @param  Collection<int, Cargo>  $cargos
     * @return array<int, string>
     */
    private function repartoManual(array $aplicaciones, $cargos, string $monto): array
    {
        $reparto = [];
        $suma = '0.00';

        foreach ($aplicaciones as $id => $valor) {
            $id = (int) $id;
            $importe = $this->normalizar((string) $valor);

            if (bccomp($importe, '0', 2) <= 0) {
                continue;
            }

            $cargo = $cargos->get($id);

            if ($cargo === null) {
                throw ValidationException::withMessages(["aplicaciones.{$id}" => 'El cargo ya no tiene saldo o no pertenece al alumno.']);
            }

            $acumulado = bcadd($reparto[$id] ?? '0.00', $importe, 2);

            if (bccomp($acumulado, $cargo->saldo(), 2) > 0) {
                throw ValidationException::withMessages([
                    "aplicaciones.{$id}" => sprintf('«%s» tiene un saldo de $%s; no se puede aplicar más.', $cargo->descripcion, number_format((float) $cargo->saldo(), 2)),
                ]);
            }

            $reparto[$id] = $acumulado;
            $suma = bcadd($suma, $importe, 2);
        }

        if ($reparto === []) {
            throw ValidationException::withMessages(['aplicaciones' => 'Indica a qué cargos se aplica el pago.']);
        }

        if (bccomp($suma, $monto, 2) !== 0) {
            throw ValidationException::withMessages([
                'aplicaciones' => sprintf('Lo aplicado ($%s) debe sumar exactamente el monto del pago ($%s).', number_format((float) $suma, 2), number_format((float) $monto, 2)),
            ]);
        }

        return $reparto;
    }

    private function siguienteFolio(): string
    {
        $ultimo = Pago::query()->where('folio', 'like', 'P-%')->max('folio');
        $numero = $ultimo ? (int) substr((string) $ultimo, 2) : 0;

        return sprintf('P-%06d', $numero + 1);
    }

    private function normalizar(string $importe): string
    {
        $importe = trim($importe);

        if (! is_numeric($importe) || str_contains(strtolower($importe), 'e')) {
            throw ValidationException::withMessages(['monto' => 'El importe no es válido.']);
        }

        return bcadd($importe, '0', 2);
    }
}
