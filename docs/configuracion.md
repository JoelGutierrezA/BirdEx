# Etapa 6C: Configuración y preferencias

## Ruta y accesos

`/configuracion` utiliza el layout interno y los guards demo existentes. Sin demo
redirige a login conservando el destino. Se accede desde una opción inferior del
sidebar, antes de la salida, y desde la fila Configuración de Mi Perfil.
Se reutiliza el icono de engranaje aportado en `assets/Iconos/`.

El sidebar destaca Configuración y deja inactivos sus cinco enlaces principales.
En móvil se mantiene Perfil activo. El encabezado de escritorio muestra el título
Configuración. No se añaden destinos a la barra inferior ni se cambian sus estilos,
orden, iconos o Home circular.

## Preferencias locales

`PreferencesService` separa las señales y validación de la UI. `PreferencesStorage`
y el token `PREFERENCES_STORAGE` aíslan la persistencia; `LocalPreferencesStorage`
es el adaptador actual. El contrato de preferencias contiene solo versión y región,
sin credenciales ni datos del perfil. Esta frontera permite sustituir la persistencia
local al integrar el backend en una etapa futura.

La clave es `birdex.preferences.v1`, con este formato:

```json
{"version":1,"defaultRegionId":"CL-LL"}
```

`null` significa sin región predeterminada. Las opciones y la validación reutilizan
las 16 regiones existentes; no se añaden copias de datos geográficos. Una preferencia
ausente usa Chile. JSON, versiones o identificadores inválidos usan ese mismo valor
y muestran un aviso sin sobrescribir silenciosamente el dato anterior.
Elegir una región válida vuelve a guardar únicamente el contrato permitido.

Si el almacenamiento está bloqueado o sin cuota, la elección funciona en memoria
durante la visita y se informa que no pudo persistirse. No se emplean bibliotecas
de estado adicionales. La selección restaurada se sincroniza con las opciones del
select mediante Angular Forms, también después de recargar.

## Prioridad del mapa

1. Ubicación elegida explícitamente.
2. Estado de navegación restaurado, incluidos cámara y filtros.
3. Región predeterminada, con las coordenadas y zoom de referencia ya existentes.
4. Vista inicial de Chile.

`ExplorationStateService.initializeDefault()` aplica una referencia una sola vez al
primer acceso. Una selección, desplazamiento, filtro o «Ver Chile» marca el estado
como iniciado. El hook de entrada de MapPage consulta PreferencesService y las
ubicaciones existentes antes de capturar la cámara inicial.

Modificar la preferencia no sustituye un mapa previamente explorado, aunque su
ubicación sea Chile. Una recarga completa crea un nuevo estado efímero y aplica la
preferencia guardada. No se cambia MapLibre, OpenFreeMap, las geometrías, los datos
mock ni la lógica de geolocalización. No se solicita GPS automáticamente.

## Secciones de la página

- Cuenta: nombre fijo Explorador BirdEx y estado Cuenta de demostración. Edición,
  correo y contraseña son texto informativo de futuras funciones.
- Preferencias: región funcional y Español como idioma actual. Otros idiomas quedan
  anunciados, sin traducciones ni controles que aparenten estar disponibles.
- Privacidad: perfil, avistamientos, fotos y ubicaciones como funciones futuras.
  Se informa del almacenamiento local y la ausencia de publicaciones remotas.
- Notificaciones: información de disponibilidad futura. No se invocan APIs de
  permisos ni se implementan notificaciones.
- Datos: contadores reales de listas y avistamientos, almacenamiento de fotos en
  IndexedDB, ausencia de sincronización y eliminación confirmada.

## Eliminación de datos personales

La página no ejecuta el borrado al cargar ni al abrir el diálogo. Este explica los
datos afectados y que la acción no se puede deshacer. Inicialmente enfoca Cancelar,
mantiene Tab/Shift+Tab entre las acciones y permite Escape. Cancelar/Escape conservan
los datos y devuelven el foco al botón de apertura.

Solo «Sí, eliminar mis datos locales» invoca `PersonalDataService.erase()`, con el
diálogo abierto. Durante el trabajo se deshabilitan las acciones y se anuncia el
estado. El servicio evita ejecuciones duplicadas y devuelve resultados por dominio.

