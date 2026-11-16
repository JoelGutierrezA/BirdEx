# BirdEx — Etapa 7C: Home comunitario y últimos avistamientos

Implementación del 16 de noviembre de 2026. Sin commit ni push.

## Home

El contenido de /home conserva el layout interno y queda ordenado así:

1. Bienvenida.
2. Progreso y KPIs personales existentes.
3. Tarjeta destacada con una única acción «Registrar avistamiento» hacia /avistamientos/nuevo.
4. «Últimos avistamientos» comunitarios.
5. Actividad personal reciente.

Se retiraron los accesos rápidos duplicados a mapa, catálogo y Mi BirdEx. La actividad personal conserva las tres observaciones locales más recientes, su fotografía, fecha, especie, detalle y acciones existentes, sin mezclarlas con la comunidad. El estado personal vacío orienta a comenzar sin duplicar el botón de registro.

## KPIs

Se reutiliza CollectionSummary con CollectionService.progress() y SightingsService.records().length, sin modificar la lógica de colecciones. Los indicadores son especies descubiertas, pendientes, progreso porcentual y avistamientos personales registrados. Los datos comunitarios no intervienen en estas cifras. Se conservan los avisos y estados de carga existentes.

Se mantuvieron los indicadores anteriores, como permite la solicitud. No se inventó una cifra de regiones exploradas: los registros personales no contienen una asociación regional verificada y esta etapa no incorpora una nueva clasificación geográfica.

## Comunidad y privacidad

CommunityService.latestSightings() consulta la fuente mock existente de 7B y el catálogo visible. Para cada observador reutiliza projectProfile y, a través de ella, communityRepresentation de 7A. No duplica las reglas de privacidad.

Solo participan perfiles públicos, registros públicos con ubicación válida y especies existentes y activas. Se ordenan globalmente por fecha del avistamiento descendente, con desempate estable por observador e ID, y después se limita el resultado a cinco.

La respuesta CommunityFeed distingue carga, disponibilidad y resultados listos (incluido vacío). Cada CommunityFeedSighting enriquece el DTO público existente con identificador, nombre e iniciales autorizados del observador. No incluye datos de la vista previa ni del historial personal.

No se crearon observadores ni observaciones mock nuevos en producción. Se reutilizan demo-brisa, demo-horizonte, demo-alba y demo-reserva. Con los datos actuales, los cinco registros públicos elegibles son horizonte-1, horizonte-2, brisa-2, brisa-3 y brisa-1, en ese orden. El perfil privado y el registro privado no aparecen.

Las tarjetas muestran especie, observador, fecha ficticia y ubicación pública aproximada u oculta. Nunca reciben las coordenadas originales. Enlazan a /aves/:id y /observadores/:id. Las imágenes disponibles son las referencias del catálogo con sus atribuciones: no hay fotos reales de encuentros en estos mocks. Si falta la imagen asociada, se usa la referencia de la especie; si tampoco existe, BirdImage muestra su placeholder. Se identifica expresamente que las imágenes no documentan el encuentro ficticio.

## Componentes

- CommunityLatest: sección reutilizable de últimos avistamientos, con estados de carga, error y vacío.
- CommunitySightingCard: tarjeta comunitaria reutilizable para etapas futuras.
- Se reutilizan BirdImage, PhotoCredit, CollectionSummary, SightingCard, avisos de almacenamiento e Icon.

«Ver todos los avistamientos» permanece como botón nativo deshabilitado con el texto «Próximamente» y una descripción accesible. No se genera un enlace a una ruta inexistente ni se implementa /comunidad/avistamientos. CommunityLatest dispone de explorerAvailable=false para habilitar el enlace a esa ruta únicamente cuando se implemente en 7D.

## Responsive y accesibilidad

Se mantienen Outfit, Inter y los colores WildDex. La cuadrícula comunitaria utiliza tres columnas en escritorio, dos bajo 1100 px y una bajo 650 px. La acción de registro se adapta al ancho móvil; la actividad personal conserva su sección independiente. Los KPIs reutilizan su adaptación existente a dos columnas en móvil. No se modificaron sidebar, barra inferior ni layout.

Los enlaces son nativos, con nombres accesibles y foco visible; los estados de carga/error usan role=status. La opción futura utiliza disabled y aria-describedby. El contenido textual distingue datos personales de ejemplos comunitarios.

La revisión visual entre 320 y 1440 px queda pendiente: al comprobar los navegadores disponibles, la herramienta devolvió «The browser access host is unavailable». No se afirma una validación visual que no se pudo realizar. Se revisaron estáticamente los anchos fluidos, min-width, ajustes de texto y breakpoints.

## Validación

- npm.cmd --prefix front run build: compilación Angular de producción correcta.
- npm.cmd --prefix front test -- --watch=false: 35 archivos y 297 pruebas aprobadas, incluidas 9 pruebas nuevas para esta etapa.
- git diff --check: correcto.
- Casos cubiertos: eliminación de accesos duplicados; navegación de registro; conteos y progreso reales, incluido cero; cinco registros máximos y orden global; exclusión de perfiles y registros privados; ubicación obligatoria y representación protegida; cambios reactivos del catálogo; independencia de registros locales; rutas de observadores y fichas; carga, vacío, error y fotografías ausentes; atribuciones; enlaces accesibles; opción de explorador deshabilitada y preparada para activación futura.

## Archivos modificados

- front/src/app/app.routes.spec.ts
- front/src/app/features/private/community/models/community.ts
- front/src/app/features/private/community/services/community.service.spec.ts
- front/src/app/features/private/community/services/community.service.ts
- front/src/app/features/private/home/home-page.html
- front/src/app/features/private/home/home-page.scss
- front/src/app/features/private/home/home-page.spec.ts
- front/src/app/features/private/home/home-page.ts

## Archivos creados

- front/src/app/features/private/community/components/community-latest/community-latest.html
- front/src/app/features/private/community/components/community-latest/community-latest.scss
- front/src/app/features/private/community/components/community-latest/community-latest.spec.ts
- front/src/app/features/private/community/components/community-latest/community-latest.ts
- front/src/app/features/private/community/components/community-sighting-card/community-sighting-card.html
- front/src/app/features/private/community/components/community-sighting-card/community-sighting-card.scss
- front/src/app/features/private/community/components/community-sighting-card/community-sighting-card.ts
- docs/etapa-7c-home-comunitario.md (este informe).

## Alcance y pendientes

No se modificaron backend, base de datos, autenticación, catálogo, mapa, navegación principal, persistencia personal ni reglas de privacidad de 7A. No se instalaron dependencias. No hay publicación ni sincronización real, seguidores, comentarios interactivos o reacciones. No se inició el explorador ni las etapas 7D o 7E. Pendientes: validación visual con navegador disponible y eventual cálculo regional verificable en una etapa autorizada.
