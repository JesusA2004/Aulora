<?php

namespace App\Policies;

use App\Enums\Modulo;
use App\Models\Documento;
use App\Models\User;
use App\Support\Tenancy\InstitucionActual;

/**
 * Acceso a documentos de expedientes. La institución ya la garantiza el scope
 * global (otra institución → 404); aquí se verifica el permiso y que el
 * módulo del dueño (alumnos o personal) esté contratado.
 */
class DocumentoPolicy
{
    /**
     * @param  'alumno'|'empleado'|string  $tipo
     */
    public static function puedeEnTipo(User $usuario, string $tipo, string $permiso): bool
    {
        $institucion = app(InstitucionActual::class)->obtener();

        if ($institucion === null || ! $usuario->can($permiso)) {
            return false;
        }

        return match ($tipo) {
            'alumno' => $institucion->tieneModulo(Modulo::ControlEscolar) && $usuario->can('alumnos.ver'),
            'empleado' => $institucion->tieneModulo(Modulo::RecursosHumanos) && $usuario->can('personal.ver'),
            default => false,
        };
    }

    public function view(User $usuario, Documento $documento): bool
    {
        return self::puedeEnTipo($usuario, $documento->documentable_type, 'expedientes.ver');
    }

    public function validar(User $usuario, Documento $documento): bool
    {
        return self::puedeEnTipo($usuario, $documento->documentable_type, 'expedientes.validar');
    }

    public function reemplazar(User $usuario, Documento $documento): bool
    {
        return self::puedeEnTipo($usuario, $documento->documentable_type, 'expedientes.subir');
    }

    public function delete(User $usuario, Documento $documento): bool
    {
        return self::puedeEnTipo($usuario, $documento->documentable_type, 'expedientes.eliminar');
    }
}
