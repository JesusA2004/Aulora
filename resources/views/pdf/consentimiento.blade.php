{{-- Constancia de consentimiento de tratamiento de datos personales (LFPDPPP). --}}
@extends('pdf.layout')

@php
    /** @var \App\Models\Consentimiento $c */
    $alumno = $c->alumno;
    $aviso = $c->aviso;
    // Párrafos separados por línea en blanco; un subtítulo «## » puede llevar texto en la línea siguiente.
    $bloques = [];
    foreach (preg_split("/\n{2,}/", trim(str_replace("\r\n", "\n", $aviso->contenido))) ?: [] as $b) {
        $lineas = explode("\n", trim($b), 2);
        if (str_starts_with($lineas[0], '#') && isset($lineas[1])) {
            array_push($bloques, $lineas[0], $lineas[1]);
        } else {
            $bloques[] = $b;
        }
    }
    $zona = 'America/Mexico_City';
@endphp

@section('estilos')
    .resumen { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px 18px; margin-bottom: 14px; padding: 10px 12px; border: 1px solid #e2e6df; border-radius: 6px; }
    .resumen dt { color: #5b6a62; font-size: 8px; }
    .resumen dd { margin: 1px 0 0; font-size: 10px; font-weight: 600; }
    h2 { font-size: 11.5px; margin: 16px 0 6px; color: #17251F; }
    .aviso { font-size: 9.2px; line-height: 1.5; color: #24332c; }
    .aviso p { margin: 0 0 6px; text-align: justify; }
    .aviso h3 { font-size: 10px; margin: 10px 0 4px; }
    .casillas { margin: 6px 0 0; padding: 0; list-style: none; }
    .casillas li { display: flex; gap: 8px; align-items: flex-start; margin-bottom: 5px; }
    .caja { flex: none; width: 11px; height: 11px; border: 1.2px solid #17251F; border-radius: 2px; text-align: center; line-height: 9px; font-size: 9px; font-weight: 700; }
    .firma { break-inside: avoid; margin-top: 18px; display: flex; gap: 24px; align-items: flex-end; }
    .firma .trazo { width: 260px; border-bottom: 1.2px solid #17251F; padding-bottom: 4px; text-align: center; }
    .firma .trazo img { max-width: 240px; max-height: 90px; }
    .firma .pie { font-size: 9px; margin-top: 4px; text-align: center; }
    .evidencia { break-inside: avoid; margin-top: 16px; font-size: 8px; color: #5b6a62; border-top: 1px solid #e2e6df; padding-top: 8px; }
    .evidencia code { font-family: Consolas, 'Courier New', monospace; font-size: 7.5px; color: #17251F; word-break: break-all; }
    .revocado { margin-bottom: 12px; padding: 8px 10px; border: 1.5px solid #b4442f; color: #b4442f; border-radius: 6px; font-weight: 600; }
@endsection

@section('contenido')
    @if ($c->estado === 'revocado')
        <div class="revocado">Consentimiento revocado el {{ $c->revocado_en?->setTimezone($zona)->format('d/m/Y H:i') }}. Motivo: {{ $c->motivo_revocacion }}</div>
    @endif

    <dl class="resumen">
        <div><dt>Alumno</dt><dd>{{ $alumno->nombreCompleto() }}</dd></div>
        <div><dt>Matrícula</dt><dd>{{ $alumno->matricula }}</dd></div>
        <div><dt>Plantel</dt><dd>{{ $alumno->plantel?->nombre ?? '—' }}</dd></div>
        <div><dt>Firmó</dt><dd>{{ $c->firmante_nombre }}</dd></div>
        <div><dt>Parentesco</dt><dd>{{ $c->firmante_parentesco ? ucfirst($c->firmante_parentesco) : '—' }}</dd></div>
        <div><dt>Canal</dt><dd>{{ $c->canal === 'remoto' ? 'Enlace remoto (teléfono del tutor)' : 'Presencial en la institución' }}</dd></div>
    </dl>

    <h2>{{ $aviso->titulo }} <span class="muted" style="font-weight:400">· versión {{ $aviso->version }}</span></h2>
    <div class="aviso">
        @foreach ($bloques as $bloque)
            @if (str_starts_with(ltrim($bloque), '#'))
                <h3>{{ ltrim(ltrim($bloque), '# ') }}</h3>
            @else
                <p>{!! nl2br(e($bloque)) !!}</p>
            @endif
        @endforeach
    </div>

    <h2>Manifestación de la voluntad</h2>
    <ul class="casillas">
        <li><span class="caja">✓</span><span>He leído el aviso de privacidad y otorgo mi consentimiento para el tratamiento de los datos personales del alumno, incluidos los sensibles, para las finalidades descritas.</span></li>
        <li><span class="caja">{{ $c->acepta_uso_imagen ? '✓' : '' }}</span><span>{{ $c->acepta_uso_imagen ? 'Autorizo' : 'No autorizo' }} el uso de la imagen del alumno en materiales y medios institucionales.</span></li>
    </ul>

    <div class="firma">
        <div>
            <div class="trazo">
                @if ($firmaData)
                    <img src="{{ $firmaData }}" alt="Firma">
                @endif
            </div>
            <div class="pie"><strong>{{ $c->firmante_nombre }}</strong><br>Padre, madre o tutor</div>
        </div>
        <div class="muted" style="font-size:9px">
            Firmado el {{ $c->firmado_en?->setTimezone($zona)->translatedFormat('j \d\e F \d\e Y') }}<br>
            a las {{ $c->firmado_en?->setTimezone($zona)->format('H:i:s') }} (hora del centro de México)
        </div>
    </div>

    <div class="evidencia">
        <strong style="color:#17251F">Evidencia electrónica</strong><br>
        Folio C-{{ str_pad((string) $c->id, 6, '0', STR_PAD_LEFT) }} · Firmado {{ $c->firmado_en?->toIso8601String() }} · IP {{ $c->ip ?? '—' }}<br>
        Dispositivo: {{ $c->user_agent ?? '—' }}<br>
        Huella SHA-256 del texto del aviso: <code>{{ $hashAviso }}</code><br>
        Huella SHA-256 de la firma: <code>{{ $hashFirma ?? '—' }}</code><br>
        La huella SHA-256 de este PDF queda registrada en el sistema de la institución para verificar que no ha sido alterado.
    </div>
@endsection
