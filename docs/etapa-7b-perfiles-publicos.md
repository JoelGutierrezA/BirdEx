# BirdEx — Etapa 7B: perfiles públicos y álbumes compartidos

Implementación local del 16 de noviembre de 2026. Se conservaron los cambios pendientes de la etapa 7A. No se realizaron commit ni push.

## Rutas y acceso

- /observadores/:id: perfil ficticio dentro del layout interno y protegido por la sesión demo existente.
- /perfil/vista-publica: vista previa local del perfil personal, accesible desde Mi Perfil.
- Las tarjetas del álbum y los avistamientos enlazan a /aves/:id.
- No se modificaron el sidebar, la barra inferior móvil, Home, mapa ni administración.

Ejemplos disponibles desde el pie contextual de cualquiera de estas páginas:

| ID | Perfil | Caso |
| --- | --- | --- |
| demo-brisa | Brisa del Bosque | Público: 2 especies, 3 avistamientos elegibles; incluye varios de una especie, imágenes de referencia y ubicación oculta |
| demo-horizonte | Horizonte Austral | Público: 2 especies y 2 avistamientos sin fotos compartidas |
| demo-alba | Alba del Sendero | Público sin registros ni álbum |
| demo-reserva | Privado | Sin identidad, descripción, estadísticas, álbum ni registros expuestos |

Los nombres, comentarios, fechas de 2025 y ubicaciones son ficticios y están identificados como demostración. Los IDs de aves (chucao, chincol, condor-andino, queltehue) pertenecen al catálogo existente. Los avatares usan iniciales de personajes ficticios.

## Modelos y servicio

- CommunitySource define un contrato Observable de lectura, sustituible por un adaptador de API en el futuro.
- MockCommunitySource proporciona los ejemplos separados de los componentes.
- CommunityService ofrece observers, profile, sightings, sharedSpecies, statistics y preview.
- CommunityProfile representa estados loading, missing, unavailable, private y public. Los estados privados no incluyen información del observador.
- Los DTO públicos CommunitySighting, SharedBird y SharedSpecies contienen solo los campos autorizados.
- La vista previa se crea de forma diferida y reutiliza sus observables. Consultar mocks no inicializa SightingsService ni el almacenamiento personal.

## Privacidad y álbum

Se reutiliza communityRepresentation de 7A, sin modificar sus reglas. Se exige perfil público, avistamiento público, especie válida y coordenadas válidas; los registros también deben cumplir las verificaciones existentes de identificador, revisión y fecha. CatalogService.search excluye especies desactivadas o eliminadas y actualiza las respuestas reactivamente.

El álbum agrupa únicamente los avistamientos elegibles por especie y cuenta sus registros públicos. No lee descubrimientos manuales ni colecciones personales. Los avistamientos se ordenan por fecha de observación descendente, con desempate estable por ID.

Las ubicaciones visibles usan exclusivamente la representación aproximada de 0,1° u oculta de 7A. No se exponen coordenadas originales, nombres personales de lugares, identificadores de fotografías, correos ni credenciales.

Solo los mocks pueden incluir sharedComment explícitamente autorizado e imágenes de referencia del catálogo. Estas imágenes conservan PhotoCredit con autor, fuente y licencia y se identifican como referencia, no como prueba del encuentro ficticio. No se usan fotos personales de terceros.

La vista previa local copia explícitamente los campos necesarios del registro, excluye comentarios y fotos personales, respeta la privacidad global e individual y no publica nada. El álbum puede mostrar las fotografías de referencia del catálogo. Si falla la lectura del historial, muestra un estado no disponible en lugar de presentar un resumen público parcial.

## Archivos creados

- front/src/app/features/private/community/models/community.ts
- front/src/app/features/private/community/data/observers.mock.ts
- front/src/app/features/private/community/services/community.service.ts
- front/src/app/features/private/community/services/community.service.spec.ts
- front/src/app/features/private/community/pages/observer-page/observer-page.ts
- front/src/app/features/private/community/pages/observer-page/observer-page.html
- front/src/app/features/private/community/pages/observer-page/observer-page.scss
- front/src/app/features/private/community/pages/observer-page/observer-page.spec.ts
- docs/etapa-7b-perfiles-publicos.md

## Archivos modificados en 7B

- front/src/app/app.routes.ts: rutas de observador y vista previa.
- front/src/app/features/private/profile/profile-page.html: acceso a vista previa; conserva Configuración como primera opción.
- front/src/app/features/private/profile/profile-page.scss: separación entre opciones.

No se cambiaron adaptadores, claves o formatos de almacenamiento, preferencias ni reglas de 7A. No se añadieron dependencias.

## Validación

- npm.cmd run build: compilación de producción correcta.
- npm.cmd test -- --watch=false: 34 archivos, 288 pruebas correctas (15 nuevas para 7B).
- git diff --check: sin errores de espacios.
- Pruebas del servicio: perfiles públicos/privados/inexistentes, consultas seguras, deduplicación, conteos, orden cronológico, ubicaciones aproximadas/ocultas, especies ausentes/desactivadas, perfiles vacíos, registros sin fotos, fallos de consulta, vista previa reactiva y ausencia de inicialización del almacenamiento personal al consultar mocks.
- Pruebas de rutas y DOM: layout interno, navegación a fichas, cambios entre perfiles sin retener el contenido público anterior, estados vacíos, atribuciones, enlaces con nombres accesibles y vista previa desde Mi Perfil.
- Revisión estática responsive: cuadrícula adaptable, contenedores con min-width: 0, ajuste de texto, breakpoints de 650 y 360 px, tarjetas verticales en móvil. Enlaces nativos accesibles por teclado, foco visible, un h1 por estado, encabezados y navegación etiquetados.
- No se completó la revisión visual entre 320 y 1440 px: el host del navegador no estaba disponible; el intento alternativo mediante computer-use se detuvo porque no pudo verificar con suficiente confianza la URL del navegador en Windows. No se continuó la automatización.

## Limitaciones y alcance pendiente

Los perfiles son ejemplos locales y no representan cuentas reales. No hay publicación, sincronización, API, base de datos ni autenticación real. No se añadieron seguidores, comentarios interactivos, reacciones, muro, Home comunitario ni explorador de avistamientos. Las fotos y comentarios personales siguen privados conforme a 7A. No se iniciaron 7C, 7D ni 7E. Queda pendiente la revisión visual en navegador de escritorio y móvil.
