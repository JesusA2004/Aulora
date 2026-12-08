@extends('errors.marco')

@section('titulo', 'Sin permiso')
@section('codigo', 'Error 403')
@section('mensaje', 'Tu usuario no tiene permiso para ver esto.')

@section('explicacion')
    <p>{{ $exception->getMessage() && $exception->getMessage() !== 'This action is unauthorized.' ? $exception->getMessage() : 'El acceso a esta sección depende del rol asignado por tu institución o del plan contratado.' }}</p>
    <p>Si necesitas entrar, pide a la dirección o a la administración de tu colegio que revise tus permisos.</p>
@endsection

@section('acciones')
    <a class="boton boton-primario" href="/inicio">Ir al inicio</a>
    <a class="boton boton-secundario" href="javascript:history.back()">Regresar</a>
@endsection
