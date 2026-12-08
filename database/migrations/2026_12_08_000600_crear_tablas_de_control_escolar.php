<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Control escolar: alumnos, tutores e inscripciones (altas, bajas y reinscripciones).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('alumnos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->foreignId('plantel_id')->constrained('planteles')->restrictOnDelete();
            $table->string('matricula', 30);
            $table->string('nombre', 100);
            $table->string('apellido_paterno', 80);
            $table->string('apellido_materno', 80)->nullable();
            $table->string('curp', 18)->nullable();
            $table->date('fecha_nacimiento')->nullable();
            $table->string('sexo', 10)->nullable();
            $table->string('estatus', 20)->default('activo')->index();
            $table->date('fecha_ingreso')->nullable();
            $table->date('fecha_baja')->nullable();
            $table->string('motivo_baja', 300)->nullable();
            $table->string('tipo_sangre', 5)->nullable();
            $table->text('alergias')->nullable();
            $table->text('notas')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['institucion_id', 'matricula']);
            $table->unique(['institucion_id', 'curp']);
            $table->index(['institucion_id', 'apellido_paterno']);
        });

        Schema::create('tutores', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->string('nombre', 100);
            $table->string('apellidos', 160)->nullable();
            $table->string('telefono', 20)->nullable();
            $table->string('correo', 160)->nullable();
            $table->string('ocupacion', 100)->nullable();
            $table->string('rfc', 13)->nullable();
            $table->timestamps();
        });

        Schema::create('alumno_tutor', function (Blueprint $table) {
            $table->id();
            $table->foreignId('alumno_id')->constrained('alumnos')->cascadeOnDelete();
            $table->foreignId('tutor_id')->constrained('tutores')->cascadeOnDelete();
            $table->string('parentesco', 30);
            $table->boolean('responsable_pago')->default(false);
            $table->boolean('contacto_emergencia')->default(false);
            $table->timestamps();

            $table->unique(['alumno_id', 'tutor_id']);
        });

        Schema::create('inscripciones', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->foreignId('alumno_id')->constrained('alumnos')->cascadeOnDelete();
            $table->foreignId('ciclo_escolar_id')->constrained('ciclos_escolares')->cascadeOnDelete();
            $table->foreignId('grupo_id')->constrained('grupos')->restrictOnDelete();
            $table->string('tipo', 20)->default('nuevo_ingreso');
            $table->string('estado', 20)->default('activa')->index();
            $table->date('fecha');
            $table->date('fecha_baja')->nullable();
            $table->string('motivo_baja', 300)->nullable();
            $table->foreignId('registrada_por')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['alumno_id', 'ciclo_escolar_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('inscripciones');
        Schema::dropIfExists('alumno_tutor');
        Schema::dropIfExists('tutores');
        Schema::dropIfExists('alumnos');
    }
};
