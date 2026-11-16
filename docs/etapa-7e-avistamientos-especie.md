# BirdEx — Etapa 7E: avistamientos por especie y mapa público

Implementada el 16 de noviembre de 2026. Se conservaron los cambios pendientes de 7D. Sin commit ni push.

## Ficha de especie

/aves/:id conserva su fotografía principal y atribución, nombres común/científico, descripción, familia, hábitats, distribución potencial, estado de descubrimiento, acceso a registro y resumen «Mis avistamientos». Debajo se agrega «Últimos avistamientos», separado de los registros personales.

La sección muestra exclusivamente avistamientos comunitarios autorizados de esa especie, ordenados por fecha descendente. Se indica expresamente que los observadores, fechas y ubicaciones actuales son ficticios y no observaciones verificadas. La distribución potencial permanece separada de estos registros.

## Componentes y servicio

- SpeciesSightings consulta CommunityService.speciesSightings(speciesId), administra la selección y compone listado y mapa.
- CommunitySightingCard incorpora un modo seleccionable opcional: botón nativo, aria-pressed, etiqueta accesible, texto «Seleccionado» y borde diferenciado. Los enlaces al observador continúan independientes; seleccionar no navega.
- PublicSightingMap recibe exclusivamente el DTO público. Reutiliza MapCanvas, MapLibre y OpenFreeMap Liberty existentes, sin modificar el mapa principal ni sus archivos.
- CommunityService.speciesSightings reutiliza la proyección pública central de 7B–7D, filtra por identificador y conserva el orden descendente y los identificadores estables. No consulta el historial personal ni requiere clasificación regional.

Las tarjetas conservan el nombre del observador, fecha, imagen de referencia del catálogo con atribución, comentario compartido cuando existe y estado de ubicación. Los mocks actuales no contienen fotos reales de encuentros. Si falta la referencia, se conserva el placeholder existente. No se agregaron usuarios ni avistamientos mock.

## Selección y mapa

Se selecciona inicialmente el registro más reciente con ubicación pública representable, aunque exista otro más reciente con ubicación oculta. Si todos están protegidos, el listado queda sin selección geográfica y aparece un estado informativo.

Seleccionar otro registro público actualiza el centro y el marcador de la misma instancia del mapa. El zoom inicial es 8 y los controles de movimiento, zoom, atribución y teclado son los existentes de MapCanvas. El mapa informa que el pin representa un área pública aproximada de 0,1°, no el punto exacto del encuentro.

Seleccionar una ubicación protegida elimina el mapa y su marcador anterior y muestra «Ubicación protegida». No se conserva un pin anterior ni se infieren coordenadas a partir de nombres de lugares. Al volver a seleccionar un punto público se crea la instancia necesaria. MapCanvas libera marcadores, observador de tamaño y mapa al destruirse; no se duplica una instancia al cambiar entre ubicaciones públicas.

Los cambios de especie reinician la selección. Los cambios de privacidad o disponibilidad eliminan los registros que dejen de estar autorizados y evitan conservar sus marcadores. Una especie inexistente mantiene el estado de ficha no encontrada; una especie sin registros muestra un estado vacío.

## Privacidad

Las reglas de 7A permanecen intactas. El servicio exige perfil y registro públicos, ubicación original válida para elegibilidad y especie disponible, y entrega únicamente la representación pública aproximada u oculta. El componente de mapa nunca recibe las coordenadas originales, nombres privados de lugares o fotografías personales.

No se incorporan avistamientos privados locales a la comunidad. La lógica de colecciones, contadores, descubrimiento y persistencia personal no se modificó. El mapa utiliza únicamente la ubicación pública para su centro y marcador; no hay geolocalización personal en esta sección.

## Explorador

«Ver más avistamientos de esta especie» enlaza a /comunidad/avistamientos?especie=ID.

