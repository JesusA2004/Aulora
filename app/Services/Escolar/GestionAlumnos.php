<?php

namespace App\Services\Escolar;

use App\Enums\EstatusAlumno;
use App\Enums\TipoInscripcion;
use App\Models\Alumno;
use App\Models\Grupo;
use App\Models\Institucion;
use App\Models\Tutor;
use App\Models\User;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Alta, baja y reactivación de alumnos. La matrícula es un consecutivo por
 * institución y año (AAAA0001) generado dentro de la transacción con la
 * institución bloqueada, para que dos altas simultáneas no choquen.
 */
class GestionAlumnos
{
    public function __construct(
        private readonly InstitucionActual $contexto,
        private readonly GestionInscripciones $inscripciones,
    ) {}

    /**
     * @param  array<string, mixed>  $datos  Validados por GuardarAlumnoRequest.
     */
    public function alta(array $datos, User $usuario): Alumno
    {
        return DB::transaction(function () use ($datos, $usuario): Alumno {
            $institucion = Institucion::query()->whereKey($this->contexto->obtenerOFallar()->id)->lockForUpdate()->firstOrFail();
            $this->validarLimite($institucion);

            $alumno = Alumno::query()->create([
                ...Arr::only($datos, ['plantel_id', 'nombre', 'apellido_paterno', 'apellido_materno', 'curp', 'fecha_nacimiento', 'sexo', 'tipo_sangre', 'alergias', 'notas']),
                'matricula' => filled($datos['matricula'] ?? null) ? $datos['matricula'] : $this->siguienteMatricula(),
                'estatus' => EstatusAlumno::Activo,
                'fecha_ingreso' => $datos['fecha_ingreso'] ?? now()->toDateString(),
            ]);

            activity()->performedOn($alumno)->causedBy($usuario)->log('Alta de alumno con matrícula '.$alumno->matricula);

            if (! empty($datos['grupo_id'])) {
                $this->inscripciones->inscribir($alumno, Grupo::query()->findOrFail($datos['grupo_id']), TipoInscripcion::NuevoIngreso, $usuario, $alumno->fecha_ingreso?->toDateString());
            }

            $tutor = $datos['tutor'] ?? null;

            if (is_array($tutor) && ($tutor['modo'] ?? 'ninguno') !== 'ninguno') {
                $this->vincularTutor($alumno, $tutor, $usuario);
            }

            return $alumno;
        });
    }

    /**
     * Vincula un tutor existente o crea uno nuevo.
     *
     * @param  array<string, mixed>  $datos  modo (existente|nuevo), id | nombre…, parentesco, responsable_pago, contacto_emergencia
     */
    public function vincularTutor(Alumno $alumno, array $datos, User $usuario): Tutor
    {
        return DB::transaction(function () use ($alumno, $datos, $usuario): Tutor {
            $tutor = ($datos['modo'] ?? 'nuevo') === 'existente'
                ? Tutor::query()->findOrFail($datos['id'])
                : Tutor::query()->create(Arr::only($datos, ['nombre', 'apellidos', 'telefono', 'correo', 'ocupacion', 'rfc']));

            $responsable = (bool) ($datos['responsable_pago'] ?? false);

            if ($responsable) {
                // Un solo responsable de pago por alumno.
                DB::table('alumno_tutor')->where('alumno_id', $alumno->id)->update(['responsable_pago' => false]);
            }

            $alumno->tutores()->syncWithoutDetaching([$tutor->id => [
                'parentesco' => $datos['parentesco'],
                'responsable_pago' => $responsable,
                'contacto_emergencia' => (bool) ($datos['contacto_emergencia'] ?? false),
            ]]);

            activity()->performedOn($alumno)->causedBy($usuario)
                ->log(sprintf('Tutor vinculado: %s (%s)', $tutor->nombreCompleto(), $datos['parentesco']));

            return $tutor;
        });
    }

    public function baja(Alumno $alumno, EstatusAlumno $tipo, string $fecha, string $motivo, User $usuario): void
    {
        DB::transaction(function () use ($alumno, $tipo, $fecha, $motivo, $usuario): void {
            $alumno->update(['estatus' => $tipo, 'fecha_baja' => $fecha, 'motivo_baja' => $motivo]);
            $this->inscripciones->darDeBajaActiva($alumno, $fecha, $motivo);

            activity()->performedOn($alumno)->causedBy($usuario)
                ->withProperties(['fecha' => $fecha, 'motivo' => $motivo])
                ->log(($tipo === EstatusAlumno::BajaTemporal ? 'Baja temporal: ' : 'Baja definitiva: ').$motivo);
        });
    }

    public function reactivar(Alumno $alumno, ?Grupo $grupo, User $usuario): void
    {
        DB::transaction(function () use ($alumno, $grupo, $usuario): void {
            $institucion = Institucion::query()->whereKey($alumno->institucion_id)->lockForUpdate()->firstOrFail();
            $this->validarLimite($institucion);

            $alumno->update(['estatus' => EstatusAlumno::Activo, 'fecha_baja' => null, 'motivo_baja' => null]);
            activity()->performedOn($alumno)->causedBy($usuario)->log('Reactivación de alumno');

            if ($grupo !== null) {
                $this->inscripciones->inscribir($alumno, $grupo, TipoInscripcion::Reingreso, $usuario);
            }
        });
    }

    public function siguienteMatricula(): string
    {
        $prefijo = now()->format('Y');

        $ultima = Alumno::withTrashed()
            ->where('matricula', 'like', $prefijo.'%')
            ->pluck('matricula')
            ->map(fn (string $m): int => ctype_digit(substr($m, 4)) ? (int) substr($m, 4) : 0)
            ->max() ?? 0;

        return $prefijo.str_pad((string) ($ultima + 1), 4, '0', STR_PAD_LEFT);
    }

    private function validarLimite(Institucion $institucion): void
    {
        $limite = $institucion->limite('alumnos');

        if ($limite !== null && Alumno::query()->where('estatus', EstatusAlumno::Activo->value)->count() >= $limite) {
            throw ValidationException::withMessages([
                'general' => sprintf('Tu plan permite %d alumnos activos y ya llegaste al límite. Da de baja alumnos que ya no asisten o solicita ampliar tu plan.', $limite),
            ]);
        }
    }
}
