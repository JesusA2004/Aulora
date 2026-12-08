<?php

namespace App\Services\Reportes;

use App\Models\User;

/**
 * Reportes listos para usar con un clic. Son definiciones normales del motor:
 * se ejecutan igual, con los mismos permisos, y se pueden abrir en el
 * constructor para ajustarlas y guardarlas como propias.
 *
 * Uno se ofrece solo si el usuario puede usar TODOS sus campos: quitar un
 * filtro por falta de permiso cambiaría el significado del reporte.
 *
 * @phpstan-type Predefinido array{clave: string, nombre: string, descripcion: string, icono: string, definicion: array<string, mixed>}
 */
class ReportesPredefinidos
{
    public function __construct(
        private readonly CatalogoReportes $catalogo,
        private readonly MotorReportes $motor,
    ) {}

    /**
     * @return list<Predefinido>
     */
    public function para(User $usuario): array
    {
        return array_values(array_filter($this->todos(), fn (array $p): bool => $this->disponible($usuario, $p['definicion'])));
    }

    /**
     * @return Predefinido|null
     */
    public function buscar(User $usuario, string $clave): ?array
    {
        foreach ($this->para($usuario) as $predefinido) {
            if ($predefinido['clave'] === $clave) {
                return $predefinido;
            }
        }

        return null;
    }

