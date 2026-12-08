<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Inventario (productos y kardex) y punto de venta (turnos, ventas, pagos
 * mixtos, cobros de colegiatura en caja y fichas de pago con QR).
 *
 * Las ventas y los movimientos no se borran: se cancelan con motivo y el
 * inventario regresa con un movimiento de devolución.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('categorias_producto', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->string('nombre', 80);
            $table->unsignedSmallInteger('orden')->default(0);
            $table->timestamps();

            $table->unique(['institucion_id', 'nombre']);
        });

        Schema::create('productos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->foreignId('categoria_producto_id')->nullable()->constrained('categorias_producto')->nullOnDelete();
            $table->string('nombre', 140);
            $table->string('sku', 40)->nullable();
            // Código que se escanea: el QR propio (AUL:P:{codigo}) o el código de barras del proveedor.
            $table->string('codigo', 64);
            $table->string('descripcion', 500)->nullable();
            $table->decimal('precio', 12, 2);
            $table->decimal('costo', 12, 2)->nullable();
            $table->integer('existencia')->default(0);
            $table->unsignedInteger('existencia_minima')->default(0);
            $table->boolean('controla_inventario')->default(true);
            $table->boolean('activo')->default(true);
            $table->string('imagen_path')->nullable();
            $table->timestamps();

            $table->unique(['institucion_id', 'codigo']);
            $table->unique(['institucion_id', 'sku']);
            $table->index(['institucion_id', 'activo', 'nombre']);
        });

        Schema::create('turnos_caja', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->restrictOnDelete();
            $table->dateTime('abierto_en');
            $table->decimal('fondo_inicial', 12, 2)->default(0);
            $table->dateTime('cerrado_en')->nullable();
            $table->foreignId('cerrado_por')->nullable()->constrained('users')->nullOnDelete();
            $table->decimal('efectivo_contado', 12, 2)->nullable();
            $table->json('esperado_por_metodo')->nullable();
            $table->decimal('diferencia', 12, 2)->nullable();
            $table->string('notas', 500)->nullable();
            $table->string('estado', 12)->default('abierto');
            $table->timestamps();

            $table->index(['institucion_id', 'user_id', 'estado']);
            $table->index(['institucion_id', 'abierto_en']);
        });

        Schema::create('ventas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->foreignId('turno_caja_id')->constrained('turnos_caja')->restrictOnDelete();
            $table->string('folio', 20);
            $table->foreignId('alumno_id')->nullable()->constrained('alumnos')->nullOnDelete();
            $table->string('cliente_nombre', 120)->nullable();
            $table->decimal('subtotal', 12, 2);
            $table->decimal('descuento', 12, 2)->default(0);
            $table->decimal('total', 12, 2);
            $table->string('estado', 12)->default('completada');
            // UUID del ticket generado en el cliente: protege contra doble envío.
            $table->uuid('clave_idempotencia')->unique();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('vendida_en');
            $table->dateTime('cancelada_en')->nullable();
            $table->foreignId('cancelada_por')->nullable()->constrained('users')->nullOnDelete();
            $table->string('motivo_cancelacion', 300)->nullable();
            $table->timestamps();

            $table->unique(['institucion_id', 'folio']);
            $table->index(['institucion_id', 'vendida_en']);
        });

        Schema::create('detalles_venta', function (Blueprint $table) {
            $table->id();
            $table->foreignId('venta_id')->constrained('ventas')->cascadeOnDelete();
            $table->foreignId('producto_id')->nullable()->constrained('productos')->nullOnDelete();
            $table->string('descripcion', 160);
            $table->unsignedInteger('cantidad');
            $table->decimal('precio_unitario', 12, 2);
            $table->decimal('descuento', 12, 2)->default(0);
            $table->decimal('importe', 12, 2);
            $table->timestamps();
        });

        Schema::create('pagos_venta', function (Blueprint $table) {
            $table->id();
            $table->foreignId('venta_id')->constrained('ventas')->cascadeOnDelete();
            $table->string('metodo', 20);
            $table->decimal('monto', 12, 2);
            $table->string('referencia', 100)->nullable();
            $table->decimal('recibido', 12, 2)->nullable();
            $table->decimal('cambio', 12, 2)->default(0);
            $table->timestamps();
        });

        Schema::create('movimientos_inventario', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->foreignId('producto_id')->constrained('productos')->cascadeOnDelete();
            $table->string('tipo', 20); // entrada, salida_venta, ajuste, devolucion
            $table->integer('cantidad'); // con signo: + entra, - sale
            $table->integer('existencia_resultante');
            $table->decimal('costo_unitario', 12, 2)->nullable();
            $table->foreignId('venta_id')->nullable()->constrained('ventas')->nullOnDelete();
            $table->string('motivo', 300)->nullable();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['institucion_id', 'producto_id', 'id']);
        });

        // Cobros de colegiatura hechos en caja: ligan el pago (finanzas) al turno.
        Schema::create('cobros_caja', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->foreignId('turno_caja_id')->constrained('turnos_caja')->restrictOnDelete();
            $table->foreignId('pago_id')->unique()->constrained('pagos')->cascadeOnDelete();
            $table->foreignId('cargo_id')->nullable()->constrained('cargos')->nullOnDelete();
            // Mismo UUID que el ticket: un solo comprobante para venta y colegiaturas.
            $table->uuid('clave_operacion')->index();
            $table->timestamps();
        });

        // Ficha de pago impresa: el QR lleva AUL:F:{token}; nunca ids ni datos personales.
        Schema::create('fichas_pago', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->foreignId('cargo_id')->unique()->constrained('cargos')->cascadeOnDelete();
            $table->string('token', 48)->unique();
            $table->dateTime('emitida_en');
            $table->dateTime('usada_en')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('fichas_pago');
        Schema::dropIfExists('cobros_caja');
        Schema::dropIfExists('movimientos_inventario');
        Schema::dropIfExists('pagos_venta');
        Schema::dropIfExists('detalles_venta');
        Schema::dropIfExists('ventas');
        Schema::dropIfExists('turnos_caja');
        Schema::dropIfExists('productos');
        Schema::dropIfExists('categorias_producto');
    }
};
