{{-- Fotos de un mismo documento (capturadas con cámara) combinadas en un PDF: una imagen por página. --}}
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>{{ $titulo }}</title>
    <style>
        @page { size: letter portrait; margin: 8mm; }
        * { box-sizing: border-box; }
        html, body { margin: 0; padding: 0; }
        .pagina { width: 100%; height: 262mm; display: flex; align-items: center; justify-content: center; page-break-after: always; break-after: page; }
        .pagina:last-child { page-break-after: auto; break-after: auto; }
        .pagina img { max-width: 100%; max-height: 100%; object-fit: contain; }
    </style>
</head>
<body>
    @foreach ($paginas as $imagen)
        <div class="pagina"><img src="{{ $imagen }}" alt=""></div>
    @endforeach
</body>
</html>
