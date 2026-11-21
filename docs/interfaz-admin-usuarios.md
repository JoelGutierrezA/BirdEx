# Interfaz del CRUD administrativo de usuarios

La ruta `/admin/usuarios` y su detalle utilizan ahora **una sola interfaz** para modo real y demostración. Se retiraron la tabla y el componente demo de solo lectura; se reutilizó el panel CRUD ya implementado. Los datos y las operaciones se seleccionan por modo, sin respaldo ficticio ante errores de la API.

## Entrada desde el login publicado

El login mantiene **Entrar a BirdEx** y muestra un segundo botón **Ver administración (demo)** cuando el despliegue está en `APP_MODE=demo` con `DEMO_ACCESS_ENABLED=true`. En producción, el segundo botón abre exclusivamente `/admin/usuarios` o un detalle permitido solicitado previamente. Inicia la sesión demo de observador existente: `isAdmin` sigue siendo falso y no se genera una identidad, JWT o autorización real.

En producción demo, tanto el sidebar de escritorio como el menú móvil muestran únicamente Usuarios. El logo también vuelve a Usuarios; no se ofrecen enlaces a Dashboard, Catálogo, Avistamientos o Ubicaciones, y sus guards conservan el bloqueo. El CRUD utiliza el adaptador local existente, sin inicializar el servicio administrativo real.

En desarrollo se conserva el acceso administrativo demo completo. Con la bandera explícita el botón utiliza la nueva etiqueta; sin esa bandera mantiene la opción local anterior cuando está habilitada. En modo real el botón demo permanece oculto y siguen siendo obligatorias la autenticación y autorización existentes. No se modificaron servicios Auth reales, JWT, permisos de NestJS, Supabase, variables de Cloudflare ni la configuración de despliegue.

Pruebas específicas en `features/public/login/login-demo-preview.spec.ts`: ambos botones, entrada normal a Home, acceso publicado a Usuarios y detalle, rechazo de destinos bloqueados, filtrado de ambos sidebars y logo, bandera deshabilitada, conservación del acceso local y ocultación/protección en modo real. El código requiere un nuevo build/despliegue del frontend para aparecer en Cloudflare; no se realizó commit ni push automático.

## Componentes y servicios

- `pages/users/admin-users.ts`: entrada única del panel compartido.
- `pages/users/admin-real-users.ts` y `.html`: interfaz compartida, manteniendo su nombre histórico. Incluye tabla, detalle, filtros, paginación, formularios modales, estados y notificaciones diferenciadas.
- `components/confirm-action/admin-confirm.ts`: reutilizado para creación/edición y confirmaciones; se agregó proyección del formulario, cierre con Escape, foco inicial, captura de Tab/Shift+Tab y restauración del foco.
- `services/admin-users-data.ts`: contrato común y selección exclusiva del servicio real o local. Nunca cambia al servicio demo por un error de NestJS.
- `services/demo-admin-users.service.ts`: CRUD y persistencia ficticia independientes. Reutiliza `DEMO_USERS`, `DEMO_SIGHTINGS` y el catálogo existente, sin crear otros mocks de cuentas reales.
- `services/admin-demo.service.ts`: nombres y totales de otros componentes demo reflejan las modificaciones locales.
- `services/admin-users.service.ts`: conserva las llamadas reales existentes. La fecha puede ser `null` cuando el origen ficticio no dispone de ese dato.
- `shared/session/demo-access.ts`, `demo-session.guards.ts` y `features/public/login/login-page.ts`: permiten exclusivamente la vista de prueba de Usuarios en un despliegue demo publicado explícitamente habilitado. No modifican la autenticación real.
- Se retiraron `pages/users/admin-demo-users.ts` y la plantilla antigua `admin-users.html`, evitando dos experiencias CRUD separadas.

## Acciones disponibles

Nuevo usuario abre un modal con usuario, nombre público, correo, rol y el estado inicial existente. Editar precarga los datos sin permitir cambiar contraseña o correo. Se validan campos, longitud y unicidad; los errores permanecen dentro del modal sin mostrar éxito.

La tabla incorpora búsqueda por nombre/identificador, filtros de rol y estado, diez resultados por página, detalle, edición, activación/desactivación y eliminación. El filtro **Inactivos** corresponde a cuentas desactivadas (`suspended`); los estados de aceptación legal y eliminación pendiente conservan sus etiquetas propias y se muestran al listar Todos. La página se ajusta si se elimina el último resultado de una página.

Las operaciones de estado y eliminación requieren confirmación. La cuenta operadora de prueba no puede desactivarse, eliminarse ni perder su rol; se protege el último administrador activo. El servicio real sigue sujeto a los controles definitivos del backend.

