<?php

namespace App\Services\Caja;

use App\Enums\EstadoCargo;
use App\Enums\EstadoTurnoCaja;
use App\Enums\EstadoVenta;
use App\Enums\MetodoPago;
use App\Enums\TipoMovimientoInventario;
use App\Models\Cargo;
use App\Models\CobroCaja;
use App\Models\DetalleVenta;
use App\Models\FichaPago;
use App\Models\Institucion;
use App\Models\PagoVenta;
use App\Models\Producto;
use App\Models\TurnoCaja;
use App\Models\User;
use App\Models\Venta;
use App\Services\Finanzas\RegistrarPago;
use App\Services\Inventario\Kardex;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Ramsey\Uuid\Uuid;

/**
 * Cobra un ticket de caja en UNA transacción:
 *
 * - Productos: crea la venta (folio V-000001), descuenta inventario con
 *   `lockForUpdate` (sin existencias negativas) y deja el kardex.
 * - Colegiaturas/cargos: registra un pago de finanzas por cada cargo con
 *   {@see RegistrarPago} y lo liga al turno (cobros_caja).
 * - Pago mixto: los métodos distintos de efectivo se aplican primero y el
 *   efectivo cubre el resto (con cambio).
 * - Idempotente: la clave (UUID del ticket) devuelve la operación ya hecha.
 */
class ProcesarCobro
{
    public function __construct(
        private readonly InstitucionActual $contexto,
        private readonly Kardex $kardex,
        private readonly RegistrarPago $registrarPago,
        private readonly Comprobante $comprobante,
    ) {}

    /**
     * @param  array{
     *     clave: string,
     *     productos?: list<array{producto_id: int, cantidad: int, descuento?: string|float|int|null}>,
     *     descuento?: string|float|int|null,
     *     cargos?: list<int>,
     *     alumno_id?: int|null,
     *     cliente_nombre?: string|null,
     *     pagos: list<array{metodo: string, monto: string|float|int, referencia?: string|null}>,
     * }  $datos
     * @return array<string, mixed> comprobante
     */
    public function ejecutar(array $datos, User $usuario): array
    {
        $clave = $datos['clave'];

        if ($this->yaProcesada($clave)) {
            return [...$this->comprobante->de($clave), 'repetido' => true];
        }

        try {
            DB::transaction(fn () => $this->procesar($datos, $usuario));
        } catch (UniqueConstraintViolationException) {
            // Doble envío simultáneo: gana el primero.
            if (! $this->yaProcesada($clave)) {
                throw ValidationException::withMessages(['clave' => 'No se pudo registrar el cobro. Intenta de nuevo.']);
            }

            return [...$this->comprobante->de($clave), 'repetido' => true];
        }

        return [...$this->comprobante->de($clave), 'repetido' => false];
    }

    private function yaProcesada(string $clave): bool
    {
        return Venta::query()->where('clave_idempotencia', $clave)->exists()
            || CobroCaja::query()->where('clave_operacion', $clave)->exists();
    }

