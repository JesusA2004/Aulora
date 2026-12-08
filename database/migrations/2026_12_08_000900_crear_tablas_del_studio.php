<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Studio del sitio comercial (nivel plataforma, sin institucion_id).
     */
    public function up(): void
    {
        Schema::create('paginas_sitio', function (Blueprint $table) {
            $table->id();
            $table->string('titulo', 120);
            $table->string('slug', 80)->unique();
            $table->boolean('es_inicio')->default(false)->index();
            $table->string('descripcion_seo', 300)->nullable();
            $table->string('imagen_social', 500)->nullable();
            $table->json('bloques_borrador');
            $table->json('bloques_publicados')->nullable();
            $table->string('estado', 20)->default('borrador')->index();
            $table->timestamp('publicada_en')->nullable();
            $table->unsignedInteger('orden')->default(0);
            $table->boolean('en_menu')->default(false);
            $table->foreignId('actualizado_por')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        // Historial de publicaciones (y respaldos antes de restaurar).
        Schema::create('versiones_pagina_sitio', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pagina_id')->constrained('paginas_sitio')->cascadeOnDelete();
            $table->json('bloques');
            $table->string('nota', 160)->nullable();
            $table->foreignId('creado_por')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        // Biblioteca de imágenes del sitio (disco public, carpeta sitio/).
        Schema::create('medios_sitio', function (Blueprint $table) {
            $table->id();
            $table->string('ruta', 255)->unique();
            $table->string('nombre', 160);
            $table->string('mime', 60);
            $table->unsignedInteger('ancho')->nullable();
            $table->unsignedInteger('alto')->nullable();
            $table->unsignedInteger('tamano')->default(0);
            $table->string('alt', 200)->nullable();
            $table->foreignId('subido_por')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('medios_sitio');
        Schema::dropIfExists('versiones_pagina_sitio');
        Schema::dropIfExists('paginas_sitio');
    }
};
