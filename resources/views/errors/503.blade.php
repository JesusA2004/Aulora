@extends('errors.marco')

{{-- Modo mantenimiento: `php artisan down --render="errors::503" --refresh=60`. Se pre-renderiza, así que no usa sesión ni base de datos. --}}
@section('titulo', 'En mantenimiento')
@section('codigo', 'Mantenimiento programado')
@section('mensaje', 'Estamos actualizando Aulora.')

@section('cabeza')
    <meta http-equiv="refresh" content="60">
@endsection

@section('explicacion')
    <p>Volvemos en unos minutos. Tus datos están a salvo y nada de lo guardado se modifica durante la actualización.</p>
    <p>Esta página se recarga sola cada minuto; cuando terminemos, entrarás directo a donde estabas.</p>
@endsection

@section('acciones')
    <button type="button" class="boton boton-primario" onclick="location.reload()">Revisar ahora</button>
@endsection

@section('estilos')
    .arco .sol{transform-origin:16px 3.2px;animation:latido 2.8s ease-in-out infinite}
    .arco .interior{stroke-dasharray:40;animation:trazo 3.6s ease-in-out infinite alternate}
    .arco .horizonte{stroke-dasharray:26;animation:trazo-h 3.6s ease-in-out infinite alternate}
    @keyframes latido{0%,100%{transform:translateY(0);opacity:1}50%{transform:translateY(-1.2px);opacity:.75}}
    @keyframes trazo{from{stroke-dashoffset:40}to{stroke-dashoffset:0}}
    @keyframes trazo-h{from{stroke-dashoffset:10}to{stroke-dashoffset:0}}
    @media (prefers-reduced-motion:reduce){.arco *{animation:none!important;stroke-dasharray:none!important}}
@endsection
