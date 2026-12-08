<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Nivel plataforma: planes comerciales e instituciones (tenants).
 * Todo dato institucional cuelga de `instituciones.id`.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('planes', function (Blueprint $table) {
            $table->id();
            $table->string('clave', 40)->unique();
            $table->string('nombre', 80);
            $table->text('descripcion')->nullable();
            // Precio configurable desde la administración global; null = a cotizar.
            $table->decimal('precio_mensual', 12, 2)->nullable();
            $table->unsignedInteger('limite_alumnos')->nullable();
            $table->unsignedInteger('limite_usuarios')->nullable();
            $table->unsignedInteger('limite_planteles')->nullable();
            $table->json('modulos');
            $table->boolean('activo')->default(true);
            $table->unsignedSmallInteger('orden')->default(0);
            $table->timestamps();
        });

        Schema::create('instituciones', function (Blueprint $table) {
            $table->id();
            $table->foreignId('plan_id')->nullable()->constrained('planes')->nullOnDelete();
            $table->string('nombre', 160);
            $table->string('nombre_corto', 60);
            $table->string('slug', 80)->unique();
            $table->string('razon_social', 200)->nullable();
            $table->string('rfc', 13)->nullable();
            $table->string('correo_contacto', 160)->nullable();
            $table->string('telefono', 20)->nullable();
            $table->string('dominio', 160)->nullable()->unique();
            $table->string('estado', 20)->default('prueba')->index();
            $table->date('prueba_hasta')->nullable();
            $table->string('color_primario', 7)->default('#193F35');
            $table->string('color_acento', 7)->default('#D7A76B');
            $table->string('logo_path')->nullable();
            // Límites propios: si son null se toman los del plan.
            $table->unsignedInteger('limite_alumnos')->nullable();
            $table->unsignedInteger('limite_usuarios')->nullable();
            $table->unsignedInteger('limite_planteles')->nullable();
            $table->json('modulos')->nullable();
            $table->timestamp('suspendida_en')->nullable();
            $table->string('motivo_suspension', 300)->nullable();
            $table->timestamps();
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('instituciones');
        Schema::dropIfExists('planes');
    }
};