El explorador interpreta el parámetro y aplica el filtro si corresponde a una especie disponible del catálogo. Los IDs inválidos se ignoran. Las opciones incluyen especies válidas sin registros, que producen un resultado vacío honesto. Se conservan búsqueda, región, fechas, orden y limpieza, con reinicio de paginación al aplicar una nueva especie. Las actualizaciones del catálogo que no cambian el parámetro ni su validez no sobreescriben una selección manual posterior.

## Responsive y accesibilidad

El listado y mapa se distribuyen en dos columnas en escritorio y se apilan bajo 850 px. El mapa mide 400 px en escritorio y 340 px bajo 700 px. El listado puede desplazarse en escritorio y vuelve al flujo normal en móvil. Se conservan el espacio inferior del layout, Outfit, Inter y los colores WildDex.

La selección usa botones nativos accesibles por teclado y no depende exclusivamente del color. Se conservan controles y mensajes accesibles del mapa. Hay estados informativos para ubicaciones protegidas, ausencia de selección, WebGL 2 no disponible y fallo del fondo del mapa con opción de reintento.

## Archivos creados en 7E

- front/src/app/features/private/community/components/public-sighting-map/public-sighting-map.ts
- front/src/app/features/private/community/components/public-sighting-map/public-sighting-map.spec.ts
- front/src/app/features/private/community/components/species-sightings/species-sightings.ts
- front/src/app/features/private/community/components/species-sightings/species-sightings.html
- front/src/app/features/private/community/components/species-sightings/species-sightings.scss
- front/src/app/features/private/community/components/species-sightings/species-sightings.spec.ts
- docs/etapa-7e-avistamientos-especie.md

## Archivos modificados por 7E

- front/src/app/features/private/catalog/pages/bird-detail-page/bird-detail-page.ts
- front/src/app/features/private/catalog/pages/bird-detail-page/bird-detail-page.html
- front/src/app/features/private/community/services/community.service.ts
- front/src/app/features/private/community/services/community.service.spec.ts
- front/src/app/features/private/community/components/community-sighting-card/community-sighting-card.ts
- front/src/app/features/private/community/components/community-sighting-card/community-sighting-card.html
- front/src/app/features/private/community/components/community-sighting-card/community-sighting-card.scss
- front/src/app/features/private/community/pages/community-explorer-page/community-explorer-page.ts
- front/src/app/features/private/community/pages/community-explorer-page/community-explorer-page.spec.ts

Los cambios anteriores de 7D en rutas, Home, modelos del explorador y navegación se conservaron y no se incluyen como nuevas funcionalidades de 7E.

## Validación

- npm.cmd --prefix front run build: producción correcta, sin advertencias de componentes sin uso en la versión final.
- npm.cmd --prefix front test -- --watch=false: 39 archivos, 317 pruebas aprobadas; 9 pruebas nuevas para 7E.
- git diff --check: correcto.
- Cobertura nueva: consulta por especie y exclusión por privacidad/disponibilidad, orden, selección inicial representable, selección protegida sin navegación ni mapa anterior, cambio de especie, estado vacío/inexistente, conservación de información y resumen personal, enlaces públicos, parámetro de especie válido/inválido y combinación de filtros.
- Pruebas del mapa: actualización de centro y pin con coordenadas públicas, reutilización de instancia, retirada del marcador anterior, liberación de recursos, falta de WebGL y error del mapa base con reintento. Estas pruebas usan un módulo MapLibre simulado para comprobar la integración y el ciclo de vida; no sustituyen una prueba visual con WebGL real.
- Revisión visual de 320 a 1440 px pendiente: la herramienta de navegación respondió «The browser access host is unavailable». Se revisó la estructura responsive y no se afirma una validación visual no realizada.

## Limitaciones

La fuente continúa siendo mock, sin autenticación real, base de datos, publicación ni sincronización. No se añadieron dependencias, comentarios interactivos, seguidores o reacciones, ni se cambiaron backend, almacenamiento, colecciones, logotipo o iconos oficiales. No se modificó /mapa ni se inició otra etapa. Queda pendiente la comprobación visual de mapas reales y responsive cuando haya navegador disponible.
