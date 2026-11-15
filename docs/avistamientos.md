# Registro de avistamientos personales — Etapa 5

## Rutas y uso

| Ruta | Función |
| --- | --- |
| `/avistamientos/nuevo` | Registrar un encuentro |
| `/avistamientos/nuevo?species=chucao` | Registrar con una especie preseleccionada |
| `/mis-avistamientos` | Historial personal con filtros y orden de fecha |
| `/mis-avistamientos/:id` | Detalle y fotografía del encuentro |
| `/mis-avistamientos/:id/editar` | Editar todos los campos |

Los accesos se encuentran en **Mi BirdEx** y en cada ficha de especie. El
formulario propone el día actual del navegador y permite fechas anteriores.
Solo especie y fecha son obligatorias. Se valida la fecha de calendario y se
rechazan días futuros, incluyendo fechas de años bisiestos incorrectas.

El historial ordena de más reciente a más antiguo por fecha del encuentro y
permite invertir el orden. Los filtros por especie, fotografía y ubicación se
pueden combinar y se conservan en la URL. El detalle muestra la información
completa y enlaza a la ficha del catálogo. Los enlaces a registros inexistentes
tienen un estado informativo.

## Fotografías

- Selección desde el dispositivo y opción **Usar cámara** con
  `capture="environment"`, según soporte del dispositivo.
- JPG/JPEG, PNG y WebP, hasta **8 MiB** por imagen. No se convierten HEIC ni otros
  formatos automáticamente.
- Validación de MIME, firma binaria y decodificación en el navegador antes de
  aceptar la selección. Una selección inválida muestra el error y permite
  reintentar o continuar sin fotografía.
- Vista previa, sustitución y eliminación antes de guardar. Al editar, no elegir
  un archivo conserva la fotografía existente; quitarla requiere guardar el cambio.
- Archivos como `Blob` en IndexedDB, base **`birdex-sightings-photos`**, almacén
  **`photos`**, identificados mediante UUID. No se almacenan imágenes ni data URLs
  en `localStorage`.
- Las vistas generan URLs `blob:` locales y las revocan al cambiar de imagen o
  destruir el componente. Si falta una foto o no se puede leer, el registro
  sigue disponible con un mensaje y opción de edición/reintento.

La selección no sube archivos. Una foto entra en IndexedDB únicamente al guardar
el avistamiento. Si el dispositivo no ofrece cámara mediante el selector nativo,
puede utilizarse la selección de archivos habitual.

## Ubicación y privacidad

La ubicación es opcional. Se puede obtener con **Mi ubicación actual**, elegir
un punto mediante clic/toque o escribir latitud y longitud con el teclado. Se
muestran las coordenadas seleccionadas y se puede indicar un nombre del lugar
de hasta 120 caracteres. **Guardar sin ubicación** descarta la selección del
formulario; el cambio de un registro existente se confirma al guardarlo.

Se aceptan latitudes entre −90 y 90, y longitudes entre −180 y 180, incluido cero.
No se restringen los encuentros a Chile ni se inventan regiones para ubicaciones
internacionales. No se usa un servicio de geocodificación.

`LocationPicker` reutiliza `GeolocationService` y `MapCanvas`. El mapa compartido
añade opciones de punto/selección y textos configurables, desactivadas por
defecto. La exploración existente `/mapa`, sus marcadores de referencia, filtros
y estado conservan su comportamiento.

El permiso GPS se solicita solo al pulsar el botón. Se gestionan rechazo, falta
de soporte, timeout e indisponibilidad. Es necesario HTTPS o localhost. Las
coordenadas permanecen en el formulario hasta guardar explícitamente el registro.

Al mostrar el mapa se utiliza MapLibre y OpenFreeMap, con las atribuciones
existentes. El proveedor recibe solicitudes de teselas del área visible y puede
inferir la zona representada. No recibe el registro, la fotografía, comentarios,
nombre del lugar ni una consulta de geocodificación con las coordenadas. No hay
subidas ni llamadas al backend de BirdEx. Las fuentes siguen usando Google Fonts.

## Descubrimientos y compatibilidad

Una especie puede tener muchos avistamientos y cuenta una sola vez como
descubierta. `CollectionService` calcula el estado como unión entre:

1. Los IDs de descubrimiento manual de la Etapa 4.
2. Los IDs de especies con al menos un avistamiento personal disponible.

Se conserva **`birdex.collections.v1`**, su versión y la estructura de sus listas.
Crear avistamientos no migra ni reescribe ese registro: el progreso derivado se
calcula en memoria al recuperar los avistamientos. Las listas personalizadas y
geográficas reciben el mismo estado.

Mi BirdEx muestra el total de encuentros y el contador por especie; las fichas
muestran el contador correspondiente. La acción manual aparece como
**Descubierta por avistamientos** mientras existen registros. Para retirarla hay
que gestionar los encuentros desde el historial.

Al eliminar un registro se abre un diálogo de confirmación:

