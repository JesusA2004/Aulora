<?php

namespace App\Services\Reportes;

use App\Models\ReporteGuardado;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Motor de los reportes configurables. Valida una definición contra el
 * catálogo cerrado y la ejecuta con datos actuales.
 *
 * El permiso de la fuente, el de cada campo y el módulo se revisan en CADA
 * ejecución (vista previa, PDF y Excel), no solo al guardar: si a alguien le
 * retiran un permiso, su reporte deja de traer ese dato. Un campo sin permiso
 * tampoco filtra, ordena, agrupa ni grafica, porque esos usos revelarían su
 * valor.
 *
 * @phpstan-import-type Campo from CatalogoReportes
 *
 * @phpstan-type Columna array{campo: string, etiqueta: string}
 * @phpstan-type Filtro array{campo: string, operador: string, valor: mixed}
 * @phpstan-type Orden array{campo: string, direccion: string}
 * @phpstan-type Definicion array{fuente: string, columnas: list<Columna>, filtros: list<Filtro>, orden: list<Orden>, agrupar: string|null, totales: bool, diseno: array<string, mixed>}
 * @phpstan-type Celda string|int|float|null
 * @phpstan-type Grupo array{etiqueta: string, conteo: int, subtotales: list<Celda>}
 * @phpstan-type Grafica array{tipo: string, titulo: string, serie: string, moneda: bool, puntos: list<array{etiqueta: string, valor: float}>}
 * @phpstan-type Resultado array{titulo: string, subtitulo: string, fuente: string, fuente_etiqueta: string, columnas: list<array{clave: string, etiqueta: string, tipo: string, agregado: string|null}>, filas: list<list<Celda>>, grupos: list<Grupo>|null, agrupado_por: string|null, total: int, totales: list<Celda>|null, grafica: Grafica|null, avisos: list<string>, omitidas: list<string>, filtros_texto: list<string>, diseno: array<string, mixed>, generado: string}
 */
class MotorReportes
{
    /** Operadores permitidos por tipo de campo. */
    public const OPERADORES = [
        'texto' => ['contiene', 'es', 'no_es', 'en', 'vacio', 'no_vacio'],
        'numero' => ['igual', 'mayor', 'menor', 'entre', 'vacio', 'no_vacio'],
        'moneda' => ['igual', 'mayor', 'menor', 'entre', 'vacio', 'no_vacio'],
        'porcentaje' => ['igual', 'mayor', 'menor', 'entre', 'vacio', 'no_vacio'],
        'fecha' => ['entre', 'desde', 'hasta', 'vacio', 'no_vacio'],
        'catalogo' => ['en', 'no_en', 'vacio', 'no_vacio'],
        'mes' => [],
    ];

    public const ETIQUETAS_OPERADOR = [
        'contiene' => 'contiene', 'es' => 'es', 'no_es' => 'no es', 'en' => 'es', 'no_en' => 'no es',
        'vacio' => 'está vacío', 'no_vacio' => 'tiene dato', 'igual' => 'igual a', 'mayor' => 'mayor que',
        'menor' => 'menor que', 'entre' => 'entre', 'desde' => 'desde', 'hasta' => 'hasta',
    ];

    public const TAMANOS = ['carta' => 'Letter', 'a4' => 'A4', 'oficio' => 'Legal'];

    public const GRAFICAS = ['ninguna', 'barras', 'pastel', 'lineas'];

    private const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

    public function __construct(private readonly CatalogoReportes $catalogo) {}

    /**
     * @return array<string, mixed>
     */
    public function disenoPorDefecto(): array
    {
        return [
            'titulo' => '',
            'subtitulo' => '',
            'orientacion' => 'horizontal',
            'tamano' => 'carta',
            'color' => 'bosque',
            'densidad' => 'normal',
            'encabezado' => true,
            'mostrar_filtros' => true,
            'grafica' => ['tipo' => 'ninguna', 'campo' => '', 'valor' => 'conteo'],
        ];
    }