El detalle conserva identificador, nombre público, username, rol, estado, fecha si existe, descubrimientos y avistamientos. En datos ficticios se conservan los nombres de los descubrimientos existentes; no se inventa una fecha para los registros originales. En modo real, los contadores `null` continúan mostrando **No disponible**.

Se mantienen sidebar, recursos oficiales, tipografías y tarjetas. La tabla conserva el diseño responsive existente, con etiquetas de celda en móvil; formulario y modal disponen de ancho acotado, desplazamiento vertical y controles cómodos.

## Separación de datos y permisos

### Demostración

Se muestra **Usuarios de prueba · cambios simulados solo en este navegador**, con resultados que identifican las operaciones como locales. No se afirma enviar invitaciones ni eliminar cuentas reales. El correo del formulario se valida, pero no se guarda ni se transmite.

La persistencia utiliza exclusivamente `birdex.demo.admin-users.v1`, con una ventana de 24 horas desde la última modificación, límite de 500 registros y validación de formato, identificadores demo y contadores. Un snapshot vencido, corrupto o incompatible se ignora. Si falla el almacenamiento, se informa que los cambios solo quedan en memoria. **Restablecer datos de prueba** solicita confirmación y elimina únicamente esa clave: no borra colecciones, avistamientos, preferencias o sesiones reales.

Las fuentes originales no se mutan. El operador simulado reutiliza `demo-admin`, manteniéndolo activo dentro de este conjunto ficticio para probar las restricciones coherentemente; esto no crea ni activa un usuario Auth.

Con `APP_MODE=demo` y `DEMO_ACCESS_ENABLED=true`, se puede abrir `/admin/usuarios` y entrar mediante el botón habitual sin credenciales. El retorno desde login conserva únicamente este destino de prueba permitido. Esta excepción de navegación:

- No cambia `DemoSessionService.isAdmin`, ni crea un JWT o una identidad Supabase.
- No inicializa `AdminUsersService` ni envía solicitudes administrativas a NestJS.
- Solo abre Usuarios y sus detalles; las otras rutas administrativas en producción conservan su bloqueo.
- Se deshabilita cuando no está habilitado explícitamente el demo publicado.

### Real

El adaptador utiliza exclusivamente el servicio NestJS existente: listado/detalle, invitación, edición, estado y eliminación pendiente. Se mantienen JWT, autorización administrativa del servidor y los controles de identidad, firma, aceptación legal y último administrador ya implementados. No se conceden permisos mediante localStorage o sessionStorage. Los datos demo guardados no se cargan como cuentas reales.

Los errores no inicializan ni muestran mocks. Una creación real solo muestra invitación enviada si el servicio devuelve éxito. DELETE real conserva el proceso `deletion: pending`, sin eliminación física. No se modificó ningún endpoint, migración, dato PostgreSQL ni configuración de Supabase o Render durante esta tarea.

## Verificación y pendientes

Resultado actualizado con el acceso desde login publicado: **454 pruebas Angular aprobadas en 53 archivos**, compilación de producción exitosa, verificación de recursos correcta y Prettier correcto en todos los archivos modificados. No se añadieron dependencias para esta interfaz. Continúa la advertencia de tamaño del bundle inicial indicada abajo.

Las pruebas incluyen CRUD local, validación y unicidad, filtros combinados, paginación y ajuste de página, persistencia/restauración, copia corrupta o vencida, fallo de almacenamiento, protección de cuenta operadora/último administrador, detalle y descubrimientos. La integración verifica el modal, confirmaciones, cierre por Escape, Tab/Shift+Tab, recuperación del foco y regreso desde login sin credenciales. También comprueba ausencia de inicialización del servicio real, llamadas fetch o uso del SDK Auth desde demo; rechazo de usuarios reales sin autorización y ausencia de fallback ficticio al fallar la API.

El build y la verificación de recursos públicos pasaron, con **26 recursos**, 12 fotografías, salida SPA, logo/iconos, GeoJSON y worker conservados. Persiste la advertencia Angular de bundle inicial de aproximadamente **612,64 kB**, frente al umbral de advertencia de 500 kB; no se modificó el presupuesto para ocultarla.

**Comprobación visual pendiente:** el control del navegador se detuvo porque no pudo verificar la URL de Windows con suficiente confianza. No se eludió ese bloqueo ni se afirma haber comprobado visualmente móvil/escritorio. Revisar manualmente la tabla y el modal a 375 px y escritorio, incluyendo desplazamiento, acciones, cierre y foco. El comportamiento DOM y la navegación sí están cubiertos por pruebas automatizadas.

El código aún requiere un nuevo despliegue del frontend para aparecer en Cloudflare Pages. Se conservan sus variables demo actuales. Las operaciones reales siguen dependiendo de la configuración administrativa y de una identidad administradora auténtica; esta tarea no las habilita. Sin Docker, commit ni push.
