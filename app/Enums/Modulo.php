<?php

namespace App\Enums;

/**
 * Catálogo de módulos que un plan puede activar. `disponible()` indica si el
 * módulo ya está construido: los que no, se muestran como «En preparación» y
 * nunca aparentan funcionar.
 */
enum Modulo: string
{
    case ControlEscolar = 'control_escolar';
    case EstructuraAcademica = 'estructura_academica';
    case Finanzas = 'finanzas';
    case Reportes = 'reportes';
    case Admisiones = 'admisiones';
    case Asistencia = 'asistencia';
    case Calificaciones = 'calificaciones';
    case Horarios = 'horarios';
    case Comunicacion = 'comunicacion';
    case Calendario = 'calendario';
    case PortalFamiliar = 'portal_familiar';
    case RecursosHumanos = 'recursos_humanos';
    case Nomina = 'nomina';
    case Inventario = 'inventario';
    case PuntoDeVenta = 'punto_venta';

    public function etiqueta(): string
    {
        return match ($this) {
            self::ControlEscolar => 'Control escolar',
            self::EstructuraAcademica => 'Estructura académica',
            self::Finanzas => 'Finanzas y cobranza',
            self::Reportes => 'Reportes',
            self::Admisiones => 'Admisiones',
            self::Asistencia => 'Asistencia',
            self::Calificaciones => 'Evaluaciones y calificaciones',
            self::Horarios => 'Horarios',
            self::Comunicacion => 'Comunicados',
            self::Calendario => 'Calendario escolar',
            self::PortalFamiliar => 'Portal familiar',
            self::RecursosHumanos => 'Personal',
            self::Nomina => 'Nómina',
            self::Inventario => 'Inventario',
            self::PuntoDeVenta => 'Punto de venta',
        };
    }

    public function descripcion(): string
    {
        return match ($this) {
            self::ControlEscolar => 'Alumnos, tutores, expedientes digitales, consentimientos firmados, altas, bajas y reinscripciones.',
            self::EstructuraAcademica => 'Planteles, ciclos escolares, grados y grupos.',
            self::Finanzas => 'Conceptos de cobro, colegiaturas, becas, pagos y estados de cuenta.',
            self::Reportes => 'Reportes configurables con exportación a PDF y Excel.',
            self::Admisiones => 'Prospectos, solicitudes y seguimiento de nuevo ingreso.',
            self::Asistencia => 'Pase de lista de alumnos y personal.',
            self::Calificaciones => 'Periodos de evaluación, captura y boletas.',
            self::Horarios => 'Horarios por grupo, docente y aula.',
            self::Comunicacion => 'Avisos y comunicados a familias y personal.',
            self::Calendario => 'Eventos, vacaciones, evaluaciones y fechas de pago.',
            self::PortalFamiliar => 'Acceso de tutores a pagos, calificaciones y avisos.',
            self::RecursosHumanos => 'Docentes y personal administrativo con su expediente digital (CV, títulos, identificaciones).',
            self::Nomina => 'Percepciones, deducciones, incidencias y periodos.',
            self::Inventario => 'Productos (uniformes, papelería, libros) con existencias, entradas, salidas y códigos QR.',
            self::PuntoDeVenta => 'Caja con escaneo QR desde el teléfono: ventas de inventario y cobro de colegiaturas con su ficha de pago.',
        };
    }

    public function disponible(): bool
    {
        return in_array($this, [self::ControlEscolar, self::EstructuraAcademica, self::Finanzas, self::Reportes, self::RecursosHumanos, self::Inventario, self::PuntoDeVenta], true);
    }

    /**
     * @return list<array{clave: string, etiqueta: string, descripcion: string, disponible: bool}>
     */
    public static function catalogo(): array
    {
        return array_map(fn (self $m): array => [
            'clave' => $m->value,
            'etiqueta' => $m->etiqueta(),
            'descripcion' => $m->descripcion(),
            'disponible' => $m->disponible(),
        ], self::cases());
    }
}
