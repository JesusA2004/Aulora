<?php

namespace App\Enums;

use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;

/**
 * Situación del pago de la suscripción de una institución según su
 * `vigente_hasta`. Es informativa: vencer nunca suspende el servicio.
 */
enum EstadoSuscripcion: string
{
    case AlCorriente = 'al_corriente';
    case PorVencer = 'por_vencer';
    case Vencida = 'vencida';
    case SinPagos = 'sin_pagos';

    /** Días antes del vencimiento en que se considera «por vencer». */
    public const DIAS_AVISO = 7;

    public static function para(?CarbonInterface $vigenteHasta, ?CarbonInterface $hoy = null): self
    {
        if ($vigenteHasta === null) {
            return self::SinPagos;
        }

        $dias = self::diasRestantes($vigenteHasta, $hoy);

        return match (true) {
            $dias < 0 => self::Vencida,
            $dias <= self::DIAS_AVISO => self::PorVencer,
            default => self::AlCorriente,
        };
    }

    /** Días entre hoy y el último día cubierto (negativo si ya venció). */
    public static function diasRestantes(CarbonInterface $vigenteHasta, ?CarbonInterface $hoy = null): int
    {
        $hoy = Carbon::parse($hoy ?? today())->startOfDay();

        return (int) $hoy->diffInDays(Carbon::parse($vigenteHasta)->startOfDay(), false);
    }

    public function etiqueta(): string
    {
        return match ($this) {
            self::AlCorriente => 'Al corriente',
            self::PorVencer => 'Por vencer',
            self::Vencida => 'Vencida',
            self::SinPagos => 'Sin pagos',
        };
    }
}
