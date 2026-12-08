<?php

namespace Tests\Feature\Reportes;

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
use App\Models\ReporteGuardado;
use App\Models\User;

/**
 * Datos mínimos para probar reportes. Requiere ConInstitucion.
 */
trait ConDatosDeReportes
{
    protected function usuarioCon(Institucion $institucion, string $rol): User
    {
        return $this->enInstitucion($institucion, function () use ($institucion, $rol): User {
            $usuario = User::factory()->create(['institucion_id' => $institucion->id]);
            $usuario->assignRole($rol);

            return $usuario;
        });
    }

    /**
     * Alumnos inscritos en un grupo, con un cargo pendiente cada uno.
     *
     * @param  list<array{0: string, 1: string}>  $alumnos  [matrícula, monto del cargo]
     * @return list<Alumno>
     */
    protected function alumnosConCargos(Institucion $institucion, array $alumnos, string $nombreGrupo = 'A'): array
    {
        return $this->enInstitucion($institucion, function () use ($alumnos, $nombreGrupo): array {
            $grupo = Grupo::factory()->create(['nombre' => $nombreGrupo]);
            $grupo->cicloEscolar->update(['actual' => true]);
            $concepto = ConceptoCobro::query()->create(['nombre' => 'Colegiatura '.$nombreGrupo, 'tipo' => TipoConcepto::Colegiatura, 'monto' => '1000.00', 'recurrente' => true]);
            $creados = [];

            foreach ($alumnos as [$matricula, $monto]) {
                $alumno = Alumno::factory()->create(['plantel_id' => $grupo->plantel_id, 'matricula' => $matricula, 'curp' => 'CURP'.$matricula]);
                Inscripcion::query()->create([
                    'alumno_id' => $alumno->id,
                    'ciclo_escolar_id' => $grupo->ciclo_escolar_id,
                    'grupo_id' => $grupo->id,
                    'tipo' => TipoInscripcion::NuevoIngreso,
                    'estado' => EstadoInscripcion::Activa,
                    'fecha' => now()->subMonth()->toDateString(),
                ]);
                Cargo::query()->create([
                    'alumno_id' => $alumno->id,
                    'concepto_cobro_id' => $concepto->id,
                    'ciclo_escolar_id' => $grupo->ciclo_escolar_id,
                    'descripcion' => 'Colegiatura '.$matricula,
                    'periodo' => now()->format('Y-m'),
                    'monto' => $monto,
                    'vence_en' => now()->addDays(5)->toDateString(),
                    'estado' => EstadoCargo::Pendiente,
                ]);
                $creados[] = $alumno;
            }

            return $creados;
        });
    }

    /**
     * @param  array<string, mixed>  $extra
     * @return array<string, mixed>
     */
    protected function definicion(array $extra = []): array
    {
        return [
            'fuente' => 'alumnos',
            'columnas' => [['campo' => 'matricula', 'etiqueta' => ''], ['campo' => 'nombre_lista', 'etiqueta' => 'Alumno'], ['campo' => 'saldo', 'etiqueta' => '']],
            'filtros' => [],
            'orden' => [['campo' => 'matricula', 'direccion' => 'asc']],
            'agrupar' => null,
            'totales' => true,
            'diseno' => ['titulo' => 'Saldos de prueba'],
            ...$extra,
        ];
    }

    /**
     * @param  array<string, mixed>  $definicion
     */
    protected function guardarReporte(Institucion $institucion, User $usuario, array $definicion, bool $compartido = false, string $nombre = 'Mi reporte'): ReporteGuardado
    {
        return $this->enInstitucion($institucion, fn (): ReporteGuardado => ReporteGuardado::query()->create([
            'user_id' => $usuario->id,
            'nombre' => $nombre,
            'fuente' => $definicion['fuente'],
            'definicion' => $definicion,
            'compartido' => $compartido,
        ]));
    }
}
