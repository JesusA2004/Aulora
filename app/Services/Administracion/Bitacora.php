<?php

namespace App\Services\Administracion;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;

/**
 * Registro explícito en la bitácora de auditoría (App\Models\Actividad). La
 * institución se toma del contexto activo; en la plataforma queda en null.
 */
final class Bitacora
{
    /**
     * @param  array{attributes?: array<string, mixed>, old?: array<string, mixed>}  $cambios
     * @param  array<string, mixed>  $propiedades
     */
    public static function registrar(
        string $modulo,
        string $descripcion,
        ?Model $sujeto = null,
        string $evento = 'updated',
        array $cambios = [],
        array $propiedades = [],
    ): void {
        $registro = activity($modulo)->event($evento)->withProperties($propiedades);

        if ($sujeto !== null) {
            $registro->performedOn($sujeto);
        }

        $usuario = auth()->user();

        if ($usuario instanceof User) {
            $registro->causedBy($usuario);
        }

        if ($cambios !== []) {
            $registro->withChanges($cambios);
        }

        $registro->log($descripcion);
    }

    /**
     * Cambios pendientes de un modelo (llamar antes de guardar).
     *
     * @param  list<string>  $ocultos
     * @return array{attributes?: array<string, mixed>, old?: array<string, mixed>}
     */
    public static function cambios(Model $modelo, array $ocultos = []): array
    {
        $nuevos = array_diff_key($modelo->getDirty(), array_flip($ocultos));

        if ($nuevos === []) {
            return [];
        }

        $anteriores = [];

        foreach (array_keys($nuevos) as $clave) {
            $anteriores[$clave] = $modelo->getRawOriginal($clave);
        }

        return ['attributes' => $nuevos, 'old' => $anteriores];
    }
}