    /**
     * @return list<Predefinido>
     */
    public function todos(): array
    {
        $col = fn (string ...$campos): array => array_map(fn (string $c): array => ['campo' => $c, 'etiqueta' => ''], $campos);

        return [
            [
                'clave' => 'matricula-por-grupo',
                'nombre' => 'Matrícula por grupo',
                'descripcion' => 'Alumnos activos de cada grupo con edad, sexo y tutor principal.',
                'icono' => 'users-round',
                'definicion' => [
                    'fuente' => 'alumnos',
                    'columnas' => $col('matricula', 'nombre_lista', 'sexo', 'edad', 'tutor_principal'),
                    'filtros' => [['campo' => 'estatus', 'operador' => 'en', 'valor' => ['Activo']]],
                    'orden' => [['campo' => 'nombre_lista', 'direccion' => 'asc']],
                    'agrupar' => 'grupo',
                    'totales' => false,
                    'diseno' => $this->diseno('Matrícula por grupo', 'Alumnos activos en el ciclo escolar vigente', 'vertical', 'bosque', ['tipo' => 'barras', 'campo' => 'nivel', 'valor' => 'conteo']),
                ],
            ],
            [
                'clave' => 'alumnos-con-adeudo',
                'nombre' => 'Alumnos con adeudo',
                'descripcion' => 'Saldo pendiente por alumno, de mayor a menor, con el contacto del tutor.',
                'icono' => 'hand-coins',
                'definicion' => [
                    'fuente' => 'alumnos',
                    'columnas' => $col('matricula', 'nombre_lista', 'grupo', 'tutor_principal', 'tutor_telefono', 'saldo'),
                    'filtros' => [['campo' => 'saldo', 'operador' => 'mayor', 'valor' => 0]],
                    'orden' => [['campo' => 'saldo', 'direccion' => 'desc']],
                    'agrupar' => null,
                    'totales' => true,
                    'diseno' => $this->diseno('Alumnos con adeudo', 'Saldo vivo de colegiaturas y demás cargos', 'horizontal', 'bosque', ['tipo' => 'barras', 'campo' => 'nivel', 'valor' => 'saldo']),
                ],
            ],
            [
                'clave' => 'recaudacion-por-mes',
                'nombre' => 'Recaudación por mes y método',
                'descripcion' => 'Pagos vigentes agrupados por mes, con subtotales y tendencia.',
                'icono' => 'trending-up',
                'definicion' => [
                    'fuente' => 'pagos',
                    'columnas' => $col('fecha', 'folio', 'alumno', 'metodo', 'referencia', 'monto'),
                    'filtros' => [['campo' => 'estado', 'operador' => 'en', 'valor' => ['Vigente']]],
                    'orden' => [['campo' => 'fecha', 'direccion' => 'asc'], ['campo' => 'folio', 'direccion' => 'asc']],
                    'agrupar' => 'mes',
                    'totales' => true,
                    'diseno' => $this->diseno('Recaudación por mes y método', 'Pagos vigentes; los cancelados no se incluyen', 'horizontal', 'pino', ['tipo' => 'lineas', 'campo' => 'mes', 'valor' => 'monto']),
                ],
            ],
            [
                'clave' => 'becas-otorgadas',
                'nombre' => 'Becas otorgadas',
                'descripcion' => 'Becas vigentes por tipo con su porcentaje y el grupo del alumno.',
                'icono' => 'award',
                'definicion' => [
                    'fuente' => 'becas',
                    'columnas' => $col('matricula', 'alumno', 'grupo', 'porcentaje', 'ciclo', 'otorgada'),
                    'filtros' => [['campo' => 'activa', 'operador' => 'en', 'valor' => ['Sí']]],
                    'orden' => [['campo' => 'porcentaje', 'direccion' => 'desc'], ['campo' => 'alumno', 'direccion' => 'asc']],
                    'agrupar' => 'tipo',
                    'totales' => false,
                    'diseno' => $this->diseno('Becas otorgadas', 'Becas y descuentos vigentes', 'vertical', 'laton', ['tipo' => 'pastel', 'campo' => 'tipo', 'valor' => 'conteo']),
                ],
            ],
            [
                'clave' => 'expedientes-incompletos',
                'nombre' => 'Expedientes incompletos',
                'descripcion' => 'Alumnos activos a los que les falta algún documento obligatorio.',
                'icono' => 'folder-x',
                'definicion' => [
                    'fuente' => 'expedientes',
                    'columnas' => $col('matricula', 'alumno', 'grupo', 'completitud', 'por_validar', 'lista_faltantes'),
                    'filtros' => [
                        ['campo' => 'estado', 'operador' => 'en', 'valor' => ['Incompleto', 'Sin documentos']],
                        ['campo' => 'estatus', 'operador' => 'en', 'valor' => ['Activo']],
                    ],
                    'orden' => [['campo' => 'completitud', 'direccion' => 'asc'], ['campo' => 'alumno', 'direccion' => 'asc']],
                    'agrupar' => 'nivel',
                    'totales' => false,
                    'diseno' => $this->diseno('Expedientes incompletos', 'Documentos obligatorios faltantes por alumno', 'horizontal', 'pizarra', ['tipo' => 'barras', 'campo' => 'grupo', 'valor' => 'conteo']),
                ],
            ],
            [
                'clave' => 'directorio-tutores',
                'nombre' => 'Directorio de tutores',
                'descripcion' => 'Tutores de alumnos activos con teléfono, correo y grupos.',
                'icono' => 'contact-round',
                'definicion' => [
                    'fuente' => 'tutores',
                    'columnas' => $col('nombre_lista', 'parentesco', 'telefono', 'correo', 'alumnos', 'grupos'),
                    'filtros' => [['campo' => 'alumnos_activos', 'operador' => 'mayor', 'valor' => 0]],
                    'orden' => [['campo' => 'nombre_lista', 'direccion' => 'asc']],
                    'agrupar' => null,
                    'totales' => false,
                    'diseno' => [...$this->diseno('Directorio de tutores', 'Contacto de madres, padres y tutores', 'horizontal', 'bosque', ['tipo' => 'ninguna', 'campo' => '', 'valor' => 'conteo']), 'densidad' => 'compacta'],
                ],
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $definicion
     */
    private function disponible(User $usuario, array $definicion): bool
    {
        $fuente = $this->catalogo->fuente((string) $definicion['fuente']);

        if ($fuente === null || ! $this->catalogo->puedeFuente($usuario, $fuente)) {
            return false;
        }

        $grafica = $definicion['diseno']['grafica'] ?? [];
        $campos = array_filter([
            ...array_column($definicion['columnas'], 'campo'),
            ...array_column($definicion['filtros'], 'campo'),
            ...array_column($definicion['orden'], 'campo'),
            $definicion['agrupar'] ?? null,
            ($grafica['tipo'] ?? 'ninguna') !== 'ninguna' ? ($grafica['campo'] ?? null) : null,
            ($grafica['valor'] ?? 'conteo') !== 'conteo' ? ($grafica['valor'] ?? null) : null,
        ]);

        foreach ($campos as $campo) {
            if (! isset($fuente['campos'][$campo]) || ! $this->catalogo->puedeCampo($usuario, $fuente['campos'][$campo])) {
                return false;
            }
        }

        return true;
    }

    /**
     * @param  array{tipo: string, campo: string, valor: string}  $grafica
     * @return array<string, mixed>
     */
    private function diseno(string $titulo, string $subtitulo, string $orientacion, string $color, array $grafica): array
    {
        return [
            ...$this->motor->disenoPorDefecto(),
            'titulo' => $titulo,
            'subtitulo' => $subtitulo,
            'orientacion' => $orientacion,
            'color' => $color,
            'grafica' => $grafica,
        ];
    }
}