- Si quedan otros encuentros, la especie sigue descubierta.
- Si existe un descubrimiento manual anterior, se conserva.
- Si es el último encuentro y el descubrimiento era automático, se ofrece
  **Conservar esta especie como descubierta**, activado inicialmente. Desactivarlo
  permite dejarla pendiente.
- Para conservarlo, primero se confirma la escritura del estado manual; si esa
  escritura falla, se mantiene el avistamiento y se muestra un error.

Editar la especie recalcula ambos contadores y conserva los descubrimientos
manuales previos. Eliminar listas personalizadas mantiene su comportamiento.

## Arquitectura

```text
front/src/app/features/private/sightings/
├── models/
│   ├── sighting.ts                   # Registro personal, ubicación y cambios de foto
│   └── sighting-validation.ts        # Fechas, coordenadas y recuperación
├── storage/
│   ├── sighting-repository.ts        # Contrato asíncrono sustituible por una API
│   ├── local-sighting-metadata.ts    # Metadatos estructurados en localStorage
│   ├── indexeddb-photo-storage.ts    # Transacciones de archivos locales
│   └── local-sighting-repository.ts  # Coordinación y recuperación entre almacenes
├── services/
│   ├── sightings.service.ts          # Consultas, operaciones y contadores reactivos
│   └── photo-validation.ts
├── components/
│   ├── sighting-form/
│   ├── photo-picker/
│   ├── sighting-photo/
│   ├── location-picker/
│   ├── sighting-card/
│   ├── sighting-count/
│   ├── sighting-summary/
│   ├── delete-sighting/
│   └── storage-notice/
├── pages/
│   ├── sightings-history-page/
│   ├── sighting-editor-page/
│   └── sighting-detail-page/
└── styles/_sightings.scss
```

Las pruebas se encuentran junto a modelos, servicios, almacenamiento y
componentes. Los componentes obtienen las especies de `SightingsService`, que
consulta `CatalogService`; no importan ni duplican los mocks. El token
`SIGHTING_REPOSITORY` permite reemplazar la persistencia por una API futura sin
reescribir las vistas. `PHOTO_STORAGE` permite sustituir el almacén de archivos.

## Metadatos y consistencia

Clave **`birdex.sightings.v1`**, con un límite de **1 MiB** de metadatos serializados
estimados como UTF-16. Comentarios: hasta 2000 caracteres. Un registro tiene ID
estable y revisión incremental, especie, fecha, comentarios, ubicación opcional, referencia de
foto y `visibility: "personal"`. El contenedor versionado incluye su revisión y
una cola de fotos pendientes de eliminación. No se guardan objetos del catálogo,
archivos, nombres de archivo, miniaturas ni estadísticas duplicadas.

La coordinación de escrituras sigue este orden:

1. Para añadir o reemplazar una foto, validar y guardar el nuevo Blob con un ID nuevo.
2. Confirmar los metadatos, incluyendo los IDs de fotos antiguas que deben limpiarse.
3. Eliminar los archivos anteriores y retirar de la cola las eliminaciones confirmadas.

Si falla el paso de metadatos, el registro anterior conserva sus datos y su foto,
y se intenta retirar la foto nueva. Una interrupción o fallo de ese rollback puede
dejar un archivo sin referencia: el arranque siguiente compara el almacén de
fotos con los metadatos válidos y lo limpia. Las eliminaciones fallidas de fotos
anteriores quedan en una cola persistida y se reintentan al recargar o guardar
otro cambio. Si falla la escritura de eliminación del registro, no se borra su foto.

Las operaciones se serializan dentro de la sesión y usan **Web Locks** cuando el
navegador los ofrece para coordinar pestañas. Las revisiones detectan ediciones
obsoletas y se compara el valor previo antes de escribir metadatos. Sin Web Locks
se conserva la cola por instancia y la comparación; se recomienda trabajar en
una sola pestaña. Las pestañas ya abiertas no actualizan su interfaz en tiempo real.

## Datos dañados y almacenamiento no disponible

Se validan estructura, versión, IDs, tipos, fechas, coordenadas, texto y referencias.
Un ID de especie con estructura válida que ya no figura en el catálogo conserva
su registro; se identifica como especie fuera del catálogo y se puede editar o eliminar.

Si los metadatos están dañados se muestran las entradas completas recuperables,
se bloquean las escrituras y se conservan el valor original y las fotografías.
**Recuperar datos válidos** pide confirmación para descartar entradas dañadas y
fotos sin asociación. Si el JSON es irrecuperable, esa acción comienza un historial
vacío. No se descartan los datos automáticamente ni se modifica la clave de colecciones.

Si falla la lectura se informa y se evita sobrescribir un historial que no se ha
podido recuperar. Si falla el guardado o se agota la cuota, el formulario conserva
sus valores para reintentar. Si IndexedDB está bloqueado, siguen siendo posibles
los registros sin foto cuando el almacenamiento de metadatos está disponible.

## Preparación para compartir en el futuro

El discriminante `visibility: "personal"` impide interpretar registros actuales
como publicaciones. Una futura variante pública deberá exigir una ubicación
válida y definir expresamente qué información se comparte, incluida la protección
de lugares sensibles. No se implementan permisos públicos, publicaciones,
usuarios, perfiles, sincronización ni políticas de difusión en esta etapa.

