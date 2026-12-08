<?php

namespace App\Services\Escolar;

use App\Enums\EstadoInscripcion;
use App\Enums\EstatusAlumno;
use App\Enums\TipoInscripcion;
use App\Models\Alumno;
use App\Models\Grupo;
use App\Models\Inscripcion;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Inscripciones, cambios de grupo y reinscripciones. Todo dentro de
 * transacciones con bloqueo del grupo para respetar el cupo.
 */
class GestionInscripciones
{
    /**
     * Inscribe (o reactiva la inscripción de) un alumno en un grupo del ciclo del grupo.
     */
    public function inscribir(Alumno $alumno, Grupo $grupo, TipoInscripcion $tipo, User $usuario, ?string $fecha = null): Inscripcion
    {
        return DB::transaction(function () use ($alumno, $grupo, $tipo, $usuario, $fecha): Inscripcion {
            $this->bloquearYValidarCupo($grupo, 1);
            $this->validarPlantel($alumno, $grupo);

            $existente = Inscripcion::query()
                ->where('alumno_id', $alumno->id)
                ->where('ciclo_escolar_id', $grupo->ciclo_escolar_id)
                ->lockForUpdate()
                ->first();

            if ($existente !== null && $existente->estado === EstadoInscripcion::Activa) {
                throw ValidationException::withMessages([
                    'alumno_id' => sprintf('%s ya está inscrito en %s este ciclo.', $alumno->nombreCompleto(), $existente->grupo->etiqueta()),
                ]);
            }

            $datos = [
                'grupo_id' => $grupo->id,
                'tipo' => $tipo,
                'estado' => EstadoInscripcion::Activa,
                'fecha' => $fecha ?? now()->toDateString(),
                'fecha_baja' => null,
                'motivo_baja' => null,
                'registrada_por' => $usuario->id,
            ];

            if ($existente !== null) {
                $existente->update($datos);
                $inscripcion = $existente;
            } else {
                $inscripcion = Inscripcion::query()->create([...$datos, 'alumno_id' => $alumno->id, 'ciclo_escolar_id' => $grupo->ciclo_escolar_id]);
            }

            if ($alumno->estatus !== EstatusAlumno::Activo) {
                $alumno->update(['estatus' => EstatusAlumno::Activo, 'fecha_baja' => null, 'motivo_baja' => null]);
            }

            activity()->performedOn($alumno)->causedBy($usuario)
                ->withProperties(['grupo_id' => $grupo->id, 'tipo' => $tipo->value])
                ->log(sprintf('Inscripción (%s) en %s', mb_strtolower($tipo->etiqueta()), $grupo->etiqueta()));

            return $inscripcion;
        });
    }

    /**
     * Mueve alumnos al grupo indicado dentro del mismo ciclo; si no tienen
     * inscripción en ese ciclo, los inscribe.
     *
     * @param  Collection<int, Alumno>  $alumnos
     * @return int Alumnos movidos.
     */
    public function cambiarGrupo(Collection $alumnos, Grupo $destino, User $usuario): int
    {
        return DB::transaction(function () use ($alumnos, $destino, $usuario): int {
            $inscripciones = Inscripcion::query()
                ->whereIn('alumno_id', $alumnos->pluck('id'))
                ->where('ciclo_escolar_id', $destino->ciclo_escolar_id)
                ->lockForUpdate()
                ->with('grupo.grado')
                ->get()
                ->keyBy('alumno_id');

            $porMover = $alumnos->filter(function (Alumno $a) use ($inscripciones, $destino): bool {
                $actual = $inscripciones->get($a->id);

                return ! ($actual !== null && $actual->estado === EstadoInscripcion::Activa && $actual->grupo_id === $destino->id);
            });

            $this->bloquearYValidarCupo($destino, $porMover->count());

            foreach ($porMover as $alumno) {
                $this->validarPlantel($alumno, $destino);
                $actual = $inscripciones->get($alumno->id);
                $origen = $actual?->estado === EstadoInscripcion::Activa ? $actual->grupo->etiqueta() : null;

                if ($actual !== null) {
                    $actual->update(['grupo_id' => $destino->id, 'estado' => EstadoInscripcion::Activa, 'fecha_baja' => null, 'motivo_baja' => null]);
                } else {
                    Inscripcion::query()->create([
                        'alumno_id' => $alumno->id,
                        'ciclo_escolar_id' => $destino->ciclo_escolar_id,
                        'grupo_id' => $destino->id,
                        'tipo' => TipoInscripcion::Reinscripcion,
                        'estado' => EstadoInscripcion::Activa,
                        'fecha' => now()->toDateString(),
                        'registrada_por' => $usuario->id,
                    ]);
                }

                if ($alumno->estatus !== EstatusAlumno::Activo) {
                    $alumno->update(['estatus' => EstatusAlumno::Activo, 'fecha_baja' => null, 'motivo_baja' => null]);
                }

                activity()->performedOn($alumno)->causedBy($usuario)
                    ->withProperties(['grupo_origen' => $actual?->grupo_id, 'grupo_destino' => $destino->id])
                    ->log($origen !== null
                        ? sprintf('Cambio de grupo: %s → %s', $origen, $destino->etiqueta())
                        : sprintf('Inscripción en %s', $destino->etiqueta()));
            }

            return $porMover->count();
        });
    }

