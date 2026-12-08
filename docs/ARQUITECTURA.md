# Arquitectura de Aulora

## Multi-institución (multitenancy)

**Decisión:** una sola base de datos con columna `institucion_id` en cada tabla institucional y aislamiento obligatorio a nivel de modelo.

Por qué: un solo código y un solo despliegue para todos los colegios, migraciones únicas, costo bajo por cliente y consultas de plataforma sencillas. El riesgo (fugas entre instituciones) se controla con un scope global obligatorio y pruebas automatizadas. Si un cliente exigiera base de datos dedicada, `InstitucionActual` es el punto único para cambiar la conexión.

Piezas:

- `App\Support\Tenancy\InstitucionActual` (scoped): institución activa de la petición/job/comando. Métodos `establecer`, `id`, `dentroDe($inst, fn)`, `sinAislamiento(fn)` (solo plataforma), `claveCache()`, `rutaArchivos()`.
- `App\Models\Concerns\PerteneceAInstitucion`: scope global (`where institucion_id = activa`; **sin institución activa no devuelve nada**), autollenado de `institucion_id` al crear, prohíbe cambiarlo. Aplica también al route model binding → un id de otra institución responde 404.
- `ResolverInstitucion` (middleware web): fija la institución desde el usuario; cierra sesión si el usuario está inactivo o la institución suspendida.
- Middleware de ruta: `institucion` / `institucion:{modulo}` (módulo contratado en el plan) y `plataforma` (personal de Aulora). Permisos: `permiso:alumnos.ver` (spatie) o Policies.
- Roles por institución con spatie/laravel-permission en modo equipos (`team_foreign_key = institucion_id`). Catálogo cerrado en `App\Support\Permisos`; roles base creados por `ProvisionarInstitucion`.
- Archivos: disco `local` (privado) bajo `instituciones/{id}/…`. Se sirven solo por controladores que verifican institución y permiso. Nunca en `public`.
- Caché: claves con `InstitucionActual::claveCache()`. Jobs en cola: reciben `institucion_id` y ejecutan con `dentroDe()`.
- Bitácora: `App\Models\Actividad` (spatie/activitylog) con `institucion_id` automático y scope.
- Tablas sin `institucion_id` propio (`aplicaciones_pago`, `alumno_tutor`) se aíslan por sus padres; nunca se consultan solas desde rutas.

## Niveles

| Nivel       | Usuarios                                                    | Rutas                                                                                                           |
| ----------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Plataforma  | `users.institucion_id = null`, `es_admin_plataforma = true` | `/plataforma/*` (`routes/plataforma.php`)                                                                       |
| Institución | `users.institucion_id` = colegio                            | `/inicio`, módulos (`routes/escolar.php`, `finanzas.php`, `reportes.php`, `administracion.php`, `personal.php`) |
| Público     | —                                                           | `/`, `/solicitar-demo`, `/firma/{token}`                                                                        |

## Módulos

`App\Enums\Modulo` define el catálogo; `disponible()` dice cuáles están construidos. El plan (o la institución) activa módulos; la navegación (`resources/js/lib/navegacion.ts`) oculta lo no contratado y muestra «En preparación» para lo no construido.

## Finanzas

- `cargos` (adeudos) y `pagos` aplicados vía `aplicaciones_pago`. Saldo = monto − descuento + recargo − pagado.
- Todo registro/cancelación de pago en `DB::transaction` con `lockForUpdate` sobre los cargos. `clave_idempotencia` (UUID generado por el formulario) único → un doble envío no duplica el pago. Folio consecutivo por institución.
- Los pagos no se borran: se cancelan con motivo, quién y cuándo, y se revierte lo aplicado.
- Importes con `decimal(12,2)` y aritmética `bcmath`; nunca float.

## Reportes y PDF

- Reportes configurables (patrón del proyecto capacitaciones): catálogo cerrado de fuentes y campos con permiso por campo; la definición se valida contra el catálogo y se re-autoriza en cada ejecución. Vista previa, PDF y Excel.
- PDF con Chrome headless (spatie/browsershot + puppeteer). Chrome se descarga en `.cache/puppeteer` (`.puppeteerrc.cjs`), configurable en `config/pdf.php`.

## Migraciones

Desarrollo inicial (sin producción): se consolidan cambios editando las migraciones originales, nombres en español con timestamps ordenados. Tras el primer despliegue: migraciones incrementales.

## Usuarios de demostración (local, contraseña `password`)

- Plataforma: `plataforma@aulora.test`
- Colegio Valle Alto: `direccion@vallealto.test` (Dirección), `escolar@`, `caja@`, `contabilidad@vallealto.test`
- Instituto Bosque Norte: `direccion@bosquenorte.test`
