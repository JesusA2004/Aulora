<?php

/*
| Studio del sitio comercial.
|
| `tipos_bloque` es la lista blanca de bloques aceptados al guardar una
| página. Debe mantenerse sincronizada con las claves de
| resources/js/components/comercial/bloques/registro.ts (hay una prueba que
| lo verifica cuando el registro existe).
*/

return [
    'tipos_bloque' => [
        'navegacion',
        'hero',
        'demostraciones',
        'modulos',
        'beneficios',
        'multi-institucion',
        'expedientes',
        'texto-imagen',
        'galeria',
        'cifras',
        'video',
        'llamada-accion',
        'planes',
        'solicitud-demo',
        'preguntas',
        'contacto',
        'pie',
    ],

    'animaciones' => ['ninguna', 'revelar', 'escalonado', 'parallax', 'marquesina', 'contador', 'flotar', 'zoom-suave'],

    'limites' => [
        'bloques' => 80,
        'profundidad' => 5,
        'texto' => 5000,
        'elementos_lista' => 60,
    ],

    'medios' => [
        'disco' => 'public',
        'carpeta' => 'sitio',
        'maximo_kb' => 8192,
        'ancho_maximo' => 2400,
        'calidad_webp' => 82,
    ],
];
