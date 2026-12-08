<?php

namespace Tests\Feature\Caja;

use App\Enums\EstadoCargo;
use App\Enums\EstadoInscripcion;
use App\Enums\TipoConcepto;
use App\Enums\TipoInscripcion;
use App\Models\Alumno;
use App\Models\Cargo;
use App\Models\ConceptoCobro;
use App\Models\Grupo;
use App\Models\Inscripcion;
use App\Models\Institucion;
use App\Models\Producto;
use App\Services\Pdf\GeneradorPdf;
use Illuminate\Support\Str;
use Mockery;

/**
 * Datos de prueba de inventario y caja. Requiere ConInstitucion.
 */
trait DatosDeCaja
{
    protected function setUpDatosDeCaja(): void
    {
        $this->withoutVite();
    }

    /**
     * @param  array<string, mixed>  $atributos
     */
    protected function producto(Institucion $institucion, array $atributos = []): Producto
    {
        return $this->enInstitucion($institucion, fn (): Producto => Producto::query()->create([
            'nombre' => 'Playera deportiva talla 8',
            'codigo' => 'P'.Str::upper(Str::random(6)),
            'precio' => '250.00',
            'existencia' => 10,
            'existencia_minima' => 2,
            'controla_inventario' => true,
            'activo' => true,
            ...$atributos,
        ]));
    }

    /**
     * Colegiatura de un alumno inscrito en un grupo.
     *
     * @param  array<string, mixed>  $atributos
     */
    protected function colegiatura(Institucion $institucion, array $atributos = []): Cargo
    {
        return $this->enInstitucion($institucion, function () use ($atributos): Cargo {
            $grupo = Grupo::factory()->create(['nombre' => 'B']);
            $alumno = Alumno::factory()->create(['plantel_id' => $grupo->plantel_id]);
            Inscripcion::query()->create([
                'alumno_id' => $alumno->id,
                'ciclo_escolar_id' => $grupo->ciclo_escolar_id,
                'grupo_id' => $grupo->id,
                'tipo' => TipoInscripcion::NuevoIngreso,
                'estado' => EstadoInscripcion::Activa,
                'fecha' => now()->subMonths(3)->toDateString(),
            ]);
            $concepto = ConceptoCobro::query()->firstOrCreate(['nombre' => 'Colegiatura'], [
                'tipo' => TipoConcepto::Colegiatura, 'monto' => '3200.00', 'recurrente' => true, 'recargo_porcentaje' => '10', 'dia_vencimiento' => 10, 'activo' => true,
            ]);

            return Cargo::query()->create([
                'alumno_id' => $alumno->id,
                'concepto_cobro_id' => $concepto->id,
                'ciclo_escolar_id' => $grupo->ciclo_escolar_id,
                'descripcion' => 'Colegiatura marzo 2026',
                'periodo' => '2026-03',
                'monto' => '3200.00',
                'descuento' => '320.00',
                'recargo' => '0.00',
                'pagado' => '0.00',
                'vence_en' => now()->addDays(10)->toDateString(),
                'estado' => EstadoCargo::Pendiente,
                ...$atributos,
            ]);
        });
    }

    protected function simularPdf(): void
    {
        $this->instance(GeneradorPdf::class, Mockery::mock(GeneradorPdf::class, function ($mock): void {
            $mock->shouldReceive('desdeVista')->andReturnUsing(function (string $vista, array $datos): string {
                view($vista, $datos)->render(); // La vista debe compilar con datos reales.

                return '%PDF-1.4 prueba';
            });
        }));
    }
}
