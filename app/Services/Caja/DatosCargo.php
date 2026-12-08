<?php

namespace App\Services\Caja;

use App\Enums\EstadoCargo;
use App\Models\Cargo;
use App\Models\Inscripcion;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Support\Collection;

/**
 * Datos de una colegiatura (o cualquier cargo) para la ficha de pago y la
 * caja: alumno, grupo, nivel, ciclo y desglose del importe.
 */
class DatosCargo
{
    /**
     * Carga en lote lo necesario para describir varios cargos.
     *
     * @param  Collection<int, Cargo>  $cargos
     */
    public function precargar(Collection $cargos): void
    {
        (new EloquentCollection($cargos->all()))->loadMissing(['alumno', 'concepto']);

        $alumnos = $cargos->pluck('alumno_id')->unique()->all();
        $inscripciones = Inscripcion::query()
            ->whereIn('alumno_id', $alumnos)
            ->with(['grupo.grado', 'cicloEscolar'])
            ->orderByDesc('id')
            ->get()
            ->groupBy('alumno_id');

        foreach ($cargos as $cargo) {
            $delAlumno = $inscripciones->get($cargo->alumno_id, collect());
            $cargo->setRelation('inscripcionFicha', $delAlumno->firstWhere('ciclo_escolar_id', $cargo->ciclo_escolar_id) ?? $delAlumno->first());
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function de(Cargo $cargo): array
    {
        if (! $cargo->relationLoaded('inscripcionFicha')) {
            $this->precargar(collect([$cargo]));
        }

        /** @var Inscripcion|null $inscripcion */
        $inscripcion = $cargo->getRelation('inscripcionFicha');
        $grupo = $inscripcion?->grupo;
        $vencido = $cargo->estado === EstadoCargo::Vencido
            || ($cargo->vence_en->lt(now()->startOfDay()) && in_array($cargo->estado, [EstadoCargo::Pendiente, EstadoCargo::Parcial], true));

        return [
            'id' => $cargo->id,
            'descripcion' => $cargo->descripcion,
            'concepto' => $cargo->concepto->nombre,
            'tipo' => $cargo->concepto->tipo->value,
            'periodo' => $cargo->periodo,
            'periodo_etiqueta' => self::periodo($cargo->periodo),
            'monto' => (string) $cargo->monto,
            'descuento' => (string) $cargo->descuento,
            'recargo' => (string) $cargo->recargo,
            'pagado' => (string) $cargo->pagado,
            'total' => $cargo->total(),
            'saldo' => $cargo->saldo(),
            'recargo_porcentaje' => (string) $cargo->concepto->recargo_porcentaje,
            'vence_en' => $cargo->vence_en->toDateString(),
            'vencido' => $vencido,
            'estado' => $cargo->estado->value,
            'estado_etiqueta' => $cargo->estado->etiqueta(),
            'cobrable' => in_array($cargo->estado, [EstadoCargo::Pendiente, EstadoCargo::Parcial, EstadoCargo::Vencido], true)
                && bccomp($cargo->saldo(), '0', 2) > 0,
            'alumno' => [
                'id' => $cargo->alumno->id,
                'nombre' => $cargo->alumno->nombreCompleto(),
                'matricula' => $cargo->alumno->matricula,
            ],
            'ciclo' => $inscripcion?->cicloEscolar->nombre,
            'nivel' => $grupo?->grado->nivel->etiqueta(),
            'grado' => $grupo?->grado->nombre,
            'grupo' => $grupo?->nombre,
        ];
    }

    public static function periodo(?string $periodo): ?string
    {
        if ($periodo === null || ! preg_match('/^\d{4}-\d{2}$/', $periodo)) {
            return null;
        }

        return CarbonImmutable::createFromFormat('Y-m-d', $periodo.'-01')->locale('es')->translatedFormat('F Y');
    }
}
