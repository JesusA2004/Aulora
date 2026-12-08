<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Estructura de cada institución: planteles, ciclos escolares, grados y grupos.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('planteles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->string('nombre', 120);
            $table->string('clave_ct', 20)->nullable();
            $table->json('niveles');
            $table->string('direccion', 250)->nullable();
            $table->string('telefono', 20)->nullable();
            $table->boolean('activo')->default(true);
            $table->timestamps();

            $table->unique(['institucion_id', 'nombre']);
        });

        Schema::create('ciclos_escolares', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->string('nombre', 40);
            $table->date('inicia_en');
            $table->date('termina_en');
            $table->boolean('actual')->default(false);
            $table->timestamps();

            $table->unique(['institucion_id', 'nombre']);
        });

        Schema::create('grados', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->foreignId('plantel_id')->constrained('planteles')->cascadeOnDelete();
            $table->string('nivel', 20);
            $table->string('nombre', 40);
            $table->unsignedSmallInteger('orden')->default(0);
            $table->timestamps();

            $table->unique(['plantel_id', 'nivel', 'nombre']);
        });

        Schema::create('grupos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->foreignId('plantel_id')->constrained('planteles')->cascadeOnDelete();
            $table->foreignId('ciclo_escolar_id')->constrained('ciclos_escolares')->cascadeOnDelete();
            $table->foreignId('grado_id')->constrained('grados')->cascadeOnDelete();
            $table->string('nombre', 20);
            $table->string('turno', 20)->default('matutino');
            $table->unsignedSmallInteger('cupo')->default(30);
            $table->timestamps();

            $table->unique(['ciclo_escolar_id', 'grado_id', 'nombre']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grupos');
        Schema::dropIfExists('grados');
        Schema::dropIfExists('ciclos_escolares');
        Schema::dropIfExists('planteles');
    }
};
