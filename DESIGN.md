# Aulora — sistema de diseño

Plataforma de gestión escolar para colegios en México. Dos personalidades: **comercial** (página pública: vender) y **administrativa** (el sistema: trabajar rápido). Comparten paleta y símbolo; difieren en ritmo y densidad.

## Principios

1. **Herramienta antes que adorno.** El sistema se usa ocho horas al día en una caja o una dirección: densidad cómoda, cero decoración que no informe.
2. **Cálido, no genérico.** Verde bosque y latón sobre papel: se siente a institución educativa con historia, no a plantilla SaaS morada.
3. **Un solo gesto memorable por pantalla.** En el sistema: el indicador de latón que se desliza en la navegación. En la página comercial: la demostración viva del producto en el hero.
4. **El movimiento responde a la persona.** Animaciones al abrir, guardar, filtrar, confirmar. Nada se anima solo para llamar la atención dentro del sistema.
5. **Los datos son reales.** Cifras, gráficas y listas vienen del backend. Nunca constantes en el frontend que aparenten funcionar.

## Color (tokens en `resources/css/app.css`)

| Token                                           | Valor claro | Uso                                                          |
| ----------------------------------------------- | ----------- | ------------------------------------------------------------ |
| `primary` / bosque-800                          | `#193F35`   | Acción principal, barra lateral, encabezados de tabla en PDF |
| `secondary` / salvia                            | `#DDE9E1`   | Selección, etiquetas, fondos de énfasis suave                |
| `background` / papel                            | `#F7F8F5`   | Fondo de la aplicación                                       |
| `surface`                                       | `#FFFFFF`   | Superficies de trabajo (tablas, formularios, paneles)        |
| `foreground` / tinta                            | `#17251F`   | Texto                                                        |
| `brass` / latón                                 | `#D7A76B`   | Acento escaso: indicador activo, hoy en calendario, marcas   |
| `success` `warning` `danger` `info` (+ `-soft`) |             | Estados; siempre con texto, nunca solo color                 |

Reglas: usar SIEMPRE clases de token (`bg-primary`, `text-muted-foreground`, `border-border`), nunca hex sueltos en componentes. Prohibido: gradientes morado/azul, glassmorphism, sombras grises difusas, más de un acento.

## Tipografía

- **Manrope** (`font-display`, 600–800): títulos, cifras grandes, marca. Tracking ligeramente negativo.
- **Inter** (`font-sans`, 400–600): interfaz y texto. Cifras con `cifras` (tabular-nums).
- Escala del sistema: 12 / 13 / 14 (base) / 15 / 18 / 22 / 26. Títulos de página 26px bold.
- Sentence case en todo. **Sin** etiquetas en MAYÚSCULAS espaciadas, sin «eyebrows» sobre cada título, sin resaltar una sola palabra del título en otro color.

## Forma y espacio

- Radios: controles 8px (`rounded-md`), paneles/tablas 14px (`rounded-xl`), píldoras de estado `rounded-full`. No redondear de más.
- Espaciado base 4px. Páginas: `px-4 sm:px-6 lg:px-8`, ancho máx. 1440px.
- Sombras: `shadow-xs` en superficies, `shadow-lg` solo en flotantes (popover, panel lateral, barra de acciones).
- No meter todo en tarjetas: un indicador es etiqueta + cifra + contexto. Agrupa con espacio y líneas finas.

## Movimiento (Motion en el sistema, GSAP solo en la página comercial)

- Presets en `resources/js/lib/movimiento.ts`: `rapida` 140ms, `base` 220ms, `resorte` (spring 520/38).
- Entradas de vista: 200ms, 6px. Paneles laterales: vaul. Barras de acciones masivas: spring.
- Prohibido: fade-up escalonado en cada sección del sistema, animar filas de tablas grandes, animaciones > 300ms en flujos de captura.
- `MotionConfig reducedMotion="user"` ya está en `app.tsx`; el CSS anula transiciones con `prefers-reduced-motion`.

## Componentes compartidos (`resources/js/components/sistema/`)

Usar estos antes de crear otros. Si falta algo genérico, se agrega aquí, no en el módulo.

| Componente                                                         | Archivo                 | Para qué                                                                                                                                         |
| ------------------------------------------------------------------ | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `EncabezadoPagina`                                                 | `encabezado-pagina.tsx` | Título, migas, descripción, acciones. Fija el `<title>`.                                                                                         |
| `TablaDatos`                                                       | `tabla-datos.tsx`       | TanStack Table: orden, columnas visibles (persistidas), selección + acciones masivas, virtualización >120 filas. `meta: { numerica, etiqueta }`. |
| `Paginacion`                                                       | `paginacion.tsx`        | Paginador de Laravel (`Paginado<T>` en `types/ui.ts`).                                                                                           |
| `BusquedaServidor`, `CampoBusqueda`, `FiltroSegmentado`            | `busqueda.tsx`          | Filtros en la URL con recarga parcial.                                                                                                           |
| `PanelLateral`, `ListaDatos`                                       | `panel-lateral.tsx`     | Consultar/editar sin salir del listado.                                                                                                          |
| `Selector`, `SelectorMultiple`                                     | `selector.tsx`          | React Aria con búsqueda, grupos y teclado.                                                                                                       |
| `SelectorFecha`, `SelectorRangoFechas`                             | `selector-fecha.tsx`    | es-MX, lunes primero, salto mes/año, atajos de rango, marcas. Valores `AAAA-MM-DD`.                                                              |
| `CampoMoneda`, `CampoPorcentaje`, `CampoCantidad`, `CampoTelefono` | `campo-numero.tsx`      | Entradas numéricas formateadas.                                                                                                                  |
| `Campo`, `claseControl`                                            | `campo.tsx`             | Etiqueta + ayuda + error accesibles.                                                                                                             |
| `Estado`, `tonoPorEstado`                                          | `estado.tsx`            | Píldora de estado con punto + texto.                                                                                                             |
| `Indicador`, `CifraAnimada`                                        | `cifra.tsx`             | Number Flow.                                                                                                                                     |
| `Vacio`                                                            | `vacio.tsx`             | Estado vacío con acción.                                                                                                                         |
| `Confirmar`                                                        | `confirmar.tsx`         | Diálogo de confirmación con verbo explícito.                                                                                                     |
| `SubirArchivo`                                                     | `subir-archivo.tsx`     | Arrastrar/soltar con validación.                                                                                                                 |
| `SimboloAulora`, `LogotipoAulora`                                  | `marca.tsx`             | Marca.                                                                                                                                           |

Primitivas shadcn (`components/ui/*`) solo como infraestructura (Dialog, DropdownMenu, Button, Input, Tooltip). Formateo: `lib/formato.ts` (`formatoMoneda`, `formatoFecha`, `formatoRelativo`…). Permisos en UI: `usePermisos()` de `lib/permisos.ts`.

## Escritura

- Español de México, tú. Verbos concretos: «Registrar pago», «Dar de baja», «Generar colegiaturas» — y el aviso usa el mismo verbo («Pago registrado»).
- Errores: qué pasó y cómo resolverlo, sin disculpas. Vacíos: invitan a la acción.
- Nunca inventar clientes, testimonios, métricas comerciales ni precios.

## Responsive y PWA

- Todo debe funcionar de 360px a escritorio ancho. Tablas: ocultar columnas secundarias en móvil (`visibilidadInicial`) o desplazar horizontalmente; acciones primarias siempre visibles.
- Objetivos táctiles ≥ 40px en móvil. Captura de documentos con cámara (`capture="environment"`).
- Se instala como PWA (manifest + service worker); verificar con Playwright en 390×844 y 1440×900.