    /**
     * @param  array<string, mixed>  $datos
     */
    private function procesar(array $datos, User $usuario): void
    {
        // Serializa los folios de la institución (mismo orden de bloqueo que RegistrarPago).
        Institucion::query()->whereKey($this->contexto->obtenerOFallar()->id)->lockForUpdate()->first();

        if ($this->yaProcesada($datos['clave'])) {
            return;
        }

        $turno = TurnoCaja::query()
            ->where('user_id', $usuario->id)
            ->where('estado', EstadoTurnoCaja::Abierto->value)
            ->lockForUpdate()
            ->first() ?? throw ValidationException::withMessages(['turno' => 'Abre un turno de caja antes de cobrar.']);

        $lineas = $this->lineasProductos($datos['productos'] ?? []);
        $cargos = $this->cargos($datos['cargos'] ?? []);

        if ($lineas->isEmpty() && $cargos->isEmpty()) {
            throw ValidationException::withMessages(['productos' => 'El ticket está vacío. Escanea un producto o una ficha de pago.']);
        }

        // Importe de la venta.
        $subtotal = $lineas->reduce(fn (string $s, array $l): string => bcadd($s, $l['importe'], 2), '0.00');
        $descuento = $this->dinero($datos['descuento'] ?? 0);

        if (bccomp($descuento, $subtotal, 2) > 0) {
            throw ValidationException::withMessages(['descuento' => 'El descuento no puede ser mayor que el subtotal de los productos.']);
        }

        $totalVenta = bcsub($subtotal, $descuento, 2);
        $deudas = [];

        foreach ($cargos as $cargo) {
            $deudas[] = ['tipo' => 'cargo', 'cargo' => $cargo, 'pendiente' => $cargo->saldo(), 'segmentos' => []];
        }

        if ($lineas->isNotEmpty()) {
            $deudas[] = ['tipo' => 'venta', 'pendiente' => $totalVenta, 'segmentos' => []];
        }

        $totalTicket = array_reduce($deudas, fn (string $s, array $d): string => bcadd($s, $d['pendiente'], 2), '0.00');
        [$segmentosPago, $recibido, $cambio] = $this->pagos($datos['pagos'], $totalTicket);
        $deudas = $this->repartir($deudas, $segmentosPago);

        // Venta de productos.
        if ($lineas->isNotEmpty()) {
            $venta = Venta::query()->create([
                'turno_caja_id' => $turno->id,
                'folio' => $this->siguienteFolio(),
                'alumno_id' => $datos['alumno_id'] ?? null,
                'cliente_nombre' => ($datos['alumno_id'] ?? null) ? null : ($datos['cliente_nombre'] ?? null),
                'subtotal' => $subtotal,
                'descuento' => $descuento,
                'total' => $totalVenta,
                'estado' => EstadoVenta::Completada,
                'clave_idempotencia' => $datos['clave'],
                'user_id' => $usuario->id,
                'vendida_en' => now(),
            ]);

            foreach ($lineas as $linea) {
                /** @var Producto $producto */
                $producto = $linea['producto'];
                DetalleVenta::query()->create([
                    'venta_id' => $venta->id,
                    'producto_id' => $producto->id,
                    'descripcion' => $producto->nombre,
                    'cantidad' => $linea['cantidad'],
                    'precio_unitario' => (string) $producto->precio,
                    'descuento' => $linea['descuento'],
                    'importe' => $linea['importe'],
                ]);

                $this->kardex->aplicar($producto, TipoMovimientoInventario::SalidaVenta, -$linea['cantidad'], $usuario, null, $venta);
            }

            $segmentosVenta = end($deudas)['segmentos'];

            foreach ($segmentosVenta as $i => $segmento) {
                $esEfectivo = $segmento['metodo'] === MetodoPago::Efectivo;
                $ultimoEfectivo = $esEfectivo && $i === array_key_last($segmentosVenta);
                PagoVenta::query()->create([
                    'venta_id' => $venta->id,
                    'metodo' => $segmento['metodo'],
                    'monto' => $segmento['monto'],
                    'referencia' => $segmento['referencia'],
                    'recibido' => $ultimoEfectivo ? $recibido : null,
                    'cambio' => $ultimoEfectivo ? $cambio : '0.00',
                ]);
            }

            activity('caja')->performedOn($venta)->causedBy($usuario)->event('venta_registrada')
                ->withProperties(['folio' => $venta->folio, 'total' => $totalVenta, 'turno_id' => $turno->id])
                ->log(sprintf('Registró la venta %s por %s', $venta->folio, $totalVenta));
        }

        // Colegiaturas y otros cargos: un pago de finanzas por método aplicado.
        foreach ($deudas as $deuda) {
            if ($deuda['tipo'] !== 'cargo') {
                continue;
            }

            /** @var Cargo $cargo */
            $cargo = $deuda['cargo'];

            foreach ($deuda['segmentos'] as $i => $segmento) {
                $pago = $this->registrarPago->ejecutar(
                    alumno: $cargo->alumno,
                    monto: $segmento['monto'],
                    metodo: $segmento['metodo'],
                    claveIdempotencia: Uuid::uuid5(Uuid::NAMESPACE_URL, sprintf('aulora-caja:%s:%d:%d', $datos['clave'], $cargo->id, $i))->toString(),
                    pagadoEn: now(),
                    referencia: $segmento['referencia'],
                    aplicaciones: [$cargo->id => $segmento['monto']],
                    registradoPor: $usuario,
                );

                CobroCaja::query()->create([
                    'turno_caja_id' => $turno->id,
                    'pago_id' => $pago->id,
                    'cargo_id' => $cargo->id,
                    'clave_operacion' => $datos['clave'],
                ]);
            }

            FichaPago::query()->where('cargo_id', $cargo->id)->whereNull('usada_en')->update(['usada_en' => now()]);

            activity('caja')->performedOn($cargo)->causedBy($usuario)->event('colegiatura_cobrada')
                ->withProperties(['cargo_id' => $cargo->id, 'monto' => $deuda['pendiente_original'], 'turno_id' => $turno->id])
                ->log(sprintf('Cobró en caja «%s»', $cargo->descripcion));
        }
    }

