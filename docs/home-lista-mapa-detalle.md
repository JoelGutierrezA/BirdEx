# Home — Lista comunitaria, mapa y detalle

Ajuste realizado el 16 de noviembre de 2026, exclusivamente sobre la presentación e interacción de «Últimos avistamientos» del Home y sus pruebas. Sin commit ni push.

## Resultado

La sección reemplaza las cinco tarjetas grandes por una lista compacta y un mapa público. En escritorio usa columnas aproximadas de 40/60; bajo 850 px, primero se presenta la lista y después el mapa. La lista permite desplazamiento vertical en escritorio y vuelve al flujo normal en móvil. Se conservan los cinco registros y el orden proporcionados por CommunityService.latestSightings(), sin duplicar mocks o filtros de privacidad.

Cada fila muestra miniatura o placeholder, especie, observador, fecha, resumen de ubicación y «Ver detalle». Un botón nativo que cubre el fondo permite seleccionar la fila con clic, toque, Enter o Espacio. Los enlaces de especie/observador y el botón de detalle son controles independientes, sin botones anidados. La selección se identifica con borde, fondo, texto «Seleccionado» y aria-pressed.

Se selecciona inicialmente el encuentro más reciente con ubicación pública representable. PublicSightingMap de 7E y MapCanvas reutilizan MapLibre/OpenFreeMap, actualizan el único marcador y centro y liberan recursos al desmontarse. Al seleccionar una ubicación protegida se conserva la selección de la fila y se retira el mapa/pin anterior, mostrando un mensaje informativo. Nunca se utilizan coordenadas privadas.

## Detalle público reutilizable

CommunitySightingDetail reutiliza CommunitySightingCard en un dialog modal. Incluye imagen de referencia o placeholder, atribuciones del catálogo, nombre común/científico, observador, fecha, ubicación pública aproximada u oculta, comentario compartido cuando existe y los identificadores e iniciales ya presentes en el DTO público. Conserva enlaces a /aves/:id y /observadores/:id. No inventa datos adicionales ni consulta registros personales.

El diálogo tiene cierre visible, cancelación nativa y manejo explícito de Escape, foco inicial en Cerrar, ciclo de foco con Tab y restauración al botón que lo abrió si continúa en el documento. El diálogo se destruye si el registro deja de estar disponible en la fuente autorizada. Su ancho y desplazamiento se adaptan a pantallas pequeñas.

Las imágenes actuales siguen siendo referencias del catálogo, no fotografías reales de estos encuentros ficticios. Las atribuciones y licencias se muestran en el detalle. No se agregaron usuarios, registros ni dependencias.

## Alcance conservado

Estadísticas, botón Registrar avistamiento y actividad personal del Home permanecen intactos. Se mantiene «Ver todos los avistamientos» hacia /comunidad/avistamientos. No se modificaron servicios, preferencias, filtros o paginación del explorador, ficha de especies, mapa principal, navegación, backend ni almacenamiento personal.

## Archivos

Creados:

- front/src/app/features/private/community/components/community-sighting-row/community-sighting-row.ts
- front/src/app/features/private/community/components/community-sighting-detail/community-sighting-detail.ts
- docs/home-lista-mapa-detalle.md

Modificados:

- front/src/app/features/private/community/components/community-latest/community-latest.ts
- front/src/app/features/private/community/components/community-latest/community-latest.html
- front/src/app/features/private/community/components/community-latest/community-latest.scss
- front/src/app/features/private/community/components/community-latest/community-latest.spec.ts
- front/src/app/features/private/home/home-page.spec.ts
- front/src/app/app.routes.spec.ts
- front/src/app/features/private/community/pages/community-explorer-page/community-explorer-page.spec.ts (solo selector de filas al visitar Home; comportamiento del explorador sin cambios).

## Validación

- Compilación Angular de producción: correcta.
- Suite completa: 39 archivos, 319 pruebas aprobadas.
- git diff --check: correcto.
- Cobertura del Home actualizado: campos compactos, selección inicial representable, selección de registro protegido y retirada del mapa, independencia del detalle, apertura/cierre visible/Escape, foco inicial, ciclo de foco, restauración del foco, todos los campos públicos relevantes, atribuciones, enlaces, falta de fotos, estados vacíos/error y retirada de datos revocados.
- Se conservan las pruebas existentes del servicio (límite de cinco y orden) y de PublicSightingMap (actualización del pin, eliminación del anterior, limpieza, errores del mapa y WebGL no disponible).
- Revisión estática responsive: columnas adaptables, controles táctiles de al menos 44 px, imágenes compactas, anchos fluidos y diálogo con altura máxima y desplazamiento. Sin modificaciones a la navegación inferior.

La revisión visual real entre 320 y 1440 px quedó pendiente: la herramienta de navegación devolvió «The browser access host is unavailable». Las pruebas DOM y de MapLibre simulado no sustituyen una revisión visual con WebGL real.
