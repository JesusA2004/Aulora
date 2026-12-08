{{--
    Vista de impresión rápida de fichas de pago (HTML, sin Browsershot).
    Tres fichas por hoja carta, línea de corte punteada, QR de 44 mm,
    blanco y negro. Variables: $fichas, $institucion, $logoData,
    $periodoEtiqueta, $alcance, $autoImprimir.
--}}
@php
    $dinero = fn ($v) => '$'.number_format((float) $v, 2);
    $fecha = fn (string $f) => \Carbon\Carbon::parse($f)->locale('es')->translatedFormat('j \d\e F \d\e Y');
    $hojas = array_chunk($fichas, 3);
    $nombre = $institucion?->nombre ?? 'Aulora';
@endphp
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>Fichas de pago{{ $periodoEtiqueta ? ' · '.ucfirst($periodoEtiqueta) : '' }} · {{ $alcance }}</title>
    <style>
        @page { size: letter portrait; margin: 0; }
        * { box-sizing: border-box; }
        html, body { margin: 0; }
        body { font-family: 'Segoe UI', 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #000; font-size: 10.5px; line-height: 1.35; background: #e9ebe8; -webkit-print-color-adjust: exact; print-color-adjust: exact; }

        .barra { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; gap: 12px; padding: 10px 16px; background: #fff; border-bottom: 1px solid #d5d9d4; font-size: 14px; }
        .barra strong { font-size: 15px; }
        .barra span { color: #555; }
        .barra button { margin-left: auto; height: 40px; padding: 0 18px; border: 0; border-radius: 8px; background: #193F35; color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
        .vacio { max-width: 420px; margin: 80px auto; padding: 28px; background: #fff; border-radius: 12px; text-align: center; font-size: 14px; }
        .vacio h1 { font-size: 18px; margin: 0 0 6px; }

        .hoja { width: 215.9mm; height: 279.4mm; margin: 16px auto; background: #fff; box-shadow: 0 1px 4px rgba(0,0,0,.15); overflow: hidden; break-after: page; page-break-after: always; }
        .hoja:last-child { break-after: auto; page-break-after: auto; }

        .ficha { position: relative; height: 93.1mm; padding: 6.5mm 11mm 5mm; display: flex; flex-direction: column; break-inside: avoid; page-break-inside: avoid; }
        .ficha + .ficha { border-top: 1px dashed #000; }
        .ficha + .ficha::before { content: '✂'; position: absolute; top: -9px; left: 4mm; font-size: 13px; line-height: 1; background: #fff; padding: 0 2px; }

        .cab { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding-bottom: 2.5mm; border-bottom: 1.5px solid #000; }
        .inst { display: flex; align-items: center; gap: 8px; min-width: 0; }
        .inst img { height: 9mm; width: auto; max-width: 30mm; object-fit: contain; }
        .sello { width: 9mm; height: 9mm; border: 1.5px solid #000; border-radius: 6px; display: grid; place-items: center; font-weight: 800; font-size: 14px; }
        .inst strong { display: block; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .inst small { display: block; color: #444; font-size: 8.5px; }
        .doc { text-align: right; white-space: nowrap; }
        .doc b { display: block; font-size: 14px; }
        .doc span { font-size: 9.5px; color: #333; }

        .cuerpo { flex: 1; display: grid; grid-template-columns: 1fr 58mm 46mm; gap: 6mm; padding-top: 3.5mm; min-height: 0; }
        .etq { display: block; color: #555; font-size: 9px; }
        .alumno { font-size: 14px; font-weight: 700; line-height: 1.2; margin: 0.5mm 0 3mm; }
        .datos { display: grid; grid-template-columns: auto 1fr; gap: 1.2mm 3mm; margin: 0; }
        .datos dt { color: #555; }
        .datos dd { margin: 0; font-weight: 600; }

        .desglose { width: 100%; border-collapse: collapse; }
        .desglose td { padding: 1.1mm 0; border-bottom: 1px solid #bbb; }
        .desglose .total td { border-bottom: 0; border-top: 1.5px solid #000; padding-top: 2mm; font-size: 15px; font-weight: 800; }
        .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
        .vence { margin: 2.5mm 0 0; padding: 1.8mm 2.5mm; border: 1.5px solid #000; border-radius: 4px; }
        .vence b { font-size: 11.5px; }
        .nota { margin: 1.5mm 0 0; font-size: 8.5px; color: #333; }

        .qr { display: flex; flex-direction: column; align-items: center; justify-content: flex-start; }
        .qr .codigo { width: 44mm; height: 44mm; }
        .qr .codigo svg { width: 100%; height: 100%; display: block; }
        .qr p { margin: 1mm 0 0; text-align: center; font-size: 8.5px; }
        .qr .folio { font-family: Consolas, 'Courier New', monospace; font-size: 10px; font-weight: 700; letter-spacing: .05em; }
        .marca { margin-left: 6px; font-size: 9px; font-weight: 700; padding: 0 5px; border: 1px solid #000; border-radius: 3px; vertical-align: 1px; }
        .qr.pagada .codigo { opacity: .2; }

        @media screen and (max-width: 840px) { .hoja { zoom: .45; } }
        @media print {
            body { background: #fff; }
            .barra, .vacio { display: none; }
            .hoja { margin: 0; box-shadow: none; }
        }
    </style>
</head>
<body>
    <div class="barra">
        <strong>{{ count($fichas) }} {{ count($fichas) === 1 ? 'ficha' : 'fichas' }}</strong>
        <span>{{ $periodoEtiqueta ? ucfirst($periodoEtiqueta).' · ' : '' }}{{ $alcance }} · {{ count($hojas) }} {{ count($hojas) === 1 ? 'hoja' : 'hojas' }} carta</span>
        @if ($fichas !== [])
            <button type="button" onclick="window.print()">Imprimir</button>
        @endif
    </div>

    @if ($fichas === [])
        <div class="vacio">
            <h1>No hay fichas por imprimir</h1>
            <p>No hay colegiaturas pendientes para esa selección. Genéralas desde Finanzas › Cargos.</p>
        </div>
    @endif

    @foreach ($hojas as $hoja)
        <div class="hoja">
            @foreach ($hoja as $f)
                @php
                    $d = $f['datos'];
                    $grupo = trim(($d['grado'] ?? '').' '.($d['grupo'] ?? ''));
                @endphp
                <section class="ficha" data-folio="{{ $f['ficha']->folio() }}">
                    <header class="cab">
                        <div class="inst">
                            @if (! empty($logoData))
                                <img src="{{ $logoData }}" alt="">
                            @else
                                <div class="sello">{{ mb_substr($institucion?->nombre_corto ?? $nombre, 0, 1) }}</div>
                            @endif
                            <div>
                                <strong>{{ $nombre }}</strong>
                                @if ($institucion?->rfc)<small>RFC {{ $institucion->rfc }}</small>@endif
                            </div>
                        </div>
                        <div class="doc">
                            <b>Ficha de pago @if (! $d['cobrable'])<span class="marca">Pagada</span>@elseif ($d['vencido'])<span class="marca">Vencida</span>@endif</b>
                            <span>{{ $d['periodo_etiqueta'] ? ucfirst($d['periodo_etiqueta']) : $d['descripcion'] }}</span>
                        </div>
                    </header>

                    <div class="cuerpo">
                        <div>
                            <span class="etq">Alumno</span>
                            <p class="alumno">{{ $d['alumno']['nombre'] }}</p>
                            <dl class="datos">
                                <dt>Matrícula</dt><dd>{{ $d['alumno']['matricula'] ?: '—' }}</dd>
                                <dt>Nivel</dt><dd>{{ $d['nivel'] ?? '—' }}</dd>
                                <dt>Grado y grupo</dt><dd>{{ $grupo !== '' ? $grupo : '—' }}</dd>
                                <dt>Ciclo</dt><dd>{{ $d['ciclo'] ?? '—' }}</dd>
                                <dt>Concepto</dt><dd>{{ $d['descripcion'] }}</dd>
                            </dl>
                        </div>

                        <div>
                            <table class="desglose">
                                <tr><td>{{ $d['concepto'] }}</td><td class="num">{{ $dinero($d['monto']) }}</td></tr>
                                @if ((float) $d['descuento'] > 0)<tr><td>Beca o descuento</td><td class="num">−{{ $dinero($d['descuento']) }}</td></tr>@endif
                                @if ((float) $d['recargo'] > 0)<tr><td>Recargo</td><td class="num">+{{ $dinero($d['recargo']) }}</td></tr>@endif
                                @if ((float) $d['pagado'] > 0)<tr><td>Abonado</td><td class="num">−{{ $dinero($d['pagado']) }}</td></tr>@endif
                                <tr class="total"><td>Total</td><td class="num">{{ $dinero($d['saldo']) }}</td></tr>
                            </table>
                            <p class="vence">Paga a más tardar el<br><b>{{ $fecha($d['vence_en']) }}</b></p>
                            @if ($d['cobrable'] && (float) $d['recargo'] == 0 && (float) $d['recargo_porcentaje'] > 0)
                                <p class="nota">Después se suma {{ rtrim(rtrim($d['recargo_porcentaje'], '0'), '.') }}&nbsp;% de recargo.</p>
                            @endif
                        </div>

                        <div class="qr {{ $d['cobrable'] ? '' : 'pagada' }}">
                            <div class="codigo" role="img" aria-label="Código QR de la ficha {{ $f['ficha']->folio() }}">{!! $f['qr'] !!}</div>
                            <p class="folio">{{ $f['ficha']->folio() }}</p>
                            <p>Presenta esta ficha en caja</p>
                        </div>
                    </div>
                </section>
            @endforeach
        </div>
    @endforeach

    @if ($autoImprimir && $fichas !== [])
        <script>window.addEventListener('load', function () { setTimeout(function () { window.print(); }, 250); });</script>
    @endif
</body>
</html>
