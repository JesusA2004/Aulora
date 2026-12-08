<?php

namespace App\Support;

/**
 * Catálogo cerrado de permisos y roles base de cada institución. Los
 * permisos son globales; los roles existen por institución (equipos de
 * spatie/laravel-permission con `institucion_id`).
 */
final class Permisos
{
    /**
     * @var array<string, array{grupo: string, etiqueta: string}>
     */
    public const CATALOGO = [
        'alumnos.ver' => ['grupo' => 'Control escolar', 'etiqueta' => 'Consultar alumnos y expedientes'],
        'alumnos.crear' => ['grupo' => 'Control escolar', 'etiqueta' => 'Dar de alta alumnos'],
        'alumnos.editar' => ['grupo' => 'Control escolar', 'etiqueta' => 'Editar expedientes'],
        'alumnos.baja' => ['grupo' => 'Control escolar', 'etiqueta' => 'Dar de baja alumnos'],
        'alumnos.datos_sensibles' => ['grupo' => 'Control escolar', 'etiqueta' => 'Ver CURP, datos médicos y contacto de tutores'],
        'inscripciones.gestionar' => ['grupo' => 'Control escolar', 'etiqueta' => 'Inscribir y reinscribir'],
        'expedientes.ver' => ['grupo' => 'Expedientes', 'etiqueta' => 'Ver documentos de expedientes'],
        'expedientes.subir' => ['grupo' => 'Expedientes', 'etiqueta' => 'Subir documentos (foto o archivo)'],
        'expedientes.validar' => ['grupo' => 'Expedientes', 'etiqueta' => 'Validar o rechazar documentos'],
        'expedientes.eliminar' => ['grupo' => 'Expedientes', 'etiqueta' => 'Eliminar documentos'],
        'consentimientos.gestionar' => ['grupo' => 'Expedientes', 'etiqueta' => 'Recabar y revocar consentimientos de tratamiento de datos'],
        'personal.ver' => ['grupo' => 'Personal', 'etiqueta' => 'Consultar personal'],
        'personal.gestionar' => ['grupo' => 'Personal', 'etiqueta' => 'Dar de alta y editar personal'],
        'estructura.ver' => ['grupo' => 'Estructura académica', 'etiqueta' => 'Consultar planteles, ciclos, grados y grupos'],
        'estructura.gestionar' => ['grupo' => 'Estructura académica', 'etiqueta' => 'Administrar planteles, ciclos, grados y grupos'],
        'finanzas.ver' => ['grupo' => 'Finanzas', 'etiqueta' => 'Consultar estados de cuenta y cobranza'],
        'finanzas.cobrar' => ['grupo' => 'Finanzas', 'etiqueta' => 'Registrar pagos'],
        'finanzas.cancelar_pagos' => ['grupo' => 'Finanzas', 'etiqueta' => 'Cancelar pagos'],
        'finanzas.cargos' => ['grupo' => 'Finanzas', 'etiqueta' => 'Generar y cancelar cargos'],
        'finanzas.conceptos' => ['grupo' => 'Finanzas', 'etiqueta' => 'Administrar conceptos de cobro'],
        'finanzas.becas' => ['grupo' => 'Finanzas', 'etiqueta' => 'Otorgar becas y descuentos'],
        'inventario.ver' => ['grupo' => 'Inventario y caja', 'etiqueta' => 'Consultar productos y existencias'],
        'inventario.gestionar' => ['grupo' => 'Inventario y caja', 'etiqueta' => 'Administrar productos, entradas y ajustes de inventario'],
        'caja.operar' => ['grupo' => 'Inventario y caja', 'etiqueta' => 'Operar el punto de venta (vender y cobrar colegiaturas)'],
        'caja.cancelar' => ['grupo' => 'Inventario y caja', 'etiqueta' => 'Cancelar ventas'],
        'caja.supervisar' => ['grupo' => 'Inventario y caja', 'etiqueta' => 'Abrir, cerrar y revisar cortes de caja de todos'],
        'reportes.ver' => ['grupo' => 'Reportes', 'etiqueta' => 'Crear y consultar reportes'],
        'reportes.exportar' => ['grupo' => 'Reportes', 'etiqueta' => 'Exportar reportes a PDF y Excel'],
        'usuarios.gestionar' => ['grupo' => 'Administración', 'etiqueta' => 'Administrar usuarios y roles'],
        'institucion.configurar' => ['grupo' => 'Administración', 'etiqueta' => 'Configurar identidad y datos de la institución'],
        'auditoria.ver' => ['grupo' => 'Administración', 'etiqueta' => 'Consultar la bitácora de auditoría'],
    ];

    /**
     * Roles con los que nace cada institución.
     *
     * @var array<string, list<string>|'*'>
     */
    public const ROLES_BASE = [
        'Dirección' => '*',
        'Control escolar' => [
            'alumnos.ver', 'alumnos.crear', 'alumnos.editar', 'alumnos.baja', 'alumnos.datos_sensibles',
            'inscripciones.gestionar', 'estructura.ver', 'reportes.ver', 'reportes.exportar',
            'expedientes.ver', 'expedientes.subir', 'expedientes.validar', 'consentimientos.gestionar', 'personal.ver',
        ],
        'Caja' => ['alumnos.ver', 'finanzas.ver', 'finanzas.cobrar', 'reportes.ver', 'inventario.ver', 'caja.operar'],
        'Contabilidad' => [
            'alumnos.ver', 'finanzas.ver', 'finanzas.cobrar', 'finanzas.cancelar_pagos', 'finanzas.cargos',
            'finanzas.conceptos', 'finanzas.becas', 'reportes.ver', 'reportes.exportar',
            'inventario.ver', 'inventario.gestionar', 'caja.operar', 'caja.cancelar', 'caja.supervisar',
        ],
        'Consulta' => ['alumnos.ver', 'estructura.ver', 'finanzas.ver', 'reportes.ver'],
    ];

    /**
     * @return list<string>
     */
    public static function todos(): array
    {
        return array_keys(self::CATALOGO);
    }

    /**
     * @return list<array{clave: string, grupo: string, etiqueta: string}>
     */
    public static function paraInterfaz(): array
    {
        $lista = [];

        foreach (self::CATALOGO as $clave => $datos) {
            $lista[] = ['clave' => $clave, ...$datos];
        }

        return $lista;
    }
}
