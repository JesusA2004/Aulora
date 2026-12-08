<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Definiciones de reportes configurables: nunca guardan datos, solo la definición.
        Schema::create('reportes_guardados', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('nombre', 120);
            $table->string('fuente', 40);
            $table->json('definicion');
            $table->boolean('compartido')->default(false);
            $table->timestamps();

            $table->unique(['user_id', 'nombre']);
        });

        // Prospectos comerciales que piden demostración desde la página pública.
        Schema::create('solicitudes_demo', function (Blueprint $table) {
            $table->id();
            $table->string('nombre', 120);
            $table->string('correo', 160);
            $table->string('telefono', 20)->nullable();
            $table->string('institucion', 160);
            $table->string('cargo', 80)->nullable();
            $table->string('numero_alumnos', 20)->nullable();
            $table->text('mensaje')->nullable();
            $table->string('estado', 20)->default('nueva')->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('solicitudes_demo');
        Schema::dropIfExists('reportes_guardados');
    }
};
