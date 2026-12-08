{{-- Una ficha de pago (media carta). Variables: $f (ficha, datos, qr), $institucion, $logoData, $primario, $acento. --}}
@php
    $d = $f['datos'];
    $pagada = ! $d['cobrable'];
    $dinero = fn ($v) => '$'.number_format((float) $v, 2);
@endphp
<section class="ficha">
    <header class="cab">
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
            <h1>Ficha de pago</h1>
            <p>Folio {{ $f['ficha']->folio() }}</p>
        </div>
    </header>

    <div class="cuerpo">
        <div class="izq">
            <div class="concepto">
                <span class="etq">Concepto</span>
                <p class="titulo">{{ $d['descripcion'] }}</p>
                @if ($d['periodo_etiqueta'])<p class="muted">Periodo: {{ ucfirst($d['periodo_etiqueta']) }}</p>@endif
            </div>

            <table class="alumno">
                <tr><th>Alumno</th><td colspan="3"><b>{{ $d['alumno']['nombre'] }}</b></td></tr>
                <tr><th>Matrícula</th><td>{{ $d['alumno']['matricula'] }}</td><th>Ciclo</th><td>{{ $d['ciclo'] ?? '—' }}</td></tr>
                <tr><th>Nivel</th><td>{{ $d['nivel'] ?? '—' }}</td><th>Grado y grupo</th><td>{{ $d['grado'] ? $d['grado'].' '.$d['grupo'] : '—' }}</td></tr>
            </table>

            <table class="desglose">
                <tr><td>Importe</td><td class="num">{{ $dinero($d['monto']) }}</td></tr>
                @if ((float) $d['descuento'] > 0)<tr><td>Beca o descuento</td><td class="num">−{{ $dinero($d['descuento']) }}</td></tr>@endif
                @if ((float) $d['recargo'] > 0)<tr><td>Recargo por pago tardío</td><td class="num">+{{ $dinero($d['recargo']) }}</td></tr>@endif
                @if ((float) $d['pagado'] > 0)<tr><td>Abonado</td><td class="num">−{{ $dinero($d['pagado']) }}</td></tr>@endif
                <tr class="total"><td>Total a pagar</td><td class="num">{{ $dinero($d['saldo']) }}</td></tr>
            </table>

            <p class="vence">
                Fecha límite de pago: <b>{{ \Carbon\Carbon::parse($d['vence_en'])->locale('es')->translatedFormat('j \d\e F \d\e Y') }}</b>
                @if ($d['vencido'] && ! $pagada)<span class="alerta">Vencido</span>@endif
            </p>
            @if (! $pagada && (float) $d['recargo'] == 0 && (float) $d['recargo_porcentaje'] > 0)
                <p class="muted chico">Después de la fecha límite se aplica un recargo de {{ rtrim(rtrim($d['recargo_porcentaje'], '0'), '.') }}&nbsp;%.</p>
            @endif
        </div>

        <div class="der">
            <div class="qr {{ $pagada ? 'tenue' : '' }}">{!! $f['qr'] !!}</div>
            @if ($pagada)
                <p class="sello-pagado">Pagado</p>
            @else
                <p class="instr"><b>Presenta esta ficha en caja.</b><br>Escaneamos el código y cobramos al momento con efectivo, tarjeta de débito o crédito, o transferencia.</p>
            @endif
        </div>
    </div>
    <footer class="pie">
        <span>Conserva tu comprobante de pago. Esta ficha no es un comprobante fiscal.</span>
        <span>Emitida {{ $f['ficha']->emitida_en->format('d/m/Y') }}</span>
    </footer>
</section>
