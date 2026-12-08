{{-- Estado de cuenta de un alumno. Datos: salida de App\Services\Finanzas\EstadoCuenta::de(). --}}
@extends('pdf.layout', ['pagina' => 'letter portrait'])

@php
    $moneda = fn ($v) => '$'.number_format((float) $v, 2);
    $fecha = fn ($v) => \Illuminate\Support\Carbon::parse($v)->format('d/m/Y');
@endphp

@section('estilos')
    .cabecera { display: flex; justify-content: space-between; gap: 18px; margin-bottom: 14px; }
    .cabecera strong { font-size: 13px; display: block; }
    .cabecera p { margin: 0; }
    .saldo { text-align: right; }
    .saldo .cifra { font-size: 24px; font-weight: 800; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
    .resumen { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-bottom: 18px; padding: 10px 12px; border: 1px solid #e2e6df; border-radius: 8px; }
    .resumen dt { font-size: 8.5px; color: #5b6a62; }
    .resumen dd { margin: 2px 0 0; font-weight: 600; font-variant-numeric: tabular-nums; }
    h2 { font-size: 11px; margin: 18px 0 6px; }
    .estado { font-size: 8.5px; font-weight: 600; }
    .estado.vencido { color: #b4442f; }
    .estado.pagado { color: #2f6b4f; }
    .tachado td { color: #8a968f; text-decoration: line-through; }
@endsection

@section('contenido')
    <section class="cabecera">
        <div>
            <strong>{{ $alumno['nombre'] }}</strong>
            <p class="muted">Matrícula {{ $alumno['matricula'] }}@if ($alumno['grupo']) — {{ $alumno['grupo'] }}@endif</p>
            @if ($alumno['responsable'])<p class="muted">Responsable de pago: {{ $alumno['responsable'] }}</p>@endif
        </div>
        <div class="saldo">
            <p class="muted">Saldo pendiente</p>
            <p class="cifra">{{ $moneda($resumen['saldo']) }}</p>
            @if ((float) $resumen['vencido'] > 0)<p class="estado vencido">Vencido: {{ $moneda($resumen['vencido']) }}</p>@endif
        </div>
    </section>

    <dl class="resumen">
        <div><dt>Cargos</dt><dd>{{ $moneda($resumen['cargado']) }}</dd></div>
        <div><dt>Descuentos y becas</dt><dd>−{{ $moneda($resumen['descuentos']) }}</dd></div>
        <div><dt>Recargos</dt><dd>{{ $moneda($resumen['recargos']) }}</dd></div>
        <div><dt>Pagado</dt><dd>{{ $moneda($resumen['pagado']) }}</dd></div>
        <div><dt>Saldo</dt><dd>{{ $moneda($resumen['saldo']) }}</dd></div>
    </dl>

    <h2>Cargos</h2>
    <table>
        <thead>
            <tr><th>Vence</th><th>Concepto</th><th class="num">Importe</th><th class="num">Descuento</th><th class="num">Recargo</th><th class="num">Pagado</th><th class="num">Saldo</th><th>Estado</th></tr>
        </thead>
        <tbody>
            @forelse ($cargos as $cargo)
                <tr @class(['tachado' => $cargo['estado'] === 'cancelado'])>
                    <td>{{ $fecha($cargo['vence_en']) }}</td>
                    <td>{{ $cargo['descripcion'] }}</td>
                    <td class="num">{{ $moneda($cargo['monto']) }}</td>
                    <td class="num">{{ (float) $cargo['descuento'] > 0 ? '−'.$moneda($cargo['descuento']) : '—' }}</td>
                    <td class="num">{{ (float) $cargo['recargo'] > 0 ? $moneda($cargo['recargo']) : '—' }}</td>
                    <td class="num">{{ $moneda($cargo['pagado']) }}</td>
                    <td class="num">{{ $moneda($cargo['saldo']) }}</td>
                    <td><span class="estado {{ $cargo['estado'] }}">{{ $cargo['estado_etiqueta'] }}</span></td>
                </tr>
            @empty
                <tr><td colspan="8" class="muted">Sin cargos registrados.</td></tr>
            @endforelse
        </tbody>
    </table>

    <h2>Pagos</h2>
    <table>
        <thead>
            <tr><th>Fecha</th><th>Folio</th><th>Método</th><th>Aplicado a</th><th class="num">Importe</th></tr>
        </thead>
        <tbody>
            @forelse ($pagos as $pago)
                <tr @class(['tachado' => $pago['cancelado']])>
                    <td>{{ $fecha($pago['pagado_en']) }}</td>
                    <td>{{ $pago['folio'] }}</td>
                    <td>{{ $pago['metodo_etiqueta'] }}</td>
                    <td>{{ collect($pago['aplicaciones'])->pluck('cargo')->filter()->implode(', ') }}</td>
                    <td class="num">{{ $moneda($pago['monto']) }}</td>
                </tr>
            @empty
                <tr><td colspan="5" class="muted">Sin pagos registrados.</td></tr>
            @endforelse
        </tbody>
    </table>
@endsection
