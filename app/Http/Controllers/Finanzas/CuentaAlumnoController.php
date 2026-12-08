<?php

namespace App\Http\Controllers\Finanzas;

use App\Enums\EstatusAlumno;
use App\Http\Controllers\Controller;
use App\Models\Alumno;
use App\Models\Cargo;
use App\Services\Finanzas\CalculadoraSaldo;
use App\Services\Finanzas\ConsultasFinancieras;
use App\Services\Finanzas\EstadoCuenta;
use App\Services\Finanzas\EstadoDeCargo;
use App\Services\Finanzas\FiltroAlumno;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Datos de apoyo (JSON) para los formularios de cobro, cargos y becas:
 * búsqueda de alumnos con su saldo y cargos pendientes de un alumno.
 */
class CuentaAlumnoController extends Controller
{
    public function buscar(Request $request): JsonResponse
    {
        $texto = trim((string) $request->query('q', ''));

        if (mb_strlen($texto) < 2) {
            return response()->json(['alumnos' => []]);
        }

        $saldo = Cargo::query()
            ->selectRaw('COALESCE(SUM('.ConsultasFinancieras::SALDO.'), 0)')
            ->whereColumn('cargos.alumno_id', 'alumnos.id')
            ->whereIn('cargos.estado', EstadoDeCargo::conSaldo());

        $alumnos = FiltroAlumno::aplicar(Alumno::query(), $texto)
            ->select(['alumnos.id', 'nombre', 'apellido_paterno', 'apellido_materno', 'matricula', 'estatus'])
            ->selectSub($saldo, 'saldo')
            ->with('inscripcionActual.grupo.grado')
            ->orderByRaw('CASE WHEN estatus = ? THEN 0 ELSE 1 END', [EstatusAlumno::Activo->value])
            ->orderBy('apellido_paterno')
            ->orderBy('nombre')
            ->limit(15)
            ->get()
            ->map(fn (Alumno $a): array => [
                'id' => $a->id,
                'nombre' => $a->nombreCompleto(),
                'matricula' => $a->matricula,
                'estatus' => $a->estatus->value,
                'grupo' => ($g = $a->inscripcionActual?->grupo) ? sprintf('%s %s', $g->grado->nombreCompleto(), $g->nombre) : null,
                'saldo' => round((float) $a->getAttribute('saldo'), 2),
            ]);

        return response()->json(['alumnos' => $alumnos]);
    }

    public function pendientes(int $alumno, CalculadoraSaldo $calculadora, EstadoCuenta $estadoCuenta): JsonResponse
    {
        $alumno = Alumno::query()->findOrFail($alumno);
        $cargos = $calculadora->pendientes($alumno)->map(fn (Cargo $c): array => $estadoCuenta->cargo($c))->values();

        $alumno->loadMissing('inscripcionActual.grupo.grado');
        $grupo = $alumno->inscripcionActual?->grupo;

        return response()->json([
            'alumno' => [
                'id' => $alumno->id,
                'nombre' => $alumno->nombreCompleto(),
                'matricula' => $alumno->matricula,
                'grupo' => $grupo ? sprintf('%s %s', $grupo->grado->nombreCompleto(), $grupo->nombre) : null,
            ],
            'cargos' => $cargos,
        ]);
    }
}
