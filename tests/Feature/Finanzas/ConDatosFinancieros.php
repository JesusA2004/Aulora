<?php

namespace Tests\Feature\Finanzas;

use App\Enums\EstadoCargo;
use App\Enums\EstadoInscripcion;
use App\Enums\TipoConcepto;
use App\Enums\TipoInscripcion;
use App\Models\Alumno;
use App\Models\Cargo;
use App\Models\CicloEscolar;
use App\Models\ConceptoCobro;
use App\Models\Grupo;
use App\Models\Inscripcion;
use App\Models\Institucion;
use App\Models\User;
use Illuminate\Support\Str;

/**
 * Datos financieros mínimos para pruebas. Usar dentro de enInstitucion().
 */
trait ConDatosFinancieros
{
    protected function cicloActual(): CicloEscolar
    {
        return CicloEscolar::actual() ?? CicloEscolar::factory()->create([
            'inicia_en' => now()->subMonths(3)->startOfMonth()->toDateString(),
            'termina_en' => now()->addMonths(7)->endOfMonth()->toDateString(),
            'actual' => true,
        ]);
    }

    /**
     * @param  array<string, mixed>  $atributos
     */
    protected function concepto(array $atributos = []): ConceptoCobro
    {
        return ConceptoCobro::query()->create([
            'nombre' => 'Colegiatura '.Str::random(5),
            'tipo' => TipoConcepto::Colegiatura,
            'monto' => '1000.00',
            'recurrente' => true,
            'recargo_porcentaje' => '10.00',
            'dia_vencimiento' => 10,
            ...$atributos,
        ]);
    }

    protected function alumnoInscrito(?Grupo $grupo = null): Alumno
    {
        $ciclo = $this->cicloActual();
        $grupo ??= Grupo::factory()->create(['ciclo_escolar_id' => $ciclo->id]);
        $alumno = Alumno::factory()->create(['plantel_id' => $grupo->plantel_id]);

        Inscripcion::query()->create([
            'alumno_id' => $alumno->id,
            'ciclo_escolar_id' => $ciclo->id,
            'grupo_id' => $grupo->id,
            'tipo' => TipoInscripcion::NuevoIngreso,
            'estado' => EstadoInscripcion::Activa,
            'fecha' => now()->subMonths(3)->toDateString(),
        ]);

        return $alumno;
    }

    /**
     * @param  array<string, mixed>  $atributos
     */
    protected function cargo(Alumno $alumno, ConceptoCobro $concepto, string $monto, string $vence, array $atributos = []): Cargo
    {
        return Cargo::query()->create([
            'alumno_id' => $alumno->id,
            'concepto_cobro_id' => $concepto->id,
            'ciclo_escolar_id' => $this->cicloActual()->id,
            'descripcion' => 'Cargo '.Str::random(4),
            'monto' => $monto,
            'vence_en' => $vence,
            'estado' => now()->startOfDay()->gt($vence) ? EstadoCargo::Vencido : EstadoCargo::Pendiente,
            ...$atributos,
        ]);
    }

    /**
     * Escenario estándar: institución con usuario del rol, un alumno inscrito
     * y dos cargos de $1,000 (uno vencido hace 40 días y otro por vencer).
     *
     * @return array{0: Institucion, 1: User, 2: Alumno, 3: Cargo, 4: Cargo}
     */
    protected function escenario(string $rol = 'Dirección'): array
    {
        [$institucion, $usuario] = $this->institucionConUsuario($rol);

        [$alumno, $viejo, $nuevo] = $this->enInstitucion($institucion, function (): array {
            $concepto = $this->concepto();
            $alumno = $this->alumnoInscrito();

            return [
                $alumno,
                $this->cargo($alumno, $concepto, '1000.00', now()->subDays(40)->toDateString()),
                $this->cargo($alumno, $concepto, '1000.00', now()->addDays(10)->toDateString()),
            ];
        });

        return [$institucion, $usuario->refresh(), $alumno, $viejo, $nuevo];
    }

    protected function usuarioCon(Institucion $institucion, string $rol): User
    {
        return $this->enInstitucion($institucion, function () use ($institucion, $rol): User {
            $usuario = User::factory()->create(['institucion_id' => $institucion->id]);
            $usuario->assignRole($rol);

            return $usuario->refresh();
        });
    }
}