    /**
     * Valida una definición que llega del navegador. Rechaza cualquier clave
     * fuera del catálogo, operador inválido o campo sin permiso.
     *
     * @param  array<string, mixed>  $datos
     * @return Definicion
     *
     * @throws ValidationException
     */
    public function normalizar(array $datos, User $usuario): array
    {
        $clave = is_string($datos['fuente'] ?? null) ? $datos['fuente'] : '';
        $fuente = $this->catalogo->fuente($clave);

        if ($fuente === null) {
            throw ValidationException::withMessages(['fuente' => 'Elige una fuente de datos válida.']);
        }

        if (! $this->catalogo->puedeFuente($usuario, $fuente)) {
            throw ValidationException::withMessages(['fuente' => 'No tienes acceso a esta fuente de datos.']);
        }

        $campos = $fuente['campos'];
        $exigir = function (mixed $campo, string $error) use ($campos, $usuario): string {
            if (! is_string($campo) || ! isset($campos[$campo])) {
                throw ValidationException::withMessages([$error => 'Hay un campo que no existe en esta fuente.']);
            }

            if (! $this->catalogo->puedeCampo($usuario, $campos[$campo])) {
                throw ValidationException::withMessages([$error => sprintf('No tienes permiso para usar el campo «%s».', $campos[$campo]['etiqueta'])]);
            }

            return $campo;
        };

        $columnas = [];
        $vistas = [];

        foreach ($this->lista($datos['columnas'] ?? []) as $entrada) {
            $campo = $exigir(is_array($entrada) ? ($entrada['campo'] ?? null) : $entrada, 'columnas');

            if (isset($vistas[$campo])) {
                continue;
            }

            $vistas[$campo] = true;
            $etiqueta = is_array($entrada) && is_string($entrada['etiqueta'] ?? null) ? mb_substr(trim($entrada['etiqueta']), 0, 60) : '';
            $columnas[] = ['campo' => $campo, 'etiqueta' => $etiqueta === $campos[$campo]['etiqueta'] ? '' : $etiqueta];
        }

        if ($columnas === []) {
            throw ValidationException::withMessages(['columnas' => 'Agrega al menos una columna al reporte.']);
        }

        $limite = (int) config('reportes.limites.columnas', 30);

        if (count($columnas) > $limite) {
            throw ValidationException::withMessages(['columnas' => sprintf('El reporte admite hasta %d columnas.', $limite)]);
        }

        $entradaFiltros = $this->lista($datos['filtros'] ?? []);
        $limite = (int) config('reportes.limites.filtros', 12);

        if (count($entradaFiltros) > $limite) {
            throw ValidationException::withMessages(['filtros' => sprintf('El reporte admite hasta %d filtros.', $limite)]);
        }

        $filtros = [];

        foreach ($entradaFiltros as $filtro) {
            $filtro = is_array($filtro) ? $filtro : [];
            $campo = $exigir($filtro['campo'] ?? null, 'filtros');
            $tipo = $campos[$campo]['tipo'];
            $operador = $filtro['operador'] ?? null;

            if (! is_string($operador) || ! in_array($operador, self::OPERADORES[$tipo] ?? [], true)) {
                throw ValidationException::withMessages(['filtros' => sprintf('El filtro de «%s» usa una condición no permitida.', $campos[$campo]['etiqueta'])]);
            }

            $filtros[] = ['campo' => $campo, 'operador' => $operador, 'valor' => $this->valorFiltro($operador, $filtro['valor'] ?? null, $tipo, $campos[$campo]['etiqueta'])];
        }

        $orden = [];

        foreach ($this->lista($datos['orden'] ?? []) as $criterio) {
            $criterio = is_array($criterio) ? $criterio : [];
            $orden[] = ['campo' => $exigir($criterio['campo'] ?? null, 'orden'), 'direccion' => ($criterio['direccion'] ?? 'asc') === 'desc' ? 'desc' : 'asc'];
        }

        $agrupar = $datos['agrupar'] ?? null;
        $agrupar = is_string($agrupar) && $agrupar !== '' ? $exigir($agrupar, 'agrupar') : null;

        return [
            'fuente' => $clave,
            'columnas' => $columnas,
            'filtros' => $filtros,
            'orden' => array_slice($orden, 0, (int) config('reportes.limites.orden', 3)),
            'agrupar' => $agrupar,
            'totales' => (bool) ($datos['totales'] ?? false),
            'diseno' => $this->normalizarDiseno(is_array($datos['diseno'] ?? null) ? $datos['diseno'] : [], $campos, $exigir),
        ];
    }

