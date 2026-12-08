{{-- Recibo de pago. Datos: $pago (Pago con alumno, aplicaciones.cargo, registrador), $datos (EstadoCuenta::pago), $saldo. --}}
@extends('pdf.layout', ['pagina' => 'letter portrait'])

@section('estilos')
    .recibo { display: grid; grid-template-columns: 1.4fr 1fr; gap: 18px; margin-bottom: 16px; }
    .recibo h2 { margin: 0 0 6px; font-size: 9px; font-weight: 600; color: #5b6a62; }
    .recibo p { margin: 0; }
    .alumno strong { font-size: 13px; display: block; }
    .importe { text-align: right; }
    .importe .cifra { font-size: 26px; font-weight: 800; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
    .datos { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; padding: 10px 12px; border: 1px solid #e2e6df; border-radius: 8px; margin-bottom: 16px; }
    .datos dt { font-size: 8.5px; color: #5b6a62; }
    .datos dd { margin: 2px 0 0; font-weight: 600; }
    tfoot td { font-weight: 700; border-bottom: 0; border-top: 1.5px solid #17251F; }
    .cancelado { margin-bottom: 14px; padding: 10px 12px; border: 1.5px solid #b4442f; border-radius: 8px; color: #b4442f; font-weight: 600; }
    .nota { margin-top: 18px; color: #5b6a62; font-size: 8.5px; }
    .firma { margin-top: 48px; width: 220px; border-top: 1px solid #17251F; padding-top: 4px; text-align: center; font-size: 8.5px; color: #5b6a62; }
@endsection

@section('contenido')
    @if ($pago->cancelado())
        <div class="cancelado">Pago cancelado el {{ $pago->cancelado_en->format('d/m/Y H:i') }}. Motivo: {{ $pago->motivo_cancelacion }}</div>
    @endif

    <section class="recibo">
        <div class="alumno">
            <h2>Recibimos de</h2>
            <strong>{{ $pago->alumno->nombreCompleto() }}</strong>
            <p class="muted">Matrícula {{ $pago->alumno->matricula }}@if ($g = $pago->alumno->inscripcionActual?->grupo) — {{ $g->grado->nombreCompleto() }} {{ $g->nombre }}@endif</p>
        </div>
        <div class="importe">
            <h2>Importe recibido</h2>
            <p class="cifra">${{ number_format((float) $pago->monto, 2) }}</p>
            <p class="muted">MXN</p>
        </div>
    </section>

    <dl class="datos">
        <div><dt>Folio</dt><dd>{{ $pago->folio }}</dd></div>
        <div><dt>Fecha de pago</dt><dd>{{ $pago->pagado_en->format('d/m/Y H:i') }}</dd></div>
        <div><dt>Método</dt><dd>{{ $pago->metodo->etiqueta() }}</dd></div>
        <div><dt>Referencia</dt><dd>{{ $pago->referencia ?: '—' }}</dd></div>
    </dl>

    <table>
        <thead>
            <tr><th>Concepto pagado</th><th class="num">Importe aplicado</th></tr>
        </thead>
        <tbody>
            @foreach ($datos['aplicaciones'] as $aplicacion)
                <tr><td>{{ $aplicacion['cargo'] }}</td><td class="num">${{ number_format((float) $aplicacion['monto'], 2) }}</td></tr>
            @endforeach
        </tbody>
        <tfoot>
            <tr><td>Total</td><td class="num">${{ number_format((float) $pago->monto, 2) }}</td></tr>
        </tfoot>
    </table>

    <p class="nota">
        Saldo pendiente del alumno después de este pago: <strong>${{ number_format((float) $saldo, 2) }}</strong>.
        @if ($pago->registrador) Registró: {{ $pago->registrador->nombreCompleto() }}. @endif
        Este recibo es un comprobante interno de pago y no sustituye a un comprobante fiscal (CFDI).
    </p>

    <div class="firma">Sello y firma de caja</div>
@endsection
