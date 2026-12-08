{{-- Etiquetas de productos: cuadrícula de 3 × 8 en hoja carta con nombre, precio y QR. --}}
@php
    $primario = $institucion?->color_primario ?? '#193F35';
@endphp
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>Etiquetas de productos</title>
    <style>
        @page { size: letter portrait; margin: 10mm 8mm; }
        * { box-sizing: border-box; }
        body { margin: 0; font-family: 'Segoe UI', Helvetica, Arial, sans-serif; color: #17251F; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .hoja { display: grid; grid-template-columns: repeat(3, 1fr); grid-auto-rows: 31.5mm; gap: 1.5mm; }
        .et { border: 1px dashed #c5ccc7; border-radius: 6px; padding: 2.5mm 3mm; display: grid; grid-template-columns: 1fr 24mm; gap: 2mm; align-items: center; break-inside: avoid; overflow: hidden; }
        .et .inst { font-size: 6.5px; color: #5b6a62; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .et .nombre { font-size: 9.5px; font-weight: 700; line-height: 1.2; margin: 1px 0 2px; max-height: 3.6em; overflow: hidden; }
        .et .precio { font-size: 15px; font-weight: 800; color: {{ $primario }}; font-variant-numeric: tabular-nums; }
        .et .codigo { font-size: 7px; color: #5b6a62; font-family: Consolas, monospace; }
        .et .qr svg { width: 24mm; height: 24mm; display: block; }
    </style>
</head>
<body>
<div class="hoja">
    @foreach ($etiquetas as $e)
        <div class="et">
            <div>
                <div class="inst">{{ $institucion?->nombre_corto ?? $institucion?->nombre }}</div>
                <div class="nombre">{{ $e['producto']->nombre }}</div>
                <div class="precio">${{ number_format((float) $e['producto']->precio, 2) }}</div>
                <div class="codigo">{{ $e['producto']->codigo }}</div>
            </div>
            <div class="qr">{!! $e['qr'] !!}</div>
        </div>
    @endforeach
</div>
</body>
</html>