| Almacén | Operación confirmada |
| --- | --- |
| `localStorage/birdex.collections.v1` | Quitar solo esa clave, verificar y vaciar el estado de colecciones/descubrimientos |
| `localStorage/birdex.sightings.v1` | Quitar solo esa clave y verificar antes de tocar sus fotos |
| IndexedDB `birdex-sightings-photos`, store `photos` | Vaciar solo el store de fotografías personales mediante una transacción |
| `localStorage/birdex.preferences.v1` | Se conserva |
| `sessionStorage/birdex.demo-session.v1` | Se conserva |
| Otras claves, bases o stores | Se conservan |
| Catálogo y fotografías estáticas | Se conservan |

Las operaciones usan los adaptadores existentes. Colecciones espera sus escrituras
en cola antes de borrar la clave. Avistamientos realiza el borrado dentro de su cola
exclusiva y del bloqueo Web Locks existente cuando el navegador lo ofrece. Nunca se
usa `localStorage.clear()` ni `indexedDB.deleteDatabase()`: el `clear()` de IndexedDB
se limita al store `photos`, que contiene solo fotografías personales de BirdEx.

No se migra ni cambia el formato de colecciones o avistamientos. Los servicios
actualizan sus señales al confirmar cada eliminación, de modo que Home, Perfil,
Mi BirdEx y los indicadores de descubrimiento reflejan el resultado al navegar.

## Errores y borrados parciales

`localStorage` e IndexedDB no comparten una transacción. La acción puede ser parcial
y la UI informa por separado colecciones, historial y fotos, sin afirmar éxito total.

- Si no se confirma el borrado de colecciones, su estado en memoria se conserva.
- Si no se confirma el borrado del historial, no se toca el store de fotos asociadas.
- Si el historial se borra pero las fotos fallan, se vacía el historial en memoria y
  se marca limpieza pendiente. Las fotos pueden seguir en el dispositivo.
- Se puede reintentar desde el mismo botón, con una nueva confirmación. La limpieza
  habitual de fotos huérfanas al cargar avistamientos continúa funcionando.
- El borrado explícito también permite quitar metadatos dañados sin exigir primero
  una recuperación o escritura que pueda fallar por cuota.

No se cierra la sesión demo ni se eliminan preferencias. No se permite cancelar a
mitad de la operación ya confirmada; al terminar se muestran los resultados.

## Archivos creados y modificados

Nuevos dentro de `front/src/app/features/private/settings/`:

```text
models/preferences.ts
storage/preferences-storage.ts
storage/local-preferences-storage.ts
services/preferences.service.ts
services/preferences.service.spec.ts
services/personal-data.service.ts
services/personal-data.service.spec.ts
pages/settings-page/settings-page.ts
pages/settings-page/settings-page.html
pages/settings-page/settings-page.scss
pages/settings-page/settings-page.spec.ts
```

Integraciones, relativas a `front/src/app/`:

- `app.routes.ts` y `shared/session/demo-session.guards.ts`: ruta y destino de retorno.
- `layouts/internal-layout/sidebar/sidebar.ts`: acceso inferior con icono existente.
- `layouts/internal-layout/navigation-context.ts` y
  `layouts/internal-layout/navigation-links/navigation-links.ts`: estado Configuración
  en escritorio y Perfil en móvil, sin alterar los cinco destinos ni sus estilos.
- `features/private/profile/profile-page.html` y `.scss`: fila de opciones del perfil.
- `features/private/map/pages/map-page/map-page.ts` y
  `features/private/map/services/exploration-state.service.ts`: referencia inicial respetando
  las vistas anteriores.
- `features/private/collection/storage/collection-storage.ts`,
  `local-collection-storage.ts` y `features/private/collection/services/collection.service.ts`:
  operación acotada para borrar colecciones y actualizar su estado.
- `features/private/sightings/storage/sighting-repository.ts`, `local-sighting-repository.ts`,
  `local-sighting-metadata.ts`, `indexeddb-photo-storage.ts` y
  `features/private/sightings/services/sightings.service.ts`: operación exclusiva de borrado,
  limpieza del store de fotos y actualización del historial.
- `app.spec.ts`, `shared/session/demo-session.guards.spec.ts`,
  `features/private/map/pages/map-page/map-page.spec.ts`: acceso, navegación y prioridades.
