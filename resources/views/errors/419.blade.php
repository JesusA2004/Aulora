@extends('errors.marco')

@section('titulo', 'La sesión expiró')
@section('codigo', 'Error 419')
@section('mensaje', 'La página estuvo abierta demasiado tiempo.')

@section('explicacion')
    <p>Por seguridad, los formularios caducan después de un tiempo sin actividad. Lo que capturaste no se guardó.</p>
    <p>Recarga la página e inténtalo de nuevo.</p>
@endsection

@section('acciones')
    <a class="boton boton-primario" href="javascript:location.reload()">Recargar página</a>
    <a class="boton boton-secundario" href="/login">Iniciar sesión</a>
@endsection
