# Estado actual de Aulora

Corte: 8 de diciembre de 2026 (commit `f1923eb` en `main`).

Este documento es para quien retome el proyecto: qué funciona, qué no, dónde buscar bugs y qué le falta al sistema. Antes de tocar código lee también [`ARQUITECTURA.md`](ARQUITECTURA.md), [`../DESIGN.md`](../DESIGN.md) y [`../README.md`](../README.md).

## Stack y reglas del proyecto

- Laravel 13 + Inertia + React/TypeScript + Tailwind v4, MariaDB. Una sola base con `institucion_id` (ver `ARQUITECTURA.md`).
- Todo en español: interfaz, commits, migraciones (con timestamps ordenados), nombres de clases y rutas.
- Nada de «huellas» de Laravel ni de apariencia generada por IA en la interfaz.
- El aislamiento por institución lleva siempre una prueba que lo verifique.
- Los permisos se validan en el backend. Ocultar un botón no cuenta como permiso.
- Los archivos de menores van en el disco privado `local`, nunca en `public`.
- No se inventan clientes, métricas ni precios en la página comercial.
- Un módulo sin construir no finge funcionar: aparece como «En preparación».

### Verificación antes de subir

```bash
npx tsc --noEmit
npx vp check --fix
npx vp build
php artisan wayfinder:generate      # si cambiaste rutas
php artisan test --compact           # 219 pruebas en verde al corte
npx playwright test                  # 14 pruebas (escritorio y móvil); servidor en http://127.0.0.1:8123
```

## Qué está construido

| Módulo (`App\Enums\Modulo`) | Estado | Notas |
| --- | --- | --- |
| Control escolar | Listo | Alumnos, tutores, inscripciones, expedientes digitales, tipos de documento, consentimientos con firma remota (`/firma/{token}`), aviso de privacidad |
| Estructura académica | Listo | Planteles, ciclos, grados, grupos |
| Finanzas y cobranza | Listo | Conceptos, cargos, becas, pagos con idempotencia y folio, cancelación con motivo, estados de cuenta, cobranza, **fichas del próximo mes** (`/caja/fichas/imprimir`, 3 por hoja carta con QR) |
| Reportes | Listo | Catálogo cerrado de campos con permiso por campo; vista previa, PDF (Browsershot) y Excel |
| Personal (recursos humanos) | Listo | Empleados con expediente digital |
| Inventario | Listo | Productos, categorías, existencias, QR |
| Punto de venta | Listo | Caja con turnos, escaneo QR desde el teléfono, ventas y cobro de fichas |
| Admisiones, asistencia, calificaciones, horarios, comunicados, calendario, portal familiar, nómina | **No construidos** | Salen como «En preparación» (`Modulo::disponible()`) |

Otras piezas:

- **Plataforma (superadmin)** (`plataforma@aulora.test`):
  - Instituciones, planes y solicitudes de demo.
  - Interruptor de módulos por colegio.
  - Pagos de suscripción manuales (efectivo, transferencia, etc.) que extienden `instituciones.vigente_hasta`.
  - Estado de cada colegio: al corriente, por vencer o vencido.
- **Studio:** editor por bloques de la página comercial y de las páginas públicas de cada colegio.
- **Landing (`/`):** siempre en modo claro (`data-pagina-clara` + `forzarModoClaro()`), paleta grafito con acento amarillo y tipografía Schibsted Grotesk.
- **PWA:** manifest, `sw.js` (solo guarda estáticos), página sin conexión y página 503 con la marca.
- **Seguridad de cuenta:** Fortify con verificación en dos pasos y bitácora de actividad (spatie/activitylog) por institución.

## Bugs conocidos o probables (revisar primero)

1. **Hidratación SSR.** Ya se corrigieron varios casos:
   - `TablaDatos` con visibilidad por ancho de ventana.
   - `new Date()` en ciclos.
   - `inputMode` de react-aria en `CampoNumero`.
   - Tiempos relativos.

   Regla: nada que dependa de `window`, `Date.now()`, `localStorage` o del locale se calcula durante el render. Se aplica en `useEffect`. Si aparece «Hydration failed» en consola, busca por ahí. La prueba e2e «recorrido de Dirección» lo detecta.
2. **Modo oscuro dentro del Studio.** El lienzo del editor vive dentro del panel. Si el usuario tiene modo oscuro, los bloques de la landing pueden heredar estilos `dark:`, porque `forzarModoClaro()` solo actúa fuera del editor (`enEditor`). Hay que revisarlo en el editor con el sistema en oscuro.
3. **Prop `institucion` reservada.** Ninguna página Inertia debe recibir una prop llamada `institucion`, porque choca con la prop compartida. Usa otro nombre (`colegio`, `registro`…).
4. **Permiso de fichas.** Imprimir fichas ahora exige el módulo `finanzas` (antes `punto_venta`). Un colegio con punto de venta pero sin finanzas ya no puede imprimirlas. Esto fue intencional, pero puede sorprender.
5. **Datos demo alterados.**
   - Durante las pruebas se generaron las fichas de diciembre de Valle Alto.
   - Los módulos de Valle Alto se restablecieron a los del plan.

   Si algo se ve raro en local, corre `php artisan migrate:fresh --seed`.