    /**
     * Ejecuta una definición con datos actuales. Lo que el usuario ya no puede
     * ver se omite y se avisa; nunca se devuelve ni se usa.
     *
     * @param  array<string, mixed>  $definicion
     * @param  int|null  $limite  Renglones a devolver (los totales siempre son del universo completo).
     * @return Resultado
     *
     * @throws AuthorizationException
     */
    public function ejecutar(array $definicion, User $usuario, ?int $limite = null): array
    {
        $clave = is_string($definicion['fuente'] ?? null) ? $definicion['fuente'] : '';
        $fuente = $this->catalogo->fuente($clave);

        if ($fuente === null || ! $usuario->can('reportes.ver') || ! $this->catalogo->puedeFuente($usuario, $fuente)) {
            throw new AuthorizationException('No tienes acceso a esta fuente de datos.');
        }

        $campos = $fuente['campos'];
        $disponible = fn (mixed $campo): bool => is_string($campo) && isset($campos[$campo]) && $this->catalogo->puedeCampo($usuario, $campos[$campo]);
        $avisos = [];

        $columnas = [];
        $omitidas = [];

        foreach ($this->lista($definicion['columnas'] ?? []) as $entrada) {
            $campo = is_array($entrada) ? ($entrada['campo'] ?? null) : $entrada;

            if ($disponible($campo)) {
                $etiqueta = is_array($entrada) && is_string($entrada['etiqueta'] ?? null) && trim($entrada['etiqueta']) !== '' ? trim($entrada['etiqueta']) : $campos[$campo]['etiqueta'];
                $columnas[] = ['clave' => (string) $campo, 'etiqueta' => $etiqueta, 'tipo' => $campos[$campo]['tipo'], 'agregado' => $campos[$campo]['agregado']];
            } elseif (is_string($campo) && isset($campos[$campo])) {
                $omitidas[] = $campos[$campo]['etiqueta'];
            }
        }

        if ($omitidas !== []) {
            $avisos[] = sprintf('No tienes permiso para ver: %s. Esas columnas se omitieron.', implode(', ', $omitidas));
        }

        $filtros = [];

        foreach ($this->lista($definicion['filtros'] ?? []) as $filtro) {
            if (is_array($filtro) && $disponible($filtro['campo'] ?? null)) {
                $filtros[] = $filtro;
            } elseif (is_array($filtro)) {
                $avisos[] = 'Un filtro usa un campo que ya no puedes consultar y no se aplicó.';
            }
        }

        $orden = array_values(array_filter($this->lista($definicion['orden'] ?? []), fn (mixed $o): bool => is_array($o) && $disponible($o['campo'] ?? null)));
        $agrupar = $definicion['agrupar'] ?? null;

        if ($agrupar !== null && ! $disponible($agrupar)) {
            $agrupar = null;
            $avisos[] = 'La agrupación usa un campo que ya no puedes consultar y no se aplicó.';
        }

        $diseno = array_replace($this->disenoPorDefecto(), is_array($definicion['diseno'] ?? null) ? $definicion['diseno'] : []);
        $grafica = is_array($diseno['grafica'] ?? null) ? $diseno['grafica'] : [];
        $tipoGrafica = in_array($grafica['tipo'] ?? null, self::GRAFICAS, true) ? $grafica['tipo'] : 'ninguna';
        $campoGrafica = $grafica['campo'] ?? null;
        $valorGrafica = $grafica['valor'] ?? 'conteo';

        if ($tipoGrafica !== 'ninguna' && (! $disponible($campoGrafica) || ($valorGrafica !== 'conteo' && ! $disponible($valorGrafica)))) {
            $tipoGrafica = 'ninguna';
            $avisos[] = 'La gráfica usa un campo que ya no puedes consultar y no se incluyó.';
        }

        $necesarios = array_values(array_unique(array_filter([
            ...array_column($columnas, 'clave'),
            ...array_map(fn (array $f): string => (string) $f['campo'], $filtros),
            ...array_map(fn (array $o): string => (string) $o['campo'], $orden),
            (string) $agrupar,
            ...($tipoGrafica !== 'ninguna' ? [(string) $campoGrafica, $valorGrafica === 'conteo' ? '' : (string) $valorGrafica] : []),
        ])));

        $consulta = ($fuente['consulta'])($necesarios);
        $this->filtrarEnBaseDeDatos($consulta, $filtros, $campos);

        $registros = [];

        foreach ($consulta->lazyById(500) as $modelo) {
            $registro = [];

            foreach ($necesarios as $campo) {
                $registro[$campo] = $this->valorSeguro($campos[$campo]['valor'], $modelo, $campo, $clave);
            }

            if ($this->cumple($registro, $filtros)) {
                $registros[] = $registro;
            }
        }

        $criterios = $agrupar !== null ? [['campo' => $agrupar, 'direccion' => 'asc'], ...$orden] : $orden;
        $this->ordenar($registros, $criterios);

        $claves = array_column($columnas, 'clave');
        $todas = array_map(fn (array $r): array => array_map(fn (string $c) => $r[$c] ?? null, $claves), $registros);
        $grupos = $agrupar !== null ? $this->grupos($registros, $todas, $agrupar, $columnas, $campos[$agrupar]['tipo']) : null;

        $titulo = is_string($diseno['titulo'] ?? null) && trim($diseno['titulo']) !== '' ? trim($diseno['titulo']) : sprintf('Reporte de %s', mb_strtolower($fuente['etiqueta']));

        return [
            'titulo' => $titulo,
            'subtitulo' => is_string($diseno['subtitulo'] ?? null) ? trim($diseno['subtitulo']) : '',
            'fuente' => $clave,
            'fuente_etiqueta' => $fuente['etiqueta'],
            'columnas' => $columnas,
            'filas' => $limite === null ? $todas : array_slice($todas, 0, $limite),
            'grupos' => $grupos,
            'agrupado_por' => $agrupar !== null ? $campos[$agrupar]['etiqueta'] : null,
            'total' => count($todas),
            'totales' => ($definicion['totales'] ?? false) ? $this->totales($columnas, $todas) : null,
            'grafica' => $tipoGrafica !== 'ninguna' ? $this->grafica($registros, (string) $campoGrafica, $valorGrafica === 'conteo' ? null : (string) $valorGrafica, $campos, $tipoGrafica) : null,
            'avisos' => array_values(array_unique($avisos)),
            'omitidas' => $omitidas,
            'filtros_texto' => array_map(fn (array $f): string => $this->filtroATexto($f, $campos[(string) $f['campo']]), $filtros),
            'diseno' => $diseno,
            'generado' => now('America/Mexico_City')->format('d/m/Y H:i'),
        ];
    }

