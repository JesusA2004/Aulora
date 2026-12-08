{{--
    Reporte configurable impreso con Chrome (Browsershot vía GeneradorPdf).
    Encabezado con la identidad de la institución, cifras clave en línea,
    filtros, gráfica SVG del servidor y tabla con encabezado repetido en cada
    página. La numeración «Página X de Y» la pone GeneradorPdf en el pie.
--}}
@php
    $d = [
        'compacta' => ['fuente' => '7.8px', 'celda' => '3px 6px', 'grupo' => '4px 6px'],
        'normal' => ['fuente' => '8.8px', 'celda' => '5px 8px', 'grupo' => '6px 8px'],
        'amplia' => ['fuente' => '10px', 'celda' => '8px 10px', 'grupo' => '8px 10px'],
    ][$densidad] ?? ['fuente' => '8.8px', 'celda' => '5px 8px', 'grupo' => '6px 8px'];
    $columnasTotal = max(count($columnas), 1);
    // El filete de latón se cambia a bosque cuando el acento ya es latón.
    $segmento = strcasecmp($color, $tonos['laton']) === 0 ? '#193F35' : $tonos['laton'];
@endphp
<!DOCTYPE html>
<html lang="es-MX">
<head>
    <meta charset="utf-8">
    <title>{{ $titulo }}</title>
    <style>
        @page { size: {{ $pagina }}; margin: 13mm 11mm 15mm; }
        * { box-sizing: border-box; }
        html, body { margin: 0; }
        body {
            font-family: 'Segoe UI', 'Helvetica Neue', Helvetica, Arial, sans-serif;
            color: {{ $tonos['tinta'] }}; font-size: 9.5px; line-height: 1.42;
            -webkit-print-color-adjust: exact; print-color-adjust: exact;
            font-variant-numeric: tabular-nums;
        }

        .cabecera { display: flex; justify-content: space-between; align-items: center; gap: 18px; }
        .inst { display: flex; align-items: center; gap: 10px; min-width: 0; }
        .inst img { height: 34px; width: auto; max-width: 120px; object-fit: contain; }
        .sello { width: 34px; height: 34px; border-radius: 8px; background: {{ $color }}; color: {{ $colorTexto }}; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 15px; }
        .inst strong { display: block; font-size: 11.5px; letter-spacing: -0.1px; }
        .inst small { display: block; color: {{ $tonos['tenue'] }}; font-size: 8px; }
        .meta { text-align: right; color: {{ $tonos['tenue'] }}; font-size: 8px; line-height: 1.5; white-space: nowrap; }

        .filete { position: relative; height: 2px; background: {{ $color }}; margin: 9px 0 14px; }
        .filete span { position: absolute; left: 0; top: 0; width: 56px; height: 2px; background: {{ $segmento }}; }

        h1 { margin: 0; font-size: 19px; line-height: 1.15; letter-spacing: -0.35px; font-weight: 700; }
        .sub { margin: 3px 0 0; color: {{ $tonos['tenue'] }}; font-size: 10px; max-width: 80ch; }

        .hechos { display: flex; flex-wrap: wrap; margin: 12px 0 0; padding: 0; }
        .hechos div { padding: 0 16px; border-left: 1px solid {{ $tonos['linea'] }}; }
        .hechos div:first-child { padding-left: 0; border-left: 0; }
        .hechos dt { color: {{ $tonos['tenue'] }}; font-size: 8px; }
        .hechos dd { margin: 1px 0 0; font-size: 12.5px; font-weight: 700; letter-spacing: -0.2px; }

        .filtros { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 5px; margin-top: 11px; }
        .filtros b { font-size: 8px; color: {{ $tonos['tenue'] }}; font-weight: 600; margin-right: 3px; }
        .filtro { background: {{ $tonos['salvia'] }}; color: #193F35; border-radius: 999px; padding: 1.5px 8px; font-size: 8px; }

        .aviso { margin-top: 9px; border-left: 3px solid {{ $tonos['laton'] }}; background: #FBF5EC; padding: 5px 9px; font-size: 8.5px; color: #6B4A1E; }

        .grafica { margin-top: 14px; padding: 10px 12px 8px; border: 1px solid {{ $tonos['linea'] }}; border-radius: 10px; break-inside: avoid; }
        .grafica h2 { margin: 0 0 8px; font-size: 10.5px; font-weight: 600; }
        .grafica svg { display: block; }
        .grafica-vacia { margin: 0; color: {{ $tonos['tenue'] }}; }

        .tabla { margin-top: 14px; }
        table { width: 100%; border-collapse: separate; border-spacing: 0; font-size: {{ $d['fuente'] }}; }
        thead { display: table-header-group; }
        tfoot { display: table-row-group; }
        tr { break-inside: avoid; page-break-inside: avoid; }
        thead tr { background: {{ $color }}; }
        thead th {
            color: {{ $colorTexto }}; text-align: left; font-weight: 600;
            padding: {{ $d['celda'] }}; font-size: 0.94em; vertical-align: bottom;
        }
        tbody td { padding: {{ $d['celda'] }}; border-bottom: 1px solid {{ $tonos['linea'] }}; vertical-align: top; }
        tbody tr.fila:nth-child(even) td { background: #FAFBF9; }
        .num { text-align: right; white-space: nowrap; }
        .vacio { color: #A3ADA7; }

        tr.grupo td {
            padding: {{ $d['grupo'] }}; background: #EEF3EF; border-bottom: 1px solid #D3DFD7;
            font-weight: 700; color: #193F35; break-after: avoid; page-break-after: avoid;
        }
        tr.grupo td span { font-weight: 400; color: {{ $tonos['tenue'] }}; margin-left: 6px; }
        tr.grupo td i { display: inline-block; width: 3px; height: 0.95em; background: {{ $color }}; border-radius: 2px; margin-right: 7px; vertical-align: -1px; }
        tr.subtotal td { padding: {{ $d['celda'] }}; font-weight: 600; color: {{ $tonos['tenue'] }}; border-bottom: 0; padding-bottom: 9px; }
        tr.subtotal td.num { color: {{ $tonos['tinta'] }}; }

        tfoot td { padding: {{ $d['celda'] }}; font-weight: 700; border-top: 1.5px solid {{ $color }}; background: {{ $tonos['papel'] }}; }

        .sin-datos { margin-top: 16px; text-align: center; color: {{ $tonos['tenue'] }}; padding: 26px; border: 1px dashed {{ $tonos['linea'] }}; border-radius: 10px; }
    </style>
</head>
<body>
    @if ($encabezado)
        <header class="cabecera">
            <div class="inst">
                @if (! empty($logoData))
                    <img src="{{ $logoData }}" alt="">
                @else
                    <div class="sello">{{ mb_strtoupper(mb_substr($institucion?->nombre_corto ?? $institucion?->nombre ?? 'A', 0, 1)) }}</div>
                @endif
                <div>
                    <strong>{{ $institucion?->nombre ?? 'Aulora' }}</strong>
                    @if ($institucion?->razon_social)
                        <small>{{ $institucion->razon_social }}@if ($institucion->rfc) · RFC {{ $institucion->rfc }}@endif</small>
                    @endif
                </div>
            </div>
            <div class="meta">
                Generado el {{ $generado }}@if ($autor)<br>por {{ $autor }}@endif
            </div>
        </header>
        <div class="filete"><span></span></div>
    @endif

    <h1>{{ $titulo }}</h1>
    @if ($subtitulo !== '')<p class="sub">{{ $subtitulo }}</p>@endif

    <dl class="hechos">
        <div><dt>Registros</dt><dd>{{ number_format($total) }}</dd></div>
        <div><dt>Fuente</dt><dd>{{ $fuente }}</dd></div>
        @if ($agrupadoPor)
            <div><dt>Agrupado por</dt><dd>{{ $agrupadoPor }}{{ $grupos ? ' · '.count($grupos) : '' }}</dd></div>
        @endif
        @foreach ($destacados as $destacado)
            <div><dt>{{ $destacado['etiqueta'] }}</dt><dd>{{ $destacado['valor'] }}</dd></div>
        @endforeach
        @unless ($encabezado)
            <div><dt>Generado</dt><dd style="font-size: 10px; font-weight: 600;">{{ $generado }}</dd></div>
        @endunless
    </dl>

    @if (count($filtrosTexto) > 0)
        <div class="filtros"><b>Filtros</b>@foreach ($filtrosTexto as $filtro)<span class="filtro">{{ $filtro }}</span>@endforeach</div>
    @endif

    @foreach ($avisos as $aviso)
        <div class="aviso">{{ $aviso }}</div>
    @endforeach

    @if ($graficaSvg !== null)
        <section class="grafica">
            <h2>{{ $graficaTitulo }}</h2>
            {!! $graficaSvg !!}
        </section>
    @endif

    @if (count($filas) === 0)
        <div class="sin-datos">No hay registros con los filtros elegidos.</div>
    @else
        <div class="tabla">
            <table>
                <thead>
                    <tr>@foreach ($columnas as $columna)<th @class(['num' => $columna['numerica']])>{{ $columna['etiqueta'] }}</th>@endforeach</tr>
                </thead>
                <tbody>
                    @if ($grupos)
                        @php $cursor = 0; @endphp
                        @foreach ($grupos as $grupo)
                            @break($cursor >= count($filas))
                            <tr class="grupo"><td colspan="{{ $columnasTotal }}"><i></i>{{ $grupo['etiqueta'] }}<span>{{ number_format($grupo['conteo']) }} {{ $grupo['conteo'] === 1 ? 'registro' : 'registros' }}</span></td></tr>
                            @foreach (array_slice($filas, $cursor, $grupo['conteo']) as $fila)
                                <tr class="fila">@foreach ($fila as $i => $celda)<td @class(['num' => $columnas[$i]['numerica'] ?? false, 'vacio' => $celda === '—'])>{{ $celda }}</td>@endforeach</tr>
                            @endforeach
                            @php $cursor += $grupo['conteo']; @endphp
                            @if ($grupo['conSubtotal'])
                                <tr class="subtotal">@foreach ($grupo['subtotales'] as $i => $celda)<td @class(['num' => $columnas[$i]['numerica'] ?? false])>{{ $i === 0 && $celda === '' ? $etiquetaSubtotal : $celda }}</td>@endforeach</tr>
                            @endif
                        @endforeach
                    @else
                        @foreach ($filas as $fila)
                            <tr class="fila">@foreach ($fila as $i => $celda)<td @class(['num' => $columnas[$i]['numerica'] ?? false, 'vacio' => $celda === '—'])>{{ $celda }}</td>@endforeach</tr>
                        @endforeach
                    @endif
                </tbody>
                @if ($totales !== null)
                    <tfoot>
                        <tr>@foreach ($totales as $i => $celda)<td @class(['num' => $columnas[$i]['numerica'] ?? false])>{{ $celda }}</td>@endforeach</tr>
                    </tfoot>
                @endif
            </table>
        </div>
    @endif
</body>
</html>