    /**
     * @param  list<array{producto_id: int, cantidad: int, descuento?: mixed}>  $productos
     * @return Collection<int, array{producto: Producto, cantidad: int, descuento: string, importe: string}>
     */
    private function lineasProductos(array $productos): Collection
    {
        if ($productos === []) {
            return collect();
        }

        // Agrupa renglones repetidos del mismo producto.
        $agrupados = [];

        foreach ($productos as $p) {
            $id = (int) $p['producto_id'];
            $agrupados[$id] ??= ['cantidad' => 0, 'descuento' => '0.00'];
            $agrupados[$id]['cantidad'] += (int) $p['cantidad'];
            $agrupados[$id]['descuento'] = bcadd($agrupados[$id]['descuento'], $this->dinero($p['descuento'] ?? 0), 2);
        }

        $modelos = Producto::query()->whereIn('id', array_keys($agrupados))->orderBy('id')->lockForUpdate()->get()->keyBy('id');
        $lineas = collect();

        foreach ($agrupados as $id => $datos) {
            $producto = $modelos->get($id);

            if ($producto === null || ! $producto->activo) {
                throw ValidationException::withMessages(['productos' => 'Uno de los productos ya no está disponible. Quítalo del ticket.']);
            }

            if ($producto->controla_inventario && $producto->existencia < $datos['cantidad']) {
                throw ValidationException::withMessages([
                    'productos' => sprintf('Sin existencia suficiente de «%s»: hay %d y se piden %d.', $producto->nombre, $producto->existencia, $datos['cantidad']),
                ]);
            }

            $bruto = bcmul((string) $producto->precio, (string) $datos['cantidad'], 2);

            if (bccomp($datos['descuento'], $bruto, 2) > 0) {
                throw ValidationException::withMessages(['productos' => sprintf('El descuento de «%s» excede su importe.', $producto->nombre)]);
            }

            $lineas->push([
                'producto' => $producto,
                'cantidad' => $datos['cantidad'],
                'descuento' => $datos['descuento'],
                'importe' => bcsub($bruto, $datos['descuento'], 2),
            ]);
        }

        return $lineas;
    }

    /**
     * @param  list<int>  $ids
     * @return Collection<int, Cargo>
     */
    private function cargos(array $ids): Collection
    {
        $ids = array_values(array_unique(array_map('intval', $ids)));

        if ($ids === []) {
            return collect();
        }

        $cargos = Cargo::query()->with('alumno')->whereIn('id', $ids)->orderBy('id')->lockForUpdate()->get();

        if ($cargos->count() !== count($ids)) {
            throw ValidationException::withMessages(['cargos' => 'Una de las colegiaturas no existe en tu institución.']);
        }

        foreach ($cargos as $cargo) {
            $conSaldo = in_array($cargo->estado, [EstadoCargo::Pendiente, EstadoCargo::Parcial, EstadoCargo::Vencido], true)
                && bccomp($cargo->saldo(), '0', 2) > 0;

            if (! $conSaldo) {
                throw ValidationException::withMessages([
                    'cargos' => $cargo->estado === EstadoCargo::Cancelado
                        ? sprintf('«%s» está cancelado.', $cargo->descripcion)
                        : sprintf('«%s» ya está pagado.', $cargo->descripcion),
                ]);
            }
        }

        return $cargos;
    }