    /**
     * @param  array<string, mixed>  $definicion
     *
     * @throws ValidationException
     */
    public function guardar(User $usuario, string $nombre, array $definicion, bool $compartido, ?ReporteGuardado $reporte = null): ReporteGuardado
    {
        $normalizada = $this->normalizar($definicion, $usuario);
        $nombre = mb_substr(trim($nombre), 0, 120);

        $repetido = ReporteGuardado::query()
            ->where('user_id', $usuario->id)
            ->where('nombre', $nombre)
            ->when($reporte !== null, fn (Builder $q) => $q->whereKeyNot($reporte?->id))
            ->exists();

        if ($repetido) {
            throw ValidationException::withMessages(['nombre' => 'Ya tienes un reporte con ese nombre.']);
        }

        $reporte ??= new ReporteGuardado(['user_id' => $usuario->id]);
        $reporte->fill(['nombre' => $nombre, 'fuente' => $normalizada['fuente'], 'definicion' => $normalizada, 'compartido' => $compartido])->save();

        return $reporte;
    }

    /**
     * Copia un reporte (propio o compartido) a los reportes del usuario.
     */
    public function duplicar(ReporteGuardado $reporte, User $usuario): ReporteGuardado
    {
        $base = sprintf('%s (copia)', mb_substr($reporte->nombre, 0, 105));
        $nombre = $base;
        $n = 2;

        while (ReporteGuardado::query()->where('user_id', $usuario->id)->where('nombre', $nombre)->exists()) {
            $nombre = sprintf('%s %d', $base, $n++);
        }

        return ReporteGuardado::query()->create([
            'user_id' => $usuario->id,
            'nombre' => $nombre,
            'fuente' => $reporte->fuente,
            'definicion' => $reporte->definicion,
            'compartido' => false,
        ]);
    }

