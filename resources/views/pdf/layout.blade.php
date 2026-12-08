{{-- Base de todos los PDF: identidad de la institución, tipografía y página. --}}
@php
    $primario = $institucion?->color_primario ?? '#193F35';
    $acento = $institucion?->color_acento ?? '#D7A76B';
@endphp
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>{{ $titulo ?? 'Documento' }}</title>
    <style>
        @page { size: {{ $pagina ?? 'letter portrait' }}; margin: 14mm 12mm 16mm; }
        * { box-sizing: border-box; }
        body { margin: 0; font-family: 'Segoe UI', 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #17251F; font-size: 10px; line-height: 1.45; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .membrete { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-bottom: 10px; margin-bottom: 14px; border-bottom: 2px solid {{ $primario }}; }
        .membrete .inst { display: flex; align-items: center; gap: 10px; }
        .membrete img { height: 38px; width: auto; }
        .membrete .sello { width: 38px; height: 38px; border-radius: 8px; background: {{ $acento }}; color: #17251F; display: grid; place-items: center; font-weight: 800; font-size: 14px; }
        .membrete strong { display: block; font-size: 13px; color: {{ $primario }}; }
        .membrete small { color: #5b6a62; font-size: 8.5px; }
        .membrete .doc { text-align: right; }
        .membrete .doc h1 { margin: 0; font-size: 15px; color: #17251F; }
        .membrete .doc p { margin: 2px 0 0; color: #5b6a62; font-size: 9px; }
        table { width: 100%; border-collapse: collapse; }
        thead { display: table-header-group; }
        tr { break-inside: avoid; }
        th { background: {{ $primario }}; color: #fff; text-align: left; font-weight: 600; padding: 6px 8px; font-size: 9px; }
        td { padding: 6px 8px; border-bottom: 1px solid #e2e6df; vertical-align: top; }
        tbody tr:nth-child(even) td { background: #f7f8f5; }
        .num { text-align: right; font-variant-numeric: tabular-nums; }
        .muted { color: #5b6a62; }
        @yield('estilos')
    </style>
</head>
<body>
    <header class="membrete">
        <div class="inst">
            @if (! empty($logoData))
                <img src="{{ $logoData }}" alt="">
            @else
                <div class="sello">{{ mb_substr($institucion?->nombre_corto ?? 'A', 0, 1) }}</div>
            @endif
            <div>
                <strong>{{ $institucion?->nombre ?? 'Aulora' }}</strong>
                @if ($institucion?->razon_social)<small>{{ $institucion->razon_social }}@if ($institucion->rfc) · RFC {{ $institucion->rfc }}@endif</small>@endif
            </div>
        </div>
        <div class="doc">
            <h1>{{ $titulo ?? '' }}</h1>
            @isset($subtitulo)<p>{{ $subtitulo }}</p>@endisset
        </div>
    </header>
    @yield('contenido')
</body>
</html>
