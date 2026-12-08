<?php

namespace App\Services\Escolar;

use App\Models\Alumno;
use App\Models\Grupo;
use App\Models\Inscripcion;
use App\Models\Tutor;
use App\Models\User;

/**
 * Convierte alumnos y tutores en arreglos para la interfaz. Los datos
 * sensibles (CURP, fecha de nacimiento, datos médicos, teléfonos de tutores)
 * solo salen completos con el permiso 'alumnos.datos_sensibles'; si no, se
 * envían enmascarados o vacíos. Nunca se confía en ocultarlos en el frontend.
 */
final class PresentadorAlumno
{
    public function __construct(private readonly bool $sensibles) {}

    public static function para(?User $usuario): self
    {
        return new self($usuario?->can('alumnos.datos_sensibles') ?? false);
    }

    public function sensibles(): bool
    {
        return $this->sensibles;
    }

    /**
     * Fila del listado (requiere plantel, inscripcionActual.grupo.grado y tutores cargados).
     *
     * @return array<string, mixed>
     */
    public function fila(Alumno $alumno): array
    {
        $responsable = $alumno->relationLoaded('tutores')
            ? $alumno->tutores->firstWhere('pivot.responsable_pago', true) ?? $alumno->tutores->first()
            : null;

        return [
            'id' => $alumno->id,
            'matricula' => $alumno->matricula,
            'nombre' => $alumno->nombre,
            'apellido_paterno' => $alumno->apellido_paterno,
            'apellido_materno' => $alumno->apellido_materno,
            'nombre_completo' => $alumno->nombreCompleto(),
            'curp' => $this->curp($alumno->curp),
            'estatus' => $alumno->estatus->value,
            'estatus_etiqueta' => $alumno->estatus->etiqueta(),
            'fecha_ingreso' => $alumno->fecha_ingreso?->toDateString(),
            'plantel' => $alumno->plantel ? ['id' => $alumno->plantel->id, 'nombre' => $alumno->plantel->nombre] : null,
            'grupo' => $this->grupo($alumno->inscripcionActual?->grupo),
            'tutor_responsable' => $responsable ? $responsable->nombreCompleto() : null,
        ];
    }

    /**
     * Expediente completo.
     *
     * @return array<string, mixed>
     */
    public function detalle(Alumno $alumno): array
    {
        return [
            ...$this->fila($alumno),
            'plantel_id' => $alumno->plantel_id,
            'fecha_nacimiento' => $this->sensibles ? $alumno->fecha_nacimiento?->toDateString() : null,
            'edad' => $this->sensibles ? $alumno->fecha_nacimiento?->age : null,
            'sexo' => $alumno->sexo,
            'sexo_etiqueta' => $alumno->sexo !== null ? (Catalogos::SEXOS[$alumno->sexo] ?? $alumno->sexo) : null,
            'tipo_sangre' => $this->sensibles ? $alumno->tipo_sangre : null,
            'alergias' => $this->sensibles ? $alumno->alergias : null,
            'notas' => $alumno->notas,
            'fecha_baja' => $alumno->fecha_baja?->toDateString(),
            'motivo_baja' => $alumno->motivo_baja,
            'creado_en' => $alumno->created_at?->toIso8601String(),
            'tutores' => $alumno->relationLoaded('tutores')
                ? $alumno->tutores->map(fn (Tutor $t): array => $this->tutorVinculado($t))->values()->all()
                : [],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function tutor(Tutor $tutor): array
    {
        return [
            'id' => $tutor->id,
            'nombre' => $tutor->nombre,
            'apellidos' => $tutor->apellidos,
            'nombre_completo' => $tutor->nombreCompleto(),
            'telefono' => $this->telefono($tutor->telefono),
            'correo' => $tutor->correo,
            'ocupacion' => $tutor->ocupacion,
            'rfc' => $this->sensibles ? $tutor->rfc : ($tutor->rfc !== null ? $this->enmascarar($tutor->rfc, 4, 0) : null),
        ];
    }

    /**
     * Tutor con los datos del vínculo (pivote alumno_tutor).
     *
     * @return array<string, mixed>
     */
    public function tutorVinculado(Tutor $tutor): array
    {
        /** @var object{parentesco: string, responsable_pago: int|bool, contacto_emergencia: int|bool}|null $pivote */
        $pivote = $tutor->getRelation('pivot');

        return [
            ...$this->tutor($tutor),
            'parentesco' => $pivote?->parentesco,
            'responsable_pago' => (bool) ($pivote?->responsable_pago ?? false),
            'contacto_emergencia' => (bool) ($pivote?->contacto_emergencia ?? false),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function inscripcion(Inscripcion $inscripcion): array
    {
        return [
            'id' => $inscripcion->id,
            'ciclo' => $inscripcion->cicloEscolar?->nombre,
            'ciclo_id' => $inscripcion->ciclo_escolar_id,
            'grupo' => $this->grupo($inscripcion->grupo),
            'tipo' => $inscripcion->tipo->value,
            'tipo_etiqueta' => $inscripcion->tipo->etiqueta(),
            'estado' => $inscripcion->estado->value,
            'estado_etiqueta' => $inscripcion->estado->etiqueta(),
            'fecha' => $inscripcion->fecha->toDateString(),
            'fecha_baja' => $inscripcion->fecha_baja?->toDateString(),
            'motivo_baja' => $inscripcion->motivo_baja,
        ];
    }

    /**
     * @return array{id: int, etiqueta: string, nivel: string, nivel_etiqueta: string, plantel_id: int}|null
     */
    public function grupo(?Grupo $grupo): ?array
    {
        if ($grupo === null) {
            return null;
        }

        return [
            'id' => $grupo->id,
            'etiqueta' => $grupo->etiqueta(),
            'nivel' => $grupo->grado->nivel->value,
            'nivel_etiqueta' => $grupo->grado->nivel->etiqueta(),
            'plantel_id' => $grupo->plantel_id,
        ];
    }

    public function curp(?string $curp): ?string
    {
        if ($curp === null || $this->sensibles) {
            return $curp;
        }

        return $this->enmascarar($curp, 4, 2);
    }

    public function telefono(?string $telefono): ?string
    {
        if ($telefono === null || $this->sensibles) {
            return $telefono;
        }

        return $this->enmascarar($telefono, 0, 4);
    }

    private function enmascarar(string $valor, int $inicio, int $fin): string
    {
        $largo = mb_strlen($valor);

        if ($largo <= $inicio + $fin) {
            return str_repeat('•', $largo);
        }

        return mb_substr($valor, 0, $inicio).str_repeat('•', $largo - $inicio - $fin).($fin > 0 ? mb_substr($valor, -$fin) : '');
    }
}
