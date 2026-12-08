<?php

namespace App\Services\Inventario;

use chillerlan\QRCode\Common\EccLevel;
use chillerlan\QRCode\Output\QRMarkupSVG;
use chillerlan\QRCode\QRCode;
use chillerlan\QRCode\QROptions;

/**
 * Códigos QR en SVG para incrustar en PDF (etiquetas, fichas de pago,
 * tickets). Se generan en el servidor: el contenido nunca sale a terceros.
 */
class GeneradorQr
{
    public function svg(string $contenido, string $color = '#17251F', EccLevel|int $correccion = EccLevel::M): string
    {
        $opciones = new QROptions([
            'outputInterface' => QRMarkupSVG::class,
            'outputBase64' => false,
            'eccLevel' => $correccion instanceof EccLevel ? $correccion->getLevel() : $correccion,
            'addQuietzone' => true,
            'quietzoneSize' => 2,
            'svgAddXmlHeader' => false,
            'drawLightModules' => false,
            'connectPaths' => true,
        ]);

        $svg = (new QRCode($opciones))->render($contenido);

        // Color de los módulos oscuros sin depender de hojas de estilo.
        return str_replace('fill="#000"', sprintf('fill="%s"', e($color)), (string) $svg);
    }

    /**
     * Data URI (para <img>), útil donde el SVG en línea no conviene.
     */
    public function dataUri(string $contenido, string $color = '#17251F'): string
    {
        return 'data:image/svg+xml;base64,'.base64_encode($this->svg($contenido, $color));
    }
}