6. **`git add` con rutas inexistentes.** Si una ruta no existe, el comando entero falla y no agrega nada. Revisa `git status` antes de cada commit.
7. **La suscripción vencida no bloquea nada.** Solo muestra un aviso (`avisoSuscripcion`). Fue una decisión intencional. Si se quiere suspender al vencer, falta implementarlo; ver `app/Services/Plataforma/Suscripciones.php`.
8. **Advertencias de `vp check`.** Quedan warnings, no errores, en archivos viejos. Conviene limpiarlas poco a poco.
9. **Correo de contacto.** `contacto@aulora.mx` aparece en la landing y falta que el dueño lo confirme. Además, `.env.example` sigue con `MAIL_FROM_ADDRESS="hello@example.com"` y `MAIL_MAILER=log`.
10. **Comando `inspire` en `routes/console.php`.** Es un resto del esqueleto de Laravel y hay que quitarlo.

## Lo que le falta al sistema (mi punto de vista, por prioridad)

### Imprescindible antes de vender

- **Tareas programadas.** `routes/console.php` está vacío. Falta:
  - Generar colegiaturas cada mes de forma automática.
  - Aplicar recargos por pago tardío; hoy son manuales.
  - Marcar suscripciones por vencer.
  - Limpiar tokens de firma vencidos.
- **Notificaciones y correo.** No existen `app/Notifications`, `app/Mail` ni `app/Jobs`. Falta:
  - Recibo de pago por correo al tutor.
  - Recordatorio de vencimiento.
  - Aviso al superadmin cuando llega una solicitud de demo.
  - Aviso al colegio de que su suscripción está por vencer.
- **Respaldos.** No hay respaldo automático de la base de datos ni de `storage/app/instituciones`, que guarda documentos de menores. Recomiendo spatie/laravel-backup con destino externo cifrado.
- **Facturación (CFDI 4.0).** Los colegios en México facturan colegiaturas (complemento IEDU). Sin esto muchos no podrán adoptar el sistema. Se integra con un PAC (Facturama, SW Sapien, etc.).
- **Pagos en línea.** Las fichas ya llevan QR, pero falta referencia bancaria o SPEI/OXXO (Conekta, Openpay, Stripe MX) y la conciliación automática.
- **Despliegue documentado.** Faltan el servidor de colas (`queue:work` con supervisor), el cron de `schedule:run`, HTTPS, el dominio por colegio y Chrome headless en el servidor para los PDF.

### Muy valioso

- **Portal familiar.** Es lo que más piden los padres: saldo, fichas descargables, pago en línea, avisos y calificaciones. Ya existe el módulo en el enum.
- **Calificaciones y boletas,** con formatos SEP para primaria y secundaria.
- **Asistencia,** con pase de lista desde el celular del docente.
- **Comunicados,** con avisos por grupo y confirmación de lectura.
- **Importación masiva** de alumnos y tutores desde Excel, para el primer día de cada colegio.
- **Reinscripción masiva** al cambiar de ciclo: promover grupos completos.
- **Corte de caja imprimible** y reporte de ingresos por método de pago.

### Mejoras de calidad

- Más pruebas e2e en móvil del flujo de caja con QR y de la firma remota.
- Pruebas de aislamiento para las tablas nuevas (`pagos_suscripcion` es de plataforma; vigilar que ninguna ruta de institución la exponga).
- Límites de peticiones (`throttle`) en `/solicitar-demo` y `/firma/{token}`.
- Medir el tamaño del bundle: motion + GSAP + react-aria pesan. Conviene cargar GSAP solo en la landing.
- Accesibilidad: revisar contraste del amarillo `#f2c230` sobre blanco. Úsalo solo como fondo, nunca como texto.
- Rendimiento: índices compuestos `(institucion_id, …)` en `cargos`, `pagos` y `alumnos` cuando haya datos reales; revisar N+1 en cobranza y reportes.

## Dónde está cada cosa

| Tema | Ruta |
| --- | --- |
| Tenancy | `app/Support/Tenancy/InstitucionActual.php`, `app/Models/Concerns/PerteneceAInstitucion.php` |
| Catálogo de permisos | `app/Support/Permisos.php` |
| Navegación del panel | `resources/js/lib/navegacion.ts` |
| Fichas de pago | `app/Services/Caja/FichasDelMes.php`, `QrFicha.php`, `resources/views/pdf/fichas-pago-impresion.blade.php` |
| Suscripciones | `app/Services/Plataforma/Suscripciones.php`, `resources/js/components/plataforma/` |
| Landing | `resources/js/components/comercial/` (bloques, primitivas, renderizador) |
| Componentes base | `resources/js/components/sistema/` |
| Pruebas | `tests/Feature/<Módulo>/`, `tests/e2e/recorrido.spec.ts` |
