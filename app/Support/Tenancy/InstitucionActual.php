<?php

namespace App\Support\Tenancy;

use App\Models\Concerns\PerteneceAInstitucion;
use App\Models\Institucion;
use Closure;
use LogicException;

/**
 * Institución (tenant) de la petición, el job o el comando en curso.
 *
 * Es la única fuente de verdad del aislamiento: el scope global
 * {@see PerteneceAInstitucion} filtra con ella y los
 * modelos nuevos toman de aquí su `institucion_id`. Sin institución activa,
 * las consultas de modelos institucionales no devuelven nada.
 */
final class InstitucionActual
{
    private ?Institucion $institucion = null;

    private bool $sinAislamiento = false;

    public function establecer(?Institucion $institucion): void
    {
        $this->institucion = $institucion;

        if (function_exists('setPermissionsTeamId')) {
            setPermissionsTeamId($institucion?->id);
        }
    }

    public function obtener(): ?Institucion
    {
        return $this->institucion;
    }

    public function obtenerOFallar(): Institucion
    {
        return $this->institucion ?? throw new LogicException('No hay una institución activa en este contexto.');
    }

    public function id(): ?int
    {
        return $this->institucion?->id;
    }

    public function existe(): bool
    {
        return $this->institucion !== null;
    }

    public function aislamientoDesactivado(): bool
    {
        return $this->sinAislamiento;
    }

    /**
     * Ejecuta el callback dentro de otra institución y restaura la anterior.
     *
     * @template T
     *
     * @param  Closure(): T  $callback
     * @return T
     */
    public function dentroDe(Institucion $institucion, Closure $callback): mixed
    {
        $anterior = $this->institucion;
        $this->establecer($institucion);

        try {
            return $callback();
        } finally {
            $this->establecer($anterior);
        }
    }

    /**
     * Solo para la administración global (estadísticas de plataforma): consulta
     * datos de todas las instituciones. Nunca usarlo en rutas institucionales.
     *
     * @template T
     *
     * @param  Closure(): T  $callback
     * @return T
     */
    public function sinAislamiento(Closure $callback): mixed
    {
        $anterior = $this->sinAislamiento;
        $this->sinAislamiento = true;

        try {
            return $callback();
        } finally {
            $this->sinAislamiento = $anterior;
        }
    }

    /**
     * Prefijo de caché propio de la institución activa.
     */
    public function claveCache(string $clave): string
    {
        return sprintf('institucion:%s:%s', $this->id() ?? 'plataforma', $clave);
    }

    /**
     * Carpeta privada de archivos de la institución activa.
     */
    public function rutaArchivos(string $subcarpeta = ''): string
    {
        return trim(sprintf('instituciones/%d/%s', $this->obtenerOFallar()->id, trim($subcarpeta, '/')), '/');
    }
}
