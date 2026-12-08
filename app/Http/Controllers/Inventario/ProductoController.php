<?php

namespace App\Http\Controllers\Inventario;

use App\Enums\TipoMovimientoInventario;
use App\Http\Controllers\Controller;
use App\Http\Requests\Inventario\GuardarProductoRequest;
use App\Models\CategoriaProducto;
use App\Models\MovimientoInventario;
use App\Models\Producto;
use App\Models\User;
use App\Services\Inventario\GeneradorQr;
use App\Services\Inventario\Kardex;
use App\Services\Pdf\DatosMembrete;
use App\Services\Pdf\GeneradorPdf;
use App\Services\Pdf\PdfNoDisponibleException;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class ProductoController extends Controller
{
    public function index(Request $request): Response
    {
        $filtros = [
            'buscar' => trim((string) $request->query('buscar', '')),
            'categoria' => (string) $request->query('categoria', ''),
            'stock' => in_array($request->query('stock'), ['bajo', 'agotado'], true) ? (string) $request->query('stock') : '',
            'estado' => $request->query('estado') === 'inactivos' ? 'inactivos' : 'activos',
        ];

        $productos = $this->consulta($filtros)
            ->with('categoria:id,nombre')
            ->orderBy('nombre')
            ->paginate(30)
            ->withQueryString()
            ->through(fn (Producto $p): array => $this->fila($p));

        $resumen = Producto::query()->where('activo', true)->selectRaw(
            'COUNT(*) as productos,
             SUM(CASE WHEN controla_inventario = 1 AND existencia <= existencia_minima THEN 1 ELSE 0 END) as stock_bajo,
             SUM(CASE WHEN controla_inventario = 1 AND existencia <= 0 THEN 1 ELSE 0 END) as agotados,
             COALESCE(SUM(CASE WHEN controla_inventario = 1 AND existencia > 0 THEN existencia * COALESCE(costo, precio) ELSE 0 END), 0) as valor'
        )->toBase()->first();

        return Inertia::render('inventario/index', [
            'productos' => $productos,
            'filtros' => $filtros,
            'categorias' => CategoriaProducto::query()->withCount('productos')->orderBy('orden')->orderBy('nombre')->get()
                ->map(fn (CategoriaProducto $c): array => ['id' => $c->id, 'nombre' => $c->nombre, 'productos' => $c->productos_count]),
            'resumen' => [
                'productos' => (int) ($resumen->productos ?? 0),
                'stock_bajo' => (int) ($resumen->stock_bajo ?? 0),
                'agotados' => (int) ($resumen->agotados ?? 0),
                'valor' => round((float) ($resumen->valor ?? 0), 2),
            ],
        ]);
    }

    public function store(GuardarProductoRequest $request): RedirectResponse
    {
        /** @var User $usuario */
        $usuario = $request->user();
        $datos = $request->validated();
        $inicial = (int) ($datos['existencia_inicial'] ?? 0);
        unset($datos['existencia_inicial']);

        $producto = DB::transaction(function () use ($datos, $inicial, $usuario): Producto {
            $producto = Producto::query()->create([...$datos, 'codigo' => $datos['codigo'] ?? $this->codigoNuevo(), 'existencia' => 0]);

            if ($inicial > 0) {
                app(Kardex::class)->aplicar($producto, TipoMovimientoInventario::Entrada, $inicial, $usuario, 'Existencia inicial', null, $datos['costo'] ?? null);
            }

            return $producto;
        });

        activity('inventario')->performedOn($producto)->causedBy($usuario)->event('producto_creado')
            ->withProperties(['codigo' => $producto->codigo, 'precio' => (string) $producto->precio])
            ->log(sprintf('Dio de alta el producto %s', $producto->nombre));

        Inertia::flash('toast', ['type' => 'success', 'message' => sprintf('Producto «%s» guardado', $producto->nombre)]);

        return back();
    }

    public function update(GuardarProductoRequest $request, Producto $producto): RedirectResponse
    {
        $datos = $request->validated();
        $producto->fill([...$datos, 'codigo' => $datos['codigo'] ?? $producto->codigo]);
        $cambios = $producto->getDirty();
        $producto->save();

        activity('inventario')->performedOn($producto)->causedBy($request->user())->event('producto_actualizado')
            ->withProperties(['cambios' => array_keys($cambios)])
            ->log(sprintf('Actualizó el producto %s', $producto->nombre));

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Producto actualizado']);

        return back();
    }

    public function kardex(Producto $producto): JsonResponse
    {
        $movimientos = MovimientoInventario::query()
            ->with(['usuario:id,name,apellidos', 'venta:id,folio'])
            ->where('producto_id', $producto->id)
            ->orderByDesc('id')
            ->limit(200)
            ->get()
            ->map(fn (MovimientoInventario $m): array => [
                'id' => $m->id,
                'tipo' => $m->tipo->value,
                'tipo_etiqueta' => $m->tipo->etiqueta(),
                'cantidad' => $m->cantidad,
                'existencia_resultante' => $m->existencia_resultante,
                'costo_unitario' => $m->costo_unitario !== null ? (string) $m->costo_unitario : null,
                'motivo' => $m->motivo,
                'venta' => $m->venta?->folio,
                'usuario' => $m->usuario?->nombreCompleto(),
                'fecha' => $m->created_at?->toIso8601String(),
            ]);

        return response()->json(['producto' => $this->fila($producto->load('categoria')), 'movimientos' => $movimientos]);
    }

    public function entrada(Request $request, Producto $producto, Kardex $kardex): RedirectResponse
    {
        $datos = $request->validate([
            'cantidad' => ['required', 'integer', 'min:1', 'max:1000000'],
            'costo' => ['nullable', 'numeric', 'min:0', 'max:9999999', 'decimal:0,2'],
            'motivo' => ['nullable', 'string', 'max:300'],
        ], [], ['cantidad' => 'cantidad', 'costo' => 'costo unitario']);

        /** @var User $usuario */
        $usuario = $request->user();
        $kardex->entrada($producto, (int) $datos['cantidad'], $usuario, isset($datos['costo']) ? (string) $datos['costo'] : null, $datos['motivo'] ?? null);

        Inertia::flash('toast', ['type' => 'success', 'message' => sprintf('Entrada registrada: %d × %s', $datos['cantidad'], $producto->nombre)]);

        return back();
    }

    public function ajuste(Request $request, Producto $producto, Kardex $kardex): RedirectResponse
    {
        $datos = $request->validate([
            'existencia' => ['required', 'integer', 'min:0', 'max:1000000'],
            'motivo' => ['required', 'string', 'min:3', 'max:300'],
        ], ['motivo.required' => 'Indica el motivo del ajuste (conteo físico, merma, error de captura…).'], ['existencia' => 'existencia real']);

        /** @var User $usuario */
        $usuario = $request->user();
        $kardex->ajustar($producto, (int) $datos['existencia'], (string) $datos['motivo'], $usuario);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Existencia ajustada']);

        return back();
    }

    /**
     * Hoja carta con etiquetas (nombre, precio y QR) de los productos elegidos
     * o, sin selección, de los que coinciden con los filtros.
     */
    public function etiquetas(Request $request, GeneradorPdf $pdf, DatosMembrete $membrete, GeneradorQr $qr): HttpResponse|RedirectResponse
    {
        $ids = collect(explode(',', (string) $request->query('productos', '')))->map(fn ($id) => (int) $id)->filter()->unique();
        $copias = max(1, min(30, $request->integer('copias', 1)));

        $productos = ($ids->isNotEmpty()
            ? Producto::query()->whereIn('id', $ids->take(300))
            : $this->consulta([
                'buscar' => trim((string) $request->query('buscar', '')),
                'categoria' => (string) $request->query('categoria', ''),
                'stock' => (string) $request->query('stock', ''),
                'estado' => 'activos',
            ])->limit(300))
            ->with('categoria:id,nombre')->orderBy('nombre')->get();

        if ($productos->isEmpty()) {
            Inertia::flash('toast', ['type' => 'warning', 'message' => 'No hay productos para imprimir etiquetas.']);

            return back();
        }

        $etiquetas = [];

        foreach ($productos as $p) {
            $svg = $qr->svg($p->contenidoQr());

            for ($i = 0; $i < $copias; $i++) {
                $etiquetas[] = ['producto' => $p, 'qr' => $svg];
            }
        }

        try {
            $contenido = $pdf->desdeVista('pdf.etiquetas-productos', [
                ...$membrete->obtener(),
                'titulo' => 'Etiquetas de productos',
                'etiquetas' => $etiquetas,
            ], ['numerar' => false]);
        } catch (PdfNoDisponibleException $e) {
            Inertia::flash('toast', ['type' => 'error', 'message' => $e->getMessage()]);

            return back();
        }

        return response($contenido, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="etiquetas-productos.pdf"',
        ]);
    }

    /**
     * @param  array{buscar: string, categoria: string, stock: string, estado: string}  $filtros
     * @return Builder<Producto>
     */
    private function consulta(array $filtros): Builder
    {
        return Producto::query()
            ->where('activo', $filtros['estado'] !== 'inactivos')
            ->when($filtros['buscar'] !== '', function (Builder $q) use ($filtros): void {
                $texto = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\%', '\_'], $filtros['buscar']).'%';
                $q->where(fn (Builder $q) => $q->where('nombre', 'like', $texto)->orWhere('sku', 'like', $texto)->orWhere('codigo', 'like', $texto));
            })
            ->when($filtros['categoria'] === 'sin', fn (Builder $q) => $q->whereNull('categoria_producto_id'))
            ->when(ctype_digit($filtros['categoria']), fn (Builder $q) => $q->where('categoria_producto_id', (int) $filtros['categoria']))
            ->when($filtros['stock'] === 'bajo', fn (Builder $q) => $q->where('controla_inventario', true)->whereColumn('existencia', '<=', 'existencia_minima'))
            ->when($filtros['stock'] === 'agotado', fn (Builder $q) => $q->where('controla_inventario', true)->where('existencia', '<=', 0));
    }

    /**
     * @return array<string, mixed>
     */
    private function fila(Producto $p): array
    {
        return [
            'id' => $p->id,
            'nombre' => $p->nombre,
            'sku' => $p->sku,
            'codigo' => $p->codigo,
            'descripcion' => $p->descripcion,
            'categoria_producto_id' => $p->categoria_producto_id,
            'categoria' => $p->categoria?->nombre,
            'precio' => (string) $p->precio,
            'costo' => $p->costo !== null ? (string) $p->costo : null,
            'existencia' => $p->existencia,
            'existencia_minima' => $p->existencia_minima,
            'controla_inventario' => $p->controla_inventario,
            'activo' => $p->activo,
            'stock_bajo' => $p->stockBajo(),
        ];
    }

    private function codigoNuevo(): string
    {
        do {
            $codigo = 'P'.Str::upper(Str::random(7));
        } while (Producto::query()->where('codigo', $codigo)->exists());

        return $codigo;
    }
}
