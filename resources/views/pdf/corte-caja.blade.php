@extends('pdf.layout')

@section('estilos')
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 14px; }
    .kpi { border: 1px solid #e2e6df; border-radius: 8px; padding: 8px 10px; }
    .kpi span { color: #5b6a62; font-size: 8.5px; display: block; }
    .kpi b { font-size: 14px; font-variant-numeric: tabular-nums; }
    h2 { font-size: 12px; margin: 16px 0 6px; }
    .neg { color: #a1271b; } .pos { color: #1f7a4d; }
    .firmas { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 40px; }
    .firmas div { border-top: 1px solid #17251F; padding-top: 4px; text-align: center; color: #5b6a62; }
@endsection

@section('contenido')
@php
    $dinero = fn ($v) => '$'.number_format((float) $v, 2);
    $fecha = fn ($v) => $v ? \Carbon\Carbon::parse($v)->timezone(config('app.timezone'))->format('d/m/Y H:i') : '—';
    $r = $d['resumen'];
    $dif = $d['diferencia'];
@endphp
<table style="margin-bottom: 12px">
    <tr><td style="width:25%" class="muted">Cajero</td><td>{{ $d['cajero'] }}</td><td class="muted">Estado</td><td>{{ $d['estado'] === 'abierto' ? 'Abierto (corte parcial)' : 'Cerrado' }}</td></tr>
    <tr><td class="muted">Apertura</td><td>{{ $fecha($d['abierto_en']) }}</td><td class="muted">Cierre</td><td>{{ $fecha($d['cerrado_en']) }}@if ($d['cerrado_por']) · {{ $d['cerrado_por'] }}@endif</td></tr>
</table>

<div class="grid">
    <div class="kpi"><span>Ventas de inventario</span><b>{{ $dinero($r['total_ventas']) }}</b></div>
    <div class="kpi"><span>Colegiaturas cobradas</span><b>{{ $dinero($r['total_colegiaturas']) }}</b></div>
    <div class="kpi"><span>Efectivo esperado (con fondo)</span><b>{{ $dinero($r['efectivo_esperado']) }}</b></div>
    <div class="kpi"><span>Diferencia</span><b class="{{ $dif === null ? '' : ((float) $dif < 0 ? 'neg' : ((float) $dif > 0 ? 'pos' : '')) }}">{{ $dif === null ? '—' : $dinero($dif) }}</b></div>
</div>

<h2>Esperado por método de pago</h2>
<table>
    <thead><tr><th>Método</th><th class="num">Ventas</th><th class="num">Colegiaturas</th><th class="num">Total</th></tr></thead>
    <tbody>
        @foreach ($r['por_metodo'] as $m)
            <tr><td>{{ $m['etiqueta'] }}</td><td class="num">{{ $dinero($m['ventas']) }}</td><td class="num">{{ $dinero($m['colegiaturas']) }}</td><td class="num"><b>{{ $dinero($m['total']) }}</b></td></tr>
        @endforeach
        <tr><td>Fondo inicial</td><td></td><td></td><td class="num">{{ $dinero($r['fondo_inicial']) }}</td></tr>
        @if ($d['efectivo_contado'] !== null)
            <tr><td><b>Efectivo contado</b></td><td></td><td></td><td class="num"><b>{{ $dinero($d['efectivo_contado']) }}</b></td></tr>
        @endif
    </tbody>
</table>

<h2>Ventas ({{ $r['ventas'] }} completadas, {{ $r['ventas_canceladas'] }} canceladas)</h2>
<table>
    <thead><tr><th>Folio</th><th>Hora</th><th>Método</th><th>Estado</th><th class="num">Total</th></tr></thead>
    <tbody>
        @forelse ($d['ventas'] as $v)
            <tr><td>{{ $v['folio'] }}</td><td>{{ $fecha($v['hora']) }}</td><td>{{ $v['metodos'] }}</td><td>{{ $v['estado'] === 'cancelada' ? 'Cancelada' : 'Completada' }}</td><td class="num">{{ $dinero($v['total']) }}</td></tr>
        @empty
            <tr><td colspan="5" class="muted">Sin ventas en el turno.</td></tr>
        @endforelse
    </tbody>
</table>

<h2>Colegiaturas y cuotas cobradas</h2>
<table>
    <thead><tr><th>Recibo</th><th>Alumno</th><th>Concepto</th><th>Método</th><th class="num">Monto</th></tr></thead>
    <tbody>
        @forelse ($d['cobros'] as $c)
            <tr><td>{{ $c['folio'] }}@if ($c['cancelado']) (cancelado)@endif</td><td>{{ $c['alumno'] }}</td><td>{{ $c['descripcion'] }}</td><td>{{ $c['metodo'] }}</td><td class="num">{{ $dinero($c['monto']) }}</td></tr>
        @empty
            <tr><td colspan="5" class="muted">Sin colegiaturas cobradas en el turno.</td></tr>
        @endforelse
    </tbody>
</table>

@if ($d['notas'])<p><b>Notas:</b> {{ $d['notas'] }}</p>@endif

<div class="firmas"><div>Entrega · {{ $d['cajero'] }}</div><div>Recibe</div></div>
@endsection
