<?php

namespace Database\Seeders\Demo;

use App\Models\Institucion;
use App\Models\ReporteGuardado;
use App\Models\User;
use App\Services\Reportes\MotorReportes;
use App\Services\Reportes\ReportesPredefinidos;
use App\Support\Tenancy\InstitucionActual;
use Illuminate\Database\Seeder;
use Illuminate\Validation\ValidationException;

/**
 * Reportes guardados de ejemplo para el usuario de Dirección de cada
 * institución: dos propios armados a la medida y dos basados en los
 * predefinidos (uno compartido con la institución). Solo guardan la
 * definición; los datos se leen al ejecutarlos.
 */
class ReportesDemoSeeder extends Seeder
{
    public function run(InstitucionActual $contexto, MotorReportes $motor, ReportesPredefinidos $predefinidos): void
    {
        foreach (Institucion::all() as $institucion) {
            $contexto->dentroDe($institucion, function () use ($motor, $predefinidos): void {
                $direccion = User::query()
                    ->whereHas('roles', fn ($q) => $q->where('name', 'Dirección'))
                    ->orderBy('id')
                    ->first();

                if ($direccion === null) {
                    return;
                }

                foreach ($this->reportes($predefinidos) as [$nombre, $definicion, $compartido]) {
                    try {
                        $existente = ReporteGuardado::query()->where('user_id', $direccion->id)->where('nombre', $nombre)->first();
                        $motor->guardar($direccion, $nombre, $definicion, $compartido, $existente);
                    } catch (ValidationException) {
                        // La institución no tiene el módulo o el campo: se omite.
                    }
                }
            });
        }
    }

    /**
     * @return list<array{0: string, 1: array<string, mixed>, 2: bool}>
     */
    private function reportes(ReportesPredefinidos $predefinidos): array
    {
        $base = collect($predefinidos->todos())->keyBy('clave');
        $col = fn (string $campo, string $etiqueta = ''): array => ['campo' => $campo, 'etiqueta' => $etiqueta];

        return [
            ['Cobranza vencida por nivel', [
                'fuente' => 'cargos',
                'columnas' => [$col('alumno'), $col('grupo'), $col('descripcion', 'Cargo'), $col('vence_en'), $col('dias_vencido', 'Días de atraso'), $col('saldo')],
                'filtros' => [['campo' => 'estado', 'operador' => 'en', 'valor' => ['Vencido']]],
                'orden' => [['campo' => 'dias_vencido', 'direccion' => 'desc']],
                'agrupar' => 'nivel',
                'totales' => true,
                'diseno' => ['titulo' => 'Cobranza vencida por nivel', 'subtitulo' => 'Cargos con fecha de vencimiento cumplida y saldo pendiente', 'orientacion' => 'horizontal', 'tamano' => 'carta', 'color' => 'bosque', 'densidad' => 'normal', 'encabezado' => true, 'mostrar_filtros' => true, 'grafica' => ['tipo' => 'barras', 'campo' => 'nivel', 'valor' => 'saldo']],
            ], true],
            ['Alumnos por plantel y sexo', [
                'fuente' => 'alumnos',
                'columnas' => [$col('matricula'), $col('nombre_lista', 'Alumno'), $col('nivel'), $col('grupo'), $col('sexo'), $col('fecha_ingreso', 'Ingreso')],
                'filtros' => [['campo' => 'estatus', 'operador' => 'en', 'valor' => ['Activo']]],
                'orden' => [['campo' => 'grupo', 'direccion' => 'asc'], ['campo' => 'nombre_lista', 'direccion' => 'asc']],
                'agrupar' => 'plantel',
                'totales' => false,
                'diseno' => ['titulo' => 'Alumnos por plantel', 'subtitulo' => 'Distribución por sexo de la matrícula activa', 'orientacion' => 'vertical', 'tamano' => 'carta', 'color' => 'pino', 'densidad' => 'compacta', 'encabezado' => true, 'mostrar_filtros' => true, 'grafica' => ['tipo' => 'pastel', 'campo' => 'sexo', 'valor' => 'conteo']],
            ], false],
            ['Recaudación mensual', $base['recaudacion-por-mes']['definicion'], true],
            ['Alumnos con adeudo', $base['alumnos-con-adeudo']['definicion'], false],
        ];
    }
}
