<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Personal de la institución, expedientes digitales (documentos de alumnos y
 * personal, capturados con cámara o archivo) y consentimientos firmados para
 * el tratamiento de datos personales (LFPDPPP).
 *
 * Los archivos viven en el disco privado bajo instituciones/{id}/…; nunca en
 * el disco público.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('empleados', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->foreignId('plantel_id')->nullable()->constrained('planteles')->nullOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('numero_empleado', 30);
            $table->string('nombre', 100);
            $table->string('apellido_paterno', 80);
            $table->string('apellido_materno', 80)->nullable();
            $table->string('tipo', 20); // docente, administrativo, directivo, apoyo
            $table->string('puesto', 120)->nullable();
            $table->string('curp', 18)->nullable();
            $table->string('rfc', 13)->nullable();
            $table->string('nss', 11)->nullable();
            $table->string('correo', 160)->nullable();
            $table->string('telefono', 20)->nullable();
            $table->date('fecha_ingreso')->nullable();
            $table->date('fecha_baja')->nullable();
            $table->string('estatus', 20)->default('activo')->index();
            $table->text('notas')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['institucion_id', 'numero_empleado']);
        });

        // Catálogo configurable por institución: qué documentos pide a alumnos y a personal.
        Schema::create('tipos_documento', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->string('aplica_a', 20); // alumno, empleado
            $table->string('nombre', 120);
            $table->string('descripcion', 300)->nullable();
            $table->boolean('obligatorio')->default(false);
            $table->boolean('requiere_vigencia')->default(false);
            $table->boolean('activo')->default(true);
            $table->unsignedSmallInteger('orden')->default(0);
            $table->timestamps();

            $table->unique(['institucion_id', 'aplica_a', 'nombre']);
        });

        Schema::create('documentos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->morphs('documentable');
            $table->foreignId('tipo_documento_id')->nullable()->constrained('tipos_documento')->nullOnDelete();
            $table->string('nombre', 160);
            $table->string('ruta');
            $table->string('mime', 100);
            $table->unsignedBigInteger('tamano');
            $table->string('hash', 64);
            $table->string('origen', 20)->default('archivo'); // archivo, camara
            $table->string('estado', 20)->default('pendiente')->index(); // pendiente, validado, rechazado
            $table->string('observaciones', 500)->nullable();
            $table->date('vence_en')->nullable();
            $table->foreignId('subido_por')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('revisado_por')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('revisado_en')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('avisos_privacidad', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->string('version', 20);
            $table->string('titulo', 160);
            $table->longText('contenido');
            $table->boolean('vigente')->default(false);
            $table->timestamp('publicado_en')->nullable();
            $table->timestamps();

            $table->unique(['institucion_id', 'version']);
        });

        Schema::create('consentimientos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institucion_id')->constrained('instituciones')->cascadeOnDelete();
            $table->foreignId('alumno_id')->constrained('alumnos')->cascadeOnDelete();
            $table->foreignId('tutor_id')->nullable()->constrained('tutores')->nullOnDelete();
            $table->foreignId('aviso_privacidad_id')->constrained('avisos_privacidad')->restrictOnDelete();
            $table->string('estado', 20)->default('pendiente')->index(); // pendiente, firmado, revocado, expirado
            $table->string('canal', 20); // presencial, remoto
            // Enlace para firmar desde el teléfono del tutor (se guarda solo el hash del token).
            $table->string('token_hash', 64)->nullable()->unique();
            $table->timestamp('token_expira_en')->nullable();
            $table->string('firmante_nombre', 160)->nullable();
            $table->string('firmante_parentesco', 30)->nullable();
            $table->boolean('acepta_uso_imagen')->default(false);
            $table->string('firma_ruta')->nullable();
            $table->string('documento_ruta')->nullable();
            $table->string('documento_hash', 64)->nullable();
            $table->timestamp('firmado_en')->nullable();
            $table->string('ip', 45)->nullable();
            $table->string('user_agent', 300)->nullable();
            $table->timestamp('revocado_en')->nullable();
            $table->string('motivo_revocacion', 300)->nullable();
            $table->foreignId('solicitado_por')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('consentimientos');
        Schema::dropIfExists('avisos_privacidad');
        Schema::dropIfExists('documentos');
        Schema::dropIfExists('tipos_documento');
        Schema::dropIfExists('empleados');
    }
};