    /**
     * Texto de una celda para pantalla y PDF (Excel recibe el valor crudo).
     */
    public static function formatear(mixed $valor, string $tipo): string
    {
        if ($valor === null || $valor === '') {
            return '—';
        }

        return match ($tipo) {
            'fecha' => self::fechaCorta((string) $valor),
            'mes' => self::mes((string) $valor),
            'moneda' => ((float) $valor < 0 ? '-$' : '$').number_format(abs((float) $valor), 2),
            'porcentaje' => self::numero((float) $valor).' %',
            'numero' => self::numero((float) $valor),
            default => (string) $valor,
        };
    }

    public static function mes(string $valor): string
    {
        if (preg_match('/^(\d{4})-(\d{2})$/', $valor, $m) !== 1) {
            return $valor;
        }

        return sprintf('%s %s', self::MESES[((int) $m[2]) - 1] ?? $m[2], $m[1]);
    }

    public static function numero(float $valor): string
    {
        return number_format($valor, floor($valor) === $valor ? 0 : 1);
    }

    private static function fechaCorta(string $valor): string
    {
        try {
            return CarbonImmutable::parse($valor)->format('d/m/Y');
        } catch (Throwable) {
            return $valor;
        }
    }

    /**
     * @param  array<string, mixed>  $diseno
     * @param  array<string, Campo>  $campos
     * @return array<string, mixed>
     */
    private function normalizarDiseno(array $diseno, array $campos, callable $exigir): array
    {
        $base = $this->disenoPorDefecto();
        $colores = (array) config('reportes.colores', []);
        $texto = fn (string $clave, int $max): string => is_string($diseno[$clave] ?? null) ? mb_substr(trim($diseno[$clave]), 0, $max) : '';
        $entrada = is_array($diseno['grafica'] ?? null) ? $diseno['grafica'] : [];
        $tipo = in_array($entrada['tipo'] ?? null, self::GRAFICAS, true) ? $entrada['tipo'] : 'ninguna';
        $grafica = $base['grafica'];

        if ($tipo !== 'ninguna') {
            $campo = $exigir($entrada['campo'] ?? null, 'diseno.grafica');
            $valor = ($entrada['valor'] ?? 'conteo') === 'conteo' ? 'conteo' : $exigir($entrada['valor'] ?? null, 'diseno.grafica');

            if ($valor !== 'conteo' && ! in_array($campos[$valor]['tipo'], ['numero', 'moneda'], true)) {
                throw ValidationException::withMessages(['diseno.grafica' => 'La gráfica solo puede sumar campos numéricos o de dinero.']);
            }

            $grafica = ['tipo' => $tipo, 'campo' => $campo, 'valor' => $valor];
        }

        return [
            'titulo' => $texto('titulo', 120),
            'subtitulo' => $texto('subtitulo', 200),
            'orientacion' => in_array($diseno['orientacion'] ?? null, ['horizontal', 'vertical'], true) ? $diseno['orientacion'] : $base['orientacion'],
            'tamano' => isset(self::TAMANOS[$diseno['tamano'] ?? '']) ? $diseno['tamano'] : $base['tamano'],
            'color' => is_string($diseno['color'] ?? null) && isset($colores[$diseno['color']]) ? $diseno['color'] : $base['color'],
            'densidad' => in_array($diseno['densidad'] ?? null, ['compacta', 'normal', 'amplia'], true) ? $diseno['densidad'] : 'normal',
            'encabezado' => (bool) ($diseno['encabezado'] ?? true),
            'mostrar_filtros' => (bool) ($diseno['mostrar_filtros'] ?? true),
            'grafica' => $grafica,
        ];
    }

