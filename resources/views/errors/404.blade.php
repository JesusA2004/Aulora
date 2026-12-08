@extends('errors.marco')

@section('titulo', 'Página no encontrada')
@section('codigo', 'Error 404')
@section('mensaje', 'No encontramos esta página.')

@section('explicacion')
    <p>La dirección puede estar mal escrita, o el registro ya no existe o pertenece a otra institución.</p>
    <p>Revisa el enlace o vuelve al inicio para buscarlo desde el menú.</p>
@endsection

@section('acciones')
    <a class="boton boton-primario" href="/inicio">Ir al inicio</a>
    <a class="boton boton-secundario" href="javascript:history.back()">Regresar</a>
@endsection
