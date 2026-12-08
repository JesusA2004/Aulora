{{-- Fichas de pago de colegiatura: dos por hoja carta (media carta cada una), con línea de corte. --}}
@php
    $primario = $institucion?->color_primario ?? '#193F35';
    $acento = $institucion?->color_acento ?? '#D7A76B';
@endphp
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>{{ $titulo ?? 'Fichas de pago' }}</title>
    <style>
        @page { size: letter portrait; margin: 0; }
        * { box-sizing: border-box; }
        body { margin: 0; font-family: 'Segoe UI', 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #17251F; font-size: 10px; line-height: 1.45; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .ficha { height: 139.7mm; padding: 11mm 13mm 8mm; display: flex; flex-direction: column; break-inside: avoid; position: relative; }
        .ficha:nth-child(odd) { border-bottom: 1px dashed #b9c2bc; }
        .ficha:nth-child(even) { break-after: page; }
        .cab { display: flex; justify-content: space-between; align-items: center; padding-bottom: 8px; border-bottom: 2px solid {{ $primario }}; }
        .inst { display: flex; align-items: center; gap: 10px; }
        .inst img { height: 34px; width: auto; }
        .sello { width: 34px; height: 34px; border-radius: 8px; background: {{ $acento }}; display: grid; place-items: center; font-weight: 800; font-size: 14px; }
        .inst strong { display: block; font-size: 13px; color: {{ $primario }}; }
        .inst small { color: #5b6a62; font-size: 8.5px; }
        .doc { text-align: right; }
        .doc h1 { margin: 0; font-size: 15px; }
        .doc p { margin: 2px 0 0; color: #5b6a62; font-size: 9px; letter-spacing: .02em; }
        .cuerpo { flex: 1; display: grid; grid-template-columns: 1fr 52mm; gap: 9mm; padding-top: 9px; }
        .etq { color: #5b6a62; font-size: 8.5px; }
        .concepto .titulo { margin: 0; font-size: 15px; font-weight: 700; color: {{ $primario }}; }
        .concepto p { margin: 1px 0 0; }
        table { width: 100%; border-collapse: collapse; }
        .alumno { margin: 8px 0; }
        .alumno th { text-align: left; font-weight: 500; color: #5b6a62; padding: 3px 6px 3px 0; width: 17%; white-space: nowrap; font-size: 9px; }
        .alumno td { padding: 3px 8px 3px 0; border-bottom: 1px solid #eef0ec; }
        .desglose td { padding: 4px 0; border-bottom: 1px solid #e2e6df; }
        .desglose .total td { border-bottom: 0; border-top: 2px solid {{ $primario }}; font-size: 14px; font-weight: 800; padding-top: 6px; color: {{ $primario }}; }
        .num { text-align: right; font-variant-numeric: tabular-nums; }
        .vence { margin: 8px 0 0; }
        .alerta { margin-left: 6px; padding: 1px 7px; border-radius: 99px; background: #fbe4e1; color: #a1271b; font-weight: 600; font-size: 8.5px; }
        .muted { color: #5b6a62; }
        .chico { font-size: 8.5px; margin: 2px 0 0; }
        .der { display: flex; flex-direction: column; align-items: center; gap: 6px; }
        .qr { width: 50mm; height: 50mm; padding: 2mm; border: 1.5px solid {{ $primario }}; border-radius: 10px; }
        .qr svg { width: 100%; height: 100%; display: block; }
        .qr.tenue { opacity: .25; }
        .instr { text-align: center; font-size: 8.5px; margin: 0; color: #3d4b44; }
        .sello-pagado { margin: 0; padding: 3px 14px; border: 2px solid #1f7a4d; color: #1f7a4d; border-radius: 6px; font-weight: 800; font-size: 14px; transform: rotate(-4deg); }
        .pie { display: flex; justify-content: space-between; color: #7a877f; font-size: 7.5px; padding-top: 6px; border-top: 1px solid #eef0ec; }
    </style>
</head>
<body>
    @foreach ($fichas as $f)
        @include('pdf.ficha-pago', ['f' => $f])
    @endforeach
</body>
</html>
