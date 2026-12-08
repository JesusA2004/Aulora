<?php

namespace App\Services\Plataforma;

use App\Enums\EstatusAlumno;
use App\Models\Alumno;
use App\Models\Institucion;
use App\Models\Plantel;
use App\Models\User;
use App\Support\Tenancy\InstitucionActual;

/**
 * Uso de los recursos que limita el plan: alumnos activos, usuarios activos
 * y planteles activos.
 */
class UsoInstituciones
{
    public const RECURSOS = ['alumnos', 'usuarios', 'planteles'];

    public function __construct(private readonly InstitucionActual $contexto) {}

    /**
     * Uso de una institución, consultado dentro de su propio contexto.
     *
     * @return array<string, array{usados: int, limite: int|null}>
     */
    public function de(Institucion $institucion): array
    {
        $conteos = $this->contexto->dentroDe($institucion, fn (): array => [
            'alumnos' => Alumno::query()->where('estatus', EstatusAlumno::Activo)->count(),
            'usuarios' => User::query()->where('institucion_id', $institucion->id)->where('activo', true)->count(),
            'planteles' => Plantel::query()->where('activo', true)->count(),
        ]);

        return $this->conLimites($institucion, $conteos);
    }

    /**
     * Uso de varias instituciones en tres consultas agrupadas. Solo para la
     * administración global: desactiva el aislamiento.
     *
     * @param  iterable<Institucion>  $instituciones
     * @return array<int, array<string, array{usados: int, limite: int|null}>>
     */
    public function deVarias(iterable $instituciones): array
    {
        $lista = collect($instituciones);
        $ids = $lista->pluck('id')->all();

        [$alumnos, $planteles] = $this->contexto->sinAislamiento(fn (): array => [
            Alumno::query()->whereIn('institucion_id', $ids)->where('estatus', EstatusAlumno::Activo)
                ->selectRaw('institucion_id, count(*) as total')->groupBy('institucion_id')->pluck('total', 'institucion_id'),
            Plantel::query()->whereIn('institucion_id', $ids)->where('activo', true)
                ->selectRaw('institucion_id, count(*) as total')->groupBy('institucion_id')->pluck('total', 'institucion_id'),
        ]);
        $usuarios = User::query()->whereIn('institucion_id', $ids)->where('activo', true)
            ->selectRaw('institucion_id, count(*) as total')->groupBy('institucion_id')->pluck('total', 'institucion_id');

        return $lista->mapWithKeys(fn (Institucion $i): array => [$i->id => $this->conLimites($i, [
            'alumnos' => (int) ($alumnos[$i->id] ?? 0),
            'usuarios' => (int) ($usuarios[$i->id] ?? 0),
            'planteles' => (int) ($planteles[$i->id] ?? 0),
        ])])->all();
    }

    /**
     * @param  array<string, int>  $conteos
     * @return array<string, array{usados: int, limite: int|null}>
     */
    private function conLimites(Institucion $institucion, array $conteos): array
    {
        $uso = [];

        foreach (self::RECURSOS as $recurso) {
            $uso[$recurso] = ['usados' => $conteos[$recurso], 'limite' => $institucion->limite($recurso)];
        }

        return $uso;
    }
}
