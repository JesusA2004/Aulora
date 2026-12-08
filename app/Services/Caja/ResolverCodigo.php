<?php

namespace App\Services\Caja;

use App\Models\FichaPago;
use App\Models\Producto;
use Illuminate\Support\Str;

/**
 * Traduce lo que lee el escáner (cámara o lector USB) a un producto o a una
 * colegiatura. Acepta `AUL:P:{codigo}`, `AUL:F:{token}` y el código de
 * barras impreso del proveedor (o el SKU) tal cual.
 */
class ResolverCodigo
{
    public function __construct(private readonly DatosCargo $datosCargo) {}

    /**
     * @return array{tipo: 'producto', producto: array<string, mixed>}|array{tipo: 'colegiatura', cargo: array<string, mixed>}|null
     */
    public function resolver(string $leido): ?array
    {
        $codigo = trim($leido);

        if ($codigo === '' || mb_strlen($codigo) > 120) {
            return null;
        }

        if (Str::startsWith(Str::upper($codigo), FichaPago::PREFIJO_QR)) {
            $token = Str::lower(substr($codigo, strlen(FichaPago::PREFIJO_QR)));
            $ficha = FichaPago::query()->with('cargo')->where('token', $token)->first();

            return $ficha?->cargo ? ['tipo' => 'colegiatura', 'cargo' => $this->datosCargo->de($ficha->cargo)] : null;
        }

        if (Str::startsWith(Str::upper($codigo), Producto::PREFIJO_QR)) {
            $codigo = substr($codigo, strlen(Producto::PREFIJO_QR));
        }

        $producto = Producto::query()->with('categoria')
            ->where('activo', true)
            ->where(fn ($q) => $q->where('codigo', $codigo)->orWhere('sku', $codigo))
            ->first();

        return $producto ? ['tipo' => 'producto', 'producto' => self::producto($producto)] : null;
    }

    /**
     * @return array<string, mixed>
     */
    public static function producto(Producto $producto): array
    {
        return [
            'id' => $producto->id,
            'nombre' => $producto->nombre,
            'codigo' => $producto->codigo,
            'sku' => $producto->sku,
            'precio' => (string) $producto->precio,
            'existencia' => $producto->existencia,
            'controla_inventario' => $producto->controla_inventario,
            'categoria' => $producto->categoria?->nombre,
        ];
    }
}
