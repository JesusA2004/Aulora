<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Último día cubierto por los pagos de suscripción (informativo: no suspende).
        Schema::table('instituciones', function (Blueprint $table) {
            $table->date('vigente_hasta')->nullable()->after('prueba_hasta')->index();
        });

        // Pagos manuales de la suscripción a la plataforma (efectivo, transferencia…).
        // Nunca se borran: se cancelan con motivo.
        Schema::create('pagos_suscripcion', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->decimal('monto', 12, 2);
            $table->string('metodo', 20);
            $table->date('fecha_pago');
            $table->unsignedTinyInteger('meses');
            $table->date('periodo_inicio');
            $table->date('periodo_fin');
            $table->string('referencia', 120)->nullable();
            $table->text('notas')->nullable();
            $table->foreignId('registrado_por')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('cancelado_en')->nullable();
            $table->foreignId('cancelado_por')->nullable()->constrained('users')->nullOnDelete();
            $table->string('motivo_cancelacion', 300)->nullable();
            $table->timestamps();

            $table->index(['institucion_id', 'cancelado_en']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pagos_suscripcion');

        Schema::table('instituciones', function (Blueprint $table) {
            $table->dropColumn('vigente_hasta');
        });
    }
};
