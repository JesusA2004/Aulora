<?php

namespace App\Services\Escolar;

use App\Enums\EstadoInscripcion;
use App\Enums\NivelEducativo;
use App\Enums\Turno;
use App\Models\CicloEscolar;
use App\Models\Grupo;
use App\Models\Plantel;

/**
 * Opciones para selectores (formato `Opcion` de components/sistema/selector).
 */
final class OpcionesEscolares
{
    /**
     * @return list<array{valor: int, etiqueta: string, detalle: string|null, niveles: list<string>, activo: bool}>
     */
    public static function planteles(bool $soloActivos = false): array
    {
        return Plantel::query()
            ->when($soloActivos, fn ($q) => $q->where('activo', true))
            ->orderBy('nombre')
            ->get()
            ->map(fn (Plantel $p): array => [
                'valor' => $p->id,
                'etiqueta' => $p->nombre,
                'detalle' => $p->activo ? $p->clave_ct : 'Inactivo',
                'niveles' => array_values($p->niveles ?? []),
                'activo' => $p->activo,
            ])
            ->values()
            ->all();
    }

    /**
     * Grupos de un ciclo con su ocupación, agrupados por plantel y nivel.
     *
     * @return list<array<string, mixed>>
     */
    public static function gruposDelCiclo(?CicloEscolar $ciclo, ?int $plantelId = null): array
    {
        if ($ciclo === null) {
            return [];
        }

        return Grupo::query()
            ->where('ciclo_escolar_id', $ciclo->id)
            ->when($plantelId !== null, fn ($q) => $q->where('plantel_id', $plantelId))
            ->with(['grado', 'plantel'])
            ->withCount(['inscripciones as inscritos' => fn ($q) => $q->where('estado', EstadoInscripcion::Activa->value)])
            ->get()
            ->sortBy(fn (Grupo $g): string => sprintf('%s-%05d-%s', $g->plantel->nombre, $g->grado->orden, $g->nombre))
            ->map(fn (Grupo $g): array => self::grupo($g))
            ->values()
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    public static function grupo(Grupo $g): array
    {
        $inscritos = (int) ($g->getAttribute('inscritos') ?? 0);

        return [
            'valor' => $g->id,
            'etiqueta' => $g->etiqueta(),
            'detalle' => sprintf('%s · %d/%d', $g->turno->etiqueta(), $inscritos, $g->cupo),
            'grupo' => sprintf('%s — %s', $g->plantel->nombre, $g->grado->nivel->etiqueta()),
            'plantel_id' => $g->plantel_id,
            'ciclo_id' => $g->ciclo_escolar_id,
            'nivel' => $g->grado->nivel->value,
            'inscritos' => $inscritos,
            'cupo' => $g->cupo,
            'deshabilitada' => $inscritos >= $g->cupo,
        ];
    }

    /**
     * @return array<string, list<array{valor: string, etiqueta: string}>>
     */
    public static function catalogosAlumno(): array
    {
        return [
            'parentescos' => Catalogos::opciones(Catalogos::PARENTESCOS),
            'sexos' => Catalogos::opciones(Catalogos::SEXOS),
            'tiposSangre' => Catalogos::opciones(Catalogos::TIPOS_SANGRE),
        ];
    }

    /**
     * @return array<string, list<array{valor: string, etiqueta: string}>>
     */
    public static function catalogosEstructura(): array
    {
        return ['niveles' => NivelEducativo::opciones(), 'turnos' => Turno::opciones()];
    }

    /**
     * @return list<array{valor: int, etiqueta: string, detalle: string|null}>
     */
    public static function ciclos(): array
    {
        return CicloEscolar::query()->orderByDesc('inicia_en')->get()
            ->map(fn (CicloEscolar $c): array => ['valor' => $c->id, 'etiqueta' => $c->nombre, 'detalle' => $c->actual ? 'Ciclo actual' : null])
            ->values()->all();
    }
}