    /**
     * @throws ValidationException
     */
    private function valorFiltro(string $operador, mixed $valor, string $tipo, string $etiqueta): mixed
    {
        if (in_array($operador, ['vacio', 'no_vacio'], true)) {
            return null;
        }

        $falta = ValidationException::withMessages(['filtros' => sprintf('Completa el valor del filtro de «%s».', $etiqueta)]);

        if (in_array($operador, ['en', 'no_en'], true)) {
            $lista = array_values(array_unique(array_filter(array_map(fn ($v) => is_scalar($v) ? mb_substr(trim((string) $v), 0, 150) : '', is_array($valor) ? $valor : explode(',', is_scalar($valor) ? (string) $valor : '')), fn (string $v) => $v !== '')));

            return $lista === [] ? throw $falta : array_slice($lista, 0, 100);
        }

        $normaliza = function (mixed $v) use ($tipo, $falta, $etiqueta): string|float {
            if (! is_scalar($v) || trim((string) $v) === '') {
                throw $falta;
            }

            if ($tipo === 'fecha') {
                if (preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $v) !== 1) {
                    throw ValidationException::withMessages(['filtros' => sprintf('La fecha del filtro de «%s» no es válida.', $etiqueta)]);
                }

                return (string) $v;
            }

            if (in_array($tipo, ['numero', 'moneda', 'porcentaje'], true)) {
                if (! is_numeric($v)) {
                    throw ValidationException::withMessages(['filtros' => sprintf('El filtro de «%s» requiere un número.', $etiqueta)]);
                }

                return (float) $v;
            }

            return mb_substr(trim((string) $v), 0, 150);
        };

        if ($operador === 'entre') {
            $valores = is_array($valor) ? array_values($valor) : [];
            $rango = [$normaliza($valores[0] ?? null), $normaliza($valores[1] ?? null)];
            sort($rango);

            return $rango;
        }