    /**
     * Reinscribe alumnos activos de un grupo en un grupo de otro ciclo. La
     * inscripción de origen queda concluida.
     *
     * @param  list<int>|null  $alumnoIds  Subconjunto; null = todos los activos del grupo.
     * @return array{reinscritos: int, omitidos: int}
     */
    public function reinscribir(Grupo $origen, Grupo $destino, ?array $alumnoIds, User $usuario): array
    {
        if ($origen->ciclo_escolar_id === $destino->ciclo_escolar_id) {
            throw ValidationException::withMessages(['grupo_destino_id' => 'El grupo destino debe ser de otro ciclo escolar.']);
        }

        return DB::transaction(function () use ($origen, $destino, $alumnoIds, $usuario): array {
            $inscripciones = $origen->inscripcionesActivas()
                ->when($alumnoIds !== null, fn ($q) => $q->whereIn('alumno_id', $alumnoIds))
                ->with('alumno')
                ->lockForUpdate()
                ->get();

            $yaInscritos = Inscripcion::query()
                ->where('ciclo_escolar_id', $destino->ciclo_escolar_id)
                ->whereIn('alumno_id', $inscripciones->pluck('alumno_id'))
                ->pluck('alumno_id')
                ->all();

            $porReinscribir = $inscripciones->reject(fn (Inscripcion $i): bool => in_array($i->alumno_id, $yaInscritos, true));

            if ($porReinscribir->isEmpty()) {
                throw ValidationException::withMessages(['alumnos' => 'No hay alumnos por reinscribir: todos ya tienen inscripción en el ciclo destino.']);
            }

            $this->bloquearYValidarCupo($destino, $porReinscribir->count());

            foreach ($porReinscribir as $inscripcion) {
                $this->validarPlantel($inscripcion->alumno, $destino);
                $inscripcion->update(['estado' => EstadoInscripcion::Concluida]);

                Inscripcion::query()->create([
                    'alumno_id' => $inscripcion->alumno_id,
                    'ciclo_escolar_id' => $destino->ciclo_escolar_id,
                    'grupo_id' => $destino->id,
                    'tipo' => TipoInscripcion::Reinscripcion,
                    'estado' => EstadoInscripcion::Activa,
                    'fecha' => now()->toDateString(),
                    'registrada_por' => $usuario->id,
                ]);

                activity()->performedOn($inscripcion->alumno)->causedBy($usuario)
                    ->withProperties(['grupo_origen' => $origen->id, 'grupo_destino' => $destino->id])
                    ->log(sprintf('Reinscripción: %s → %s (%s)', $origen->etiqueta(), $destino->etiqueta(), $destino->cicloEscolar->nombre));
            }

            return ['reinscritos' => $porReinscribir->count(), 'omitidos' => $inscripciones->count() - $porReinscribir->count()];
        });
    }

    /**
     * Da de baja la inscripción activa del alumno (si la tiene).
     */
    public function darDeBajaActiva(Alumno $alumno, string $fecha, string $motivo): void
    {
        Inscripcion::query()
            ->where('alumno_id', $alumno->id)
            ->where('estado', EstadoInscripcion::Activa->value)
            ->update(['estado' => EstadoInscripcion::Baja->value, 'fecha_baja' => $fecha, 'motivo_baja' => $motivo]);
    }

    private function bloquearYValidarCupo(Grupo $grupo, int $nuevos): void
    {
        Grupo::query()->whereKey($grupo->id)->lockForUpdate()->first();
        $ocupados = $grupo->inscripcionesActivas()->count();

        if ($nuevos > 0 && $ocupados + $nuevos > $grupo->cupo) {
            throw ValidationException::withMessages([
                'grupo_id' => sprintf(
                    'El grupo %s tiene %d de %d lugares ocupados; no caben %d %s más. Amplía el cupo o elige otro grupo.',
                    $grupo->etiqueta(), $ocupados, $grupo->cupo, $nuevos, $nuevos === 1 ? 'alumno' : 'alumnos',
                ),
            ]);
        }
    }

    private function validarPlantel(Alumno $alumno, Grupo $grupo): void
    {
        if ($alumno->plantel_id !== $grupo->plantel_id) {
            throw ValidationException::withMessages([
                'grupo_id' => sprintf('%s pertenece a otro plantel; elige un grupo de su plantel.', $alumno->nombreCompleto()),
            ]);
        }
    }
}
