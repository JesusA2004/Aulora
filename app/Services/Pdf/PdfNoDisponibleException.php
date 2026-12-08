<?php

namespace App\Services\Pdf;

use RuntimeException;

/**
 * El servicio de impresión no pudo generar el PDF. El mensaje es legible
 * para el usuario; el detalle técnico va en la excepción previa (log).
 */
class PdfNoDisponibleException extends RuntimeException {}
