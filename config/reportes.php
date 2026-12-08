<?php

/*
| Reportes configurables: paleta, límites y gráficas. Los colores salen de la
| identidad de Aulora (bosque, salvia, latón sobre papel). 'texto' es la tinta
| que va encima del color (encabezados de tabla en PDF y Excel).
*/
return [

    'colores' => [
        'bosque' => ['etiqueta' => 'Bosque', 'hex' => '#193F35', 'texto' => '#FFFFFF'],
        'pino' => ['etiqueta' => 'Pino', 'hex' => '#2E6150', 'texto' => '#FFFFFF'],
        'salvia' => ['etiqueta' => 'Salvia', 'hex' => '#5E8A75', 'texto' => '#FFFFFF'],
        'laton' => ['etiqueta' => 'Latón', 'hex' => '#D7A76B', 'texto' => '#17251F'],
        'pizarra' => ['etiqueta' => 'Pizarra', 'hex' => '#2E4A62', 'texto' => '#FFFFFF'],
        'tinta' => ['etiqueta' => 'Tinta', 'hex' => '#17251F', 'texto' => '#FFFFFF'],
    ],

    // Tonos de apoyo del documento impreso.
    'tonos' => [
        'tinta' => '#17251F',
        'tenue' => '#5B6A62',
        'linea' => '#E2E6DF',
        'papel' => '#F7F8F5',
        'salvia' => '#DDE9E1',
        'laton' => '#D7A76B',
    ],

    // Secuencia categórica de las gráficas de pastel (validada para daltonismo
    // y contraste sobre blanco). Se asigna en orden fijo; lo que pase de seis
    // categorías se agrupa en «Otros» con el gris.
    'grafica' => ['#13805F', '#C17A1E', '#2F6FB0', '#C2493E', '#8457C2', '#6E9A1F'],
    'grafica_otros' => '#9AA59F',

    'limites' => [
        'vista_previa' => 50,
        'columnas' => 40,
        'filtros' => 12,
        'orden' => 3,
        'filas_pdf' => 5000,
        'filas_excel' => 60000,
        'categorias_barras' => 20,
        'categorias_pastel' => 6,
    ],
];
