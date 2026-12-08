@extends('errors.marco')

@section('titulo', 'Error del servidor')
@section('codigo', 'Error 500')
@section('mensaje', 'Algo falló de nuestro lado.')

@section('explicacion')
    <p>El equipo de Aulora ya recibió el registro del error. Tu información no se perdió: lo que estaba guardado sigue guardado.</p>
    <p>Intenta de nuevo en unos minutos. Si estabas registrando un pago, revisa el estado de cuenta antes de capturarlo otra vez.</p>
@endsection

@section('acciones')
    <a class="boton boton-primario" href="javascript:location.reload()">Intentar de nuevo</a>
    <a class="boton boton-secundario" href="/inicio">Ir al inicio</a>
@endsection