## Validación

```bash
npm run build --prefix front
npm test --prefix front -- --watch=false
npm test --prefix back
npm run test:e2e --prefix back
```

Resultados del **15 de noviembre de 2026**:

- Compilación Angular de producción correcta, sin advertencias de presupuesto.
- **127 pruebas frontend aprobadas** en 20 archivos: 86 previas y 41 nuevas.
  Incluyen política de imágenes, fechas, rangos, persistencia, rollback, limpieza
  pendiente, conflictos, contadores, colecciones anteriores y formularios.
- **5 pruebas backend aprobadas**, una unitaria y cuatro HTTP, sin cambios en NestJS.
- Chromium/Brave: registro mínimo/completo, foto real en IndexedDB y recuperación
  al recargar, reemplazo, eliminación de fotos, edición de especie/fecha,
  contadores, orden, filtros e inexistencia de registros.
- Selección real de un punto por clic; coordenadas de París y límites 90/180;
  permiso GPS autorizado con posición simulada y cuatro errores controlados
  (rechazo, indisponibilidad, timeout y API ausente). Sin petición automática.
- Cuota de metadatos, IndexedDB bloqueado, rollback de reemplazos, cola de borrado,
  archivos huérfanos, recuperación explícita de JSON dañado y lectura bloqueada.
  No se sobrescribieron datos inaccesibles. Dos pestañas conservaron ambas altas.
- Fotografías con tipo/contenido incorrecto, archivo no decodificable y tamaño
  excesivo rechazadas. Foto recuperada con MIME inválido protegida; reintento de
  lectura comprobado tras restablecer el archivo.
- Conservación de listas anteriores, descubrimientos manuales, múltiples
  encuentros y elección al eliminar el último. Si falla guardar el descubrimiento
  manual solicitado, el registro permanece y se puede reintentar.
- **42 combinaciones responsive**: seis pantallas a 320, 390, 768, 769, 901,
  1024 y 1440 px, más el diálogo de eliminación en los siete anchos. Sin
  desbordamientos. Cadenas de 120/2000 caracteres también revisadas.
- **1794 comprobaciones de texto**, con mínimos aproximados de 4,73:1 en texto
  normal y 5,66:1 en grande; 69 comprobaciones de controles con bordes por encima
  de 4,80:1. Iconos revisados por encima de 3:1 y 29 comprobaciones de foco visible.
- Teclado, confirmación/cancelación y restauración de foco; selector de fotos
  cancelado sin abandonar el formulario; fuentes de respaldo y coordenadas
  utilizables sin WebGL. No es una auditoría completa de todos los criterios WCAG.
- Regresión de `/mapa` comprobada con Batuco, filtros y regreso desde una ficha.
  Sin errores de consola ni subidas de registros/fotos en los recorridos revisados.

Las herramientas de navegador, fotografías de prueba y capturas se mantuvieron
fuera del repositorio. La captura de cámara se comprobó como selector de archivos
con `capture="environment"`; la cámara física queda pendiente de un teléfono real.

## Archivos existentes modificados

- `front/src/app/app.routes.ts` y `app.routes.spec.ts`: rutas y pruebas de integración.
- `front/src/app/features/private/catalog/pages/bird-detail-page/bird-detail-page.ts`,
  `.html` y `.scss`: reemplazo del estado provisional por registros personales.
- `front/src/app/features/private/collection/services/collection.service.ts`: unión de
  descubrimientos manuales y avistamientos, sin cambiar el formato persistido.
- `front/src/app/features/private/collection/components/discovery-toggle/discovery-toggle.ts`.
- `front/src/app/features/private/collection/components/collection-bird-card/collection-bird-card.ts`.
- `front/src/app/features/private/collection/pages/collection-page/collection-page.ts` y `.html`.
- `front/src/app/features/private/map/components/map-canvas/map-canvas.ts` y `.html`:
  opciones reutilizables de punto seleccionado y mensajes.
- `front/src/app/shared/components/icon/icon.ts`: icono de cámara.
- `README.md`, `docs/README.md`, `docs/colecciones.md` y `docs/mapa.md`.

Nuevos: 40 archivos en `features/private/sightings/` y esta guía. Esta implementación no modifica backend, dependencias,
especies mock, paleta, tipografía, logos ni iconos proporcionados. No se hacen
commit, push ni despliegues y no se comienza la Etapa 6.

Se conserva una actualización independiente del PNG `assets/Iconos/Icono Mi BirdEx.png`
detectada durante el trabajo; no se sobrescribe ni se atribuye a la lógica de esta etapa.

## Límites actuales

Los registros y fotos pertenecen al origen y perfil de navegador actuales.
Borrar datos del sitio elimina el historial; no existe sincronización entre
dispositivos ni respaldo en la nube. Las cuotas y permisos dependen del navegador.
Los mapas base necesitan conexión y WebGL 2; los campos de coordenadas siguen
disponibles si el mapa no se muestra. La cámara física depende del dispositivo
y debe verificarse en un teléfono real.