        return $normaliza($valor);
    }

    /**
     * Los filtros sobre columnas propias de la tabla base se aplican también en
     * SQL para leer menos renglones. El filtro en PHP se vuelve a evaluar
     * después, así que el resultado no depende del motor de base de datos.
     *
     * @param  Builder<Model>  $consulta
     * @param  list<array<string, mixed>>  $filtros
     * @param  array<string, Campo>  $campos
     */
    private function filtrarEnBaseDeDatos(Builder $consulta, array $filtros, array $campos): void
    {
        foreach ($filtros as $filtro) {
            $campo = $campos[(string) $filtro['campo']];
            $columna = $campo['columna'];
            $valor = $filtro['valor'] ?? null;

            if ($columna === null) {
                continue;
            }

            $numerico = in_array($campo['tipo'], ['numero', 'moneda', 'porcentaje', 'fecha'], true);

            match (true) {
                $numerico && $filtro['operador'] === 'igual' => $consulta->where($columna, '=', $valor),
                $numerico && $filtro['operador'] === 'mayor' => $consulta->where($columna, '>', $valor),
                $numerico && $filtro['operador'] === 'menor' => $consulta->where($columna, '<', $valor),
                $numerico && $filtro['operador'] === 'entre' && is_array($valor) => $consulta->whereBetween($columna, $campo['tipo'] === 'fecha' ? [$valor[0], $valor[1].' 23:59:59'] : $valor),
                $campo['tipo'] === 'fecha' && $filtro['operador'] === 'desde' => $consulta->where($columna, '>=', $valor),
                $campo['tipo'] === 'fecha' && $filtro['operador'] === 'hasta' => $consulta->where($columna, '<=', $valor.' 23:59:59'),
                default => null,
            };
        }
    }

    /**
     * @param  array<string, mixed>  $registro
     * @param  list<array<string, mixed>>  $filtros
     */
    private function cumple(array $registro, array $filtros): bool
    {
        foreach ($filtros as $filtro) {
            $valor = $registro[(string) $filtro['campo']] ?? null;
            $vacio = $valor === null || $valor === '';
            $objetivo = $filtro['valor'] ?? null;
            $texto = mb_strtolower(is_scalar($valor) ? (string) $valor : '');
            $lista = fn (): array => array_map(fn ($v) => mb_strtolower((string) $v), (array) $objetivo);

            $pasa = match ($filtro['operador'] ?? null) {
                'vacio' => $vacio,
                'no_vacio' => ! $vacio,
                'es' => $texto === mb_strtolower((string) $objetivo),
                'no_es' => $texto !== mb_strtolower((string) $objetivo),
                'contiene' => ! $vacio && str_contains($texto, mb_strtolower((string) $objetivo)),
                'en' => ! $vacio && in_array($texto, $lista(), true),
                'no_en' => ! in_array($texto, $lista(), true),
                'igual' => ! $vacio && abs((float) $valor - (float) $objetivo) < 0.005,
                'mayor' => ! $vacio && (float) $valor > (float) $objetivo,
                'menor' => ! $vacio && (float) $valor < (float) $objetivo,
                'desde' => ! $vacio && (string) $valor >= (string) $objetivo,
                'hasta' => ! $vacio && (string) $valor <= (string) $objetivo,
                'entre' => ! $vacio && $this->dentroDeRango($valor, (array) $objetivo),
                default => false,
            };

            if (! $pasa) {
                return false;
            }
        }

        return true;
    }

    /**
     * @param  array<int|string, mixed>  $rango
     */
    private function dentroDeRango(mixed $valor, array $rango): bool
    {
        [$desde, $hasta] = [$rango[0] ?? null, $rango[1] ?? null];

        return is_numeric($desde) && is_numeric($valor)
            ? (float) $valor >= (float) $desde && (float) $valor <= (float) $hasta
            : (string) $valor >= (string) $desde && (string) $valor <= (string) $hasta;
    }

    /**
     * @param  list<array<string, mixed>>  $registros
     * @param  list<mixed>  $orden
     */
    private function ordenar(array &$registros, array $orden): void
    {
        if ($orden === []) {
            return;
        }

        $colador = class_exists(\Collator::class) ? new \Collator('es_MX') : null;

        usort($registros, function (array $a, array $b) use ($orden, $colador): int {
            foreach ($orden as $criterio) {
                $criterio = (array) $criterio;
                $campo = (string) ($criterio['campo'] ?? '');
                $x = $a[$campo] ?? null;
                $y = $b[$campo] ?? null;
                $desc = ($criterio['direccion'] ?? 'asc') === 'desc';

                // Los vacíos siempre al final, sin importar la dirección.
                $comparacion = match (true) {
                    $x === $y => 0,
                    $x === null || $x === '' => 1,
                    $y === null || $y === '' => -1,
                    is_string($x) && is_string($y) => ($desc ? -1 : 1) * ($colador?->compare($x, $y) ?: strcmp(mb_strtolower($x), mb_strtolower($y))),
                    default => ($desc ? -1 : 1) * ($x <=> $y),
                };

                if ($comparacion !== 0) {
                    return $comparacion;
                }
            }

            return 0;
        });
    }

    /**
     * Grupos consecutivos (los registros ya vienen ordenados por el campo).
     *
     * @param  list<array<string, mixed>>  $registros
     * @param  list<list<mixed>>  $filas
     * @param  list<array{clave: string, etiqueta: string, tipo: string, agregado: string|null}>  $columnas
     * @return list<Grupo>
     */
    private function grupos(array $registros, array $filas, string $campo, array $columnas, string $tipo): array
    {
        $grupos = [];
        $actual = null;
        $miembros = [];

        $cerrar = function () use (&$grupos, &$actual, &$miembros, $columnas, $tipo): void {
            if ($miembros === []) {
                return;
            }

            $grupos[] = [
                'etiqueta' => $actual === null || $actual === '' ? 'Sin dato' : self::formatear($actual, $tipo),
                'conteo' => count($miembros),
                'subtotales' => $this->totales($columnas, $miembros, false),
            ];
        };

        foreach ($registros as $i => $registro) {
            $valor = $registro[$campo] ?? null;

            if ($miembros !== [] && $valor !== $actual) {
                $cerrar();
                $miembros = [];
            }

            $actual = $valor;
            $miembros[] = $filas[$i];
        }

        $cerrar();

        return $grupos;
    }

    /**
     * Suma o promedia cada columna según el catálogo (edad y porcentajes se promedian).
     *
     * @param  list<array{clave: string, etiqueta: string, tipo: string, agregado: string|null}>  $columnas
     * @param  list<list<mixed>>  $filas
     * @return list<string|int|float|null>
     */
    private function totales(array $columnas, array $filas, bool $conEtiqueta = true): array
    {
        $totales = [];

        foreach ($columnas as $i => $columna) {
            $valores = array_values(array_filter(array_column($filas, $i), fn ($v) => is_numeric($v)));

            $totales[] = match ($columna['agregado'] ?? null) {
                'suma' => round(array_sum(array_map('floatval', $valores)), 2),
                'promedio' => $valores === [] ? null : round(array_sum(array_map('floatval', $valores)) / count($valores), 1),
                default => null,
            };
        }

        if ($conEtiqueta && $totales !== [] && $totales[0] === null) {
            $totales[0] = 'Total';
        }

        return $totales;
    }

    /**
     * @param  list<array<string, mixed>>  $registros
     * @param  array<string, Campo>  $campos
     * @return Grafica
     */
    private function grafica(array $registros, string $campo, ?string $campoValor, array $campos, string $tipo): array
    {
        $tipoCampo = $campos[$campo]['tipo'];
        $acumulado = [];

        foreach ($registros as $registro) {
            $crudo = $registro[$campo] ?? null;
            $llave = $crudo === null || $crudo === '' ? "\u{10FFFF}" : (string) $crudo;
            $acumulado[$llave] = ($acumulado[$llave] ?? 0.0) + ($campoValor === null ? 1.0 : (float) ($registro[$campoValor] ?? 0));
        }

        $tipo === 'lineas' ? ksort($acumulado, SORT_STRING) : arsort($acumulado);

        $maximo = (int) config($tipo === 'pastel' ? 'reportes.limites.categorias_pastel' : 'reportes.limites.categorias_barras', 12);

        if ($tipo !== 'lineas' && count($acumulado) > $maximo) {
            $principales = array_slice($acumulado, 0, $maximo - 1, true);
            $principales['__otros'] = array_sum(array_slice($acumulado, $maximo - 1));
            $acumulado = $principales;
        }

        $puntos = [];

        foreach ($acumulado as $llave => $valor) {
            $etiqueta = match ((string) $llave) {
                "\u{10FFFF}" => 'Sin dato',
                '__otros' => 'Otros',
                default => self::formatear((string) $llave, $tipoCampo),
            };
            $puntos[] = ['etiqueta' => $etiqueta, 'valor' => round($valor, 2)];
        }

        $serie = $campoValor === null ? 'Registros' : $campos[$campoValor]['etiqueta'];

        return [
            'tipo' => $tipo,
            'titulo' => sprintf('%s por %s', $serie, mb_strtolower($campos[$campo]['etiqueta'])),
            'serie' => $serie,
            'moneda' => $campoValor !== null && $campos[$campoValor]['tipo'] === 'moneda',
            'puntos' => $puntos,
        ];
    }

    /**
     * @param  array<string, mixed>  $filtro
     * @param  Campo  $campo
     */
    private function filtroATexto(array $filtro, array $campo): string
    {
        $operador = (string) ($filtro['operador'] ?? '');
        $texto = sprintf('%s %s', $campo['etiqueta'], self::ETIQUETAS_OPERADOR[$operador] ?? '');
        $valor = $filtro['valor'] ?? null;

        if ($valor === null) {
            return $texto;
        }

        $formatea = fn (mixed $v): string => self::formatear($v, $campo['tipo'] === 'catalogo' ? 'texto' : $campo['tipo']);

        if ($operador === 'entre') {
            $rango = array_values((array) $valor);

            return sprintf('%s %s y %s', $texto, $formatea($rango[0] ?? null), $formatea($rango[1] ?? null));
        }

        $valores = array_map($formatea, (array) $valor);
        $ultimo = array_pop($valores);

        return sprintf('%s %s', $texto, $valores === [] ? $ultimo : implode(', ', $valores).' o '.$ultimo);
    }

    /**
     * Un dato inconsistente en un renglón no tumba el reporte: queda vacío y
     * se registra para corregirlo.
     */
    private function valorSeguro(callable $valor, Model $modelo, string $campo, string $fuente): string|int|float|null
    {
        try {
            $resultado = $valor($modelo);

            return is_scalar($resultado) && ! is_bool($resultado) ? $resultado : null;
        } catch (Throwable $e) {
            Log::warning('Reportes: no se pudo leer un campo.', ['fuente' => $fuente, 'campo' => $campo, 'id' => $modelo->getKey(), 'error' => $e::class]);

            return null;
        }
    }

    /**
     * @return list<mixed>
     */
    private function lista(mixed $valor): array
    {
        return is_array($valor) ? array_values($valor) : [];
    }
}
