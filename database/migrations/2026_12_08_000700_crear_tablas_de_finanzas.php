<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Finanzas escolares: conceptos de cobro, becas, cargos al alumno y pagos.
 * Un pago se aplica a uno o varios cargos (aplicaciones_pago). Los pagos no
 * se borran: se cancelan con motivo y quedan en bitácora.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('conceptos_cobro', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->string('nombre', 120);
            $table->string('tipo', 20); // colegiatura, inscripcion, material, otro
            $table->decimal('monto', 12, 2);
            $table->boolean('recurrente')->default(false);
            $table->decimal('recargo_porcentaje', 5, 2)->default(0);
            $table->unsignedTinyInteger('dia_vencimiento')->nullable();
            $table->boolean('activo')->default(true);
            $table->timestamps();

            $table->unique(['institucion_id', 'nombre']);
        });

        Schema::create('becas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->foreignId('alumno_id')->constrained('alumnos')->cascadeOnDelete();
            $table->foreignId('ciclo_escolar_id')->constrained('ciclos_escolares')->cascadeOnDelete();
            $table->string('tipo', 30); // academica, deportiva, hermanos, convenio, socioeconomica
            $table->decimal('porcentaje', 5, 2);
            $table->string('observaciones', 300)->nullable();
            $table->boolean('activa')->default(true);
            $table->timestamps();
        });

        Schema::create('cargos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->foreignId('alumno_id')->constrained('alumnos')->cascadeOnDelete();
            $table->foreignId('concepto_cobro_id')->constrained('conceptos_cobro')->restrictOnDelete();
            $table->foreignId('ciclo_escolar_id')->nullable()->constrained('ciclos_escolares')->nullOnDelete();
            $table->string('descripcion', 160);
            $table->string('periodo', 7)->nullable(); // AAAA-MM para colegiaturas
            $table->decimal('monto', 12, 2);
            $table->decimal('descuento', 12, 2)->default(0);
            $table->decimal('recargo', 12, 2)->default(0);
            $table->decimal('pagado', 12, 2)->default(0);
            $table->date('vence_en');
            $table->string('estado', 20)->default('pendiente')->index();
            $table->timestamp('cancelado_en')->nullable();
            $table->string('motivo_cancelacion', 300)->nullable();
            $table->timestamps();

            // Una colegiatura por alumno, concepto y mes: evita cargos duplicados.
            $table->unique(['alumno_id', 'concepto_cobro_id', 'periodo']);
            $table->index(['institucion_id', 'vence_en']);
        });

        Schema::create('pagos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->foreignId('alumno_id')->constrained('alumnos')->restrictOnDelete();
            $table->string('folio', 30);
            $table->decimal('monto', 12, 2);
            $table->string('metodo', 20); // efectivo, transferencia, tarjeta, deposito
            $table->string('referencia', 100)->nullable();
            $table->dateTime('pagado_en');
            // Protección contra doble envío del mismo formulario.
            $table->uuid('clave_idempotencia')->unique();
            $table->foreignId('registrado_por')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('cancelado_en')->nullable();
            $table->string('motivo_cancelacion', 300)->nullable();
            $table->foreignId('cancelado_por')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['institucion_id', 'folio']);
            $table->index(['institucion_id', 'pagado_en']);
        });

        Schema::create('aplicaciones_pago', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pago_id')->constrained('pagos')->cascadeOnDelete();
            $table->foreignId('cargo_id')->constrained('cargos')->cascadeOnDelete();
            $table->decimal('monto', 12, 2);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('aplicaciones_pago');
        Schema::dropIfExists('pagos');
        Schema::dropIfExists('cargos');
        Schema::dropIfExists('becas');
        Schema::dropIfExists('conceptos_cobro');
    }
};