- Fixtures en `features/private/sightings/services/sightings.service.spec.ts` y
  `features/private/sightings/storage/local-sighting-repository.spec.ts`: nuevos métodos del
  contrato, conservando los recorridos anteriores.
- `README.md`, `docs/README.md` y este documento: alcance y uso actualizado.

Se respetaron los cambios previos de navegación móvil y los PNG aportados por el
usuario, incluidos Configuración y Salir. No se modificó ningún asset existente.

## Validaciones

Verificado el 15 de noviembre de 2026, con Node.js 24.21.0 y Brave/Chromium nativo.

| Comprobación | Resultado |
| --- | --- |
| `npm run build --prefix front` | Correcto, sin avisos de presupuesto |
| `npm test --prefix front -- --watch=false` | 184 pruebas en 26 archivos, todas correctas |
| Accesos por sidebar, Mi Perfil y enlace directo invitado | Correctos |
| Preferencia guardada y restaurada tras recargar | Correcta |
| Prioridad de selección, cámara/filtros y «Ver Chile» sobre la preferencia | Correcta |
| Cancelar/Escape y ciclo de foco del diálogo | Correctos; no borran datos |
| Borrado de datos personales y actualización de Home | Correctos, también tras recargar |
| Fallo del historial o del store de fotos y reintento confirmado | Correctos; se informa de resultados parciales |
| Limpieza de fotos pendiente tras recargar | Se conserva el aviso y no reaparecen avistamientos |
| Preferencia corrupta y fallo de escritura por cuota | Recuperación y estado temporal en memoria correctos |
| `git diff --check` y formato de los archivos frontend cambiados | Correctos |

Las pruebas nuevas cubren almacenamiento inválido/no disponible, las 16 regiones,
selección del valor restaurado después de renderizar opciones, separación de claves,
guard, indicadores activos, datos corruptos, borrados fallidos o silenciosamente
ineficaces, operación duplicada y espera de escrituras pendientes.

Se verificaron Configuración y su diálogo en 320, 375, 390, 430, 768, 1023, 1024 y
1440 px; la barra móvil conserva sus cinco destinos y la geometría exacta de Home
al navegar entre Home, Perfil y Configuración. Sin desbordamiento horizontal.
El botón de borrado queda accesible por encima de la barra al desplazarse.

La auditoría de accesibilidad abarcó 25 vistas de Configuración, Perfil y diálogo,
con 661 comprobaciones de texto: mínimo 4.92:1 para texto normal y 11.25:1 para
texto grande. Pasaron 50 comprobaciones de bordes de controles y 50 de foco visible.
También se verificaron el diálogo a 320 × 640 y las fuentes de respaldo.

Los recorridos usaron datos y una fotografía real en contextos de navegador
aislados. Se compararon JSON y huellas SHA-256 antes y después de cancelar:
idénticos. Tras confirmar se vacían solo los datos personales. Permanecen intactos
las preferencias, la demo, claves ajenas, un store adicional dentro de la misma
base IndexedDB y una base IndexedDB ajena. Los contadores pasan a cero y se
conservan así al recargar.

Cero errores de consola, solicitudes automáticas de GPS o permisos de notificación
en los recorridos verificados. Las capturas y scripts se mantuvieron fuera del
repositorio. Las comprobaciones no utilizaron datos personales del navegador del
usuario. No se probaron Safari, Firefox ni dispositivos físicos.

La comparación de integridad con el inicio de la tarea confirma que permanecen
idénticos backend, catálogo mock, ubicaciones, proveedor, componente MapCanvas,
modelos de datos personales, paleta/tipografías y todos los assets existentes.
No cambian manifiestos, lockfiles ni configuración Angular. Los ajustes previos
de navegación móvil siguen conservados.

## Límites

Todo continúa perteneciendo al navegador; no hay cuentas reales ni sincronización.
Edición de credenciales, idiomas, privacidad remota y notificaciones son referencias
futuras. El borrado no es una transacción entre almacenes ni impide que otra pestaña
con formularios o estados antiguos vuelva a escribir datos después. El bloqueo
existente serializa avistamientos entre pestañas cuando Web Locks está disponible;
sin esa API se mantiene la cola por pestaña.

No se modifica NestJS, se añaden dependencias al proyecto, se configura hosting ni
se inicia una etapa nueva. No se realiza commit ni push.