    /**
     * Valida los pagos contra el total. Devuelve los segmentos en orden de
     * aplicación (primero no efectivo), lo recibido en efectivo y el cambio.
     *
     * @param  list<array{metodo: string, monto: mixed, referencia?: string|null}>  $pagos
     * @return array{0: list<array{metodo: MetodoPago, monto: string, referencia: string|null}>, 1: string|null, 2: string}
     */
    private function pagos(array $pagos, string $total): array
    {
        $noEfectivo = [];
        $efectivo = '0.00';

        foreach ($pagos as $pago) {
            $metodo = MetodoPago::from($pago['metodo']);
            $monto = $this->dinero($pago['monto']);

            if (bccomp($monto, '0', 2) <= 0) {
                continue;
            }

            if ($metodo === MetodoPago::Efectivo) {
                $efectivo = bcadd($efectivo, $monto, 2);
            } else {
                $noEfectivo[] = ['metodo' => $metodo, 'monto' => $monto, 'referencia' => $pago['referencia'] ?? null];
            }
        }

        $sumaNoEfectivo = array_reduce($noEfectivo, fn (string $s, array $p): string => bcadd($s, $p['monto'], 2), '0.00');

        if (bccomp($sumaNoEfectivo, $total, 2) > 0) {
            throw ValidationException::withMessages(['pagos' => 'Los pagos con tarjeta o transferencia exceden el total; solo el efectivo puede dar cambio.']);
        }

        $faltaEfectivo = bcsub($total, $sumaNoEfectivo, 2);

        if (bccomp($efectivo, $faltaEfectivo, 2) < 0) {
            throw ValidationException::withMessages([
                'pagos' => sprintf('Faltan $%s para cubrir el total.', number_format((float) bcsub($faltaEfectivo, $efectivo, 2), 2)),
            ]);
        }

        $segmentos = $noEfectivo;

        if (bccomp($faltaEfectivo, '0', 2) > 0) {
            $segmentos[] = ['metodo' => MetodoPago::Efectivo, 'monto' => $faltaEfectivo, 'referencia' => null];
        }

        $recibido = bccomp($efectivo, '0', 2) > 0 ? $efectivo : null;

        return [$segmentos, $recibido, bcsub($efectivo, $faltaEfectivo, 2)];
    }

    /**
     * Reparte los pagos sobre las deudas en orden (colegiaturas y al final la venta).
     *
     * @param  list<array<string, mixed>>  $deudas
     * @param  list<array{metodo: MetodoPago, monto: string, referencia: string|null}>  $segmentos
     * @return list<array<string, mixed>>
     */
    private function repartir(array $deudas, array $segmentos): array
    {
        $d = 0;

        foreach ($deudas as $i => $deuda) {
            $deudas[$i]['pendiente_original'] = $deuda['pendiente'];
        }

        foreach ($segmentos as $segmento) {
            $restante = $segmento['monto'];

            while (bccomp($restante, '0', 2) > 0 && isset($deudas[$d])) {
                $pendiente = $deudas[$d]['pendiente'];

                if (bccomp($pendiente, '0', 2) <= 0) {
                    $d++;

                    continue;
                }

                $aplica = bccomp($restante, $pendiente, 2) >= 0 ? $pendiente : $restante;
                $deudas[$d]['segmentos'][] = ['metodo' => $segmento['metodo'], 'monto' => $aplica, 'referencia' => $segmento['referencia']];
                $deudas[$d]['pendiente'] = bcsub($pendiente, $aplica, 2);
                $restante = bcsub($restante, $aplica, 2);
            }
        }

        return $deudas;
    }

    private function siguienteFolio(): string
    {
        $ultimo = Venta::query()->where('folio', 'like', 'V-%')->max('folio');
        $numero = $ultimo ? (int) substr((string) $ultimo, 2) : 0;

        return sprintf('V-%06d', $numero + 1);
    }

    private function dinero(mixed $valor): string
    {
        $texto = is_numeric($valor) ? (string) $valor : '0';

        return bcadd($texto, '0', 2);
    }
}
