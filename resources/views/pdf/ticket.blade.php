{{-- Comprobante de caja: venta de productos y colegiaturas cobradas en una sola operación. Formato ticket 80 mm o carta. --}}
@php
    $primario = $institucion?->color_primario ?? '#193F35';
    $esTicket = ($formato ?? 'ticket') === 'ticket';
    $dinero = fn ($v) => '$'.number_format((float) $v, 2);
    $venta = $c['venta'];
    $renglones = 22 + count($venta['detalles'] ?? []) * 2 + count($c['colegiaturas']) * 4 + count($c['metodos']);
    $alto = max(110, (int) ceil(32 + $renglones * 3.3));
    $fecha = $c['fecha'] ? \Carbon\Carbon::parse($c['fecha'])->timezone(config('app.timezone')) : null;
@endphp
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>Comprobante</title>
    <style>
        @page { size: {{ $esTicket ? '80mm '.$alto.'mm' : 'letter portrait' }}; margin: {{ $esTicket ? '4mm 4mm' : '16mm' }}; }
        * { box-sizing: border-box; }
        body { margin: 0; font-family: 'Segoe UI', Helvetica, Arial, sans-serif; color: #111; font-size: {{ $esTicket ? '9px' : '11px' }}; line-height: 1.4; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .hoja { {{ $esTicket ? '' : 'max-width: 120mm; margin: 0 auto; border: 1px solid #e2e6df; border-radius: 10px; padding: 10mm;' }} }
        .centro { text-align: center; }
        .inst img { height: {{ $esTicket ? '26px' : '38px' }}; }
        .inst strong { display: block; font-size: {{ $esTicket ? '11px' : '14px' }}; color: {{ $primario }}; }
        .muted { color: #555; }
        hr { border: 0; border-top: 1px dashed #999; margin: 6px 0; }
        table { width: 100%; border-collapse: collapse; }
        td { padding: 1.5px 0; vertical-align: top; }
        .num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
        .seccion { font-weight: 700; margin: 6px 0 2px; }
        .total td { font-size: {{ $esTicket ? '12px' : '15px' }}; font-weight: 800; padding-top: 4px; }
        .cancelada { border: 2px solid #a1271b; color: #a1271b; font-weight: 800; text-align: center; padding: 3px; margin: 6px 0; }
        .det { font-size: {{ $esTicket ? '8px' : '10px' }}; color: #555; }
    </style>
</head>
<body>
<div class="hoja">
    <div class="centro inst">
        @if (! empty($logoData))<img src="{{ $logoData }}" alt="">@endif
        <strong>{{ $institucion?->nombre ?? 'Aulora' }}</strong>
        @if ($institucion?->razon_social)<div class="muted">{{ $institucion->razon_social }}@if ($institucion->rfc) · RFC {{ $institucion->rfc }}@endif</div>@endif
        @if ($institucion?->telefono)<div class="muted">Tel. {{ $institucion->telefono }}</div>@endif
    </div>
    <hr>
    <table>
        <tr><td>Comprobante</td><td class="num"><b>{{ $venta['folio'] ?? implode(', ', $c['colegiaturas'][0]['folios'] ?? []) }}</b></td></tr>
        <tr><td>Fecha</td><td class="num">{{ $fecha?->format('d/m/Y H:i') }}</td></tr>
        @if ($c['cajero'])<tr><td>Atendió</td><td class="num">{{ $c['cajero'] }}</td></tr>@endif
        @if ($venta && $venta['cliente'])<tr><td>Cliente</td><td class="num">{{ $venta['cliente'] }}</td></tr>@endif
    </table>

    @if ($venta && $venta['cancelada'])
        <div class="cancelada">VENTA CANCELADA</div>
    @endif

    @if (count($c['colegiaturas']) > 0)
        <hr>
        <div class="seccion">Colegiaturas y cuotas</div>
        <table>
            @foreach ($c['colegiaturas'] as $col)
                <tr><td>{{ $col['descripcion'] }}</td><td class="num">{{ $dinero($col['importe']) }}</td></tr>
                <tr><td colspan="2" class="det">{{ $col['alumno']['nombre'] }} · {{ $col['alumno']['matricula'] }}@if ($col['grado']) · {{ $col['grado'] }} {{ $col['grupo'] }}@endif</td></tr>
                <tr><td colspan="2" class="det">Recibo {{ implode(', ', $col['folios']) }}@if ($col['cancelado']) · CANCELADO @endif</td></tr>
            @endforeach
        </table>
    @endif

    @if ($venta)
        <hr>
        <div class="seccion">Artículos · venta {{ $venta['folio'] }}</div>
        <table>
            @foreach ($venta['detalles'] as $d)
                <tr><td colspan="2">{{ $d['descripcion'] }}</td></tr>
                <tr><td class="det">{{ $d['cantidad'] }} × {{ $dinero($d['precio_unitario']) }}@if ((float) $d['descuento'] > 0) − desc. {{ $dinero($d['descuento']) }}@endif</td><td class="num">{{ $dinero($d['importe']) }}</td></tr>
            @endforeach
            @if ((float) $venta['descuento'] > 0)
                <tr><td>Subtotal</td><td class="num">{{ $dinero($venta['subtotal']) }}</td></tr>
                <tr><td>Descuento</td><td class="num">−{{ $dinero($venta['descuento']) }}</td></tr>
            @endif
        </table>
    @endif

    <hr>
    <table>
        <tr class="total"><td>Total</td><td class="num">{{ $dinero($c['total']) }}</td></tr>
        @foreach ($c['metodos'] as $m)
            <tr><td>{{ $m['etiqueta'] }}</td><td class="num">{{ $dinero($m['monto']) }}</td></tr>
        @endforeach
        @if ($c['recibido'])
            <tr><td>Efectivo recibido</td><td class="num">{{ $dinero($c['recibido']) }}</td></tr>
            <tr><td>Cambio</td><td class="num">{{ $dinero($c['cambio']) }}</td></tr>
        @endif
        @if (count($c['referencias']) > 0)
            <tr><td colspan="2" class="det">Referencia: {{ implode(', ', $c['referencias']) }}</td></tr>
        @endif
    </table>
    <hr>
    <p class="centro muted">Gracias. Este comprobante no es un comprobante fiscal.</p>
</div>
</body>
</html>
