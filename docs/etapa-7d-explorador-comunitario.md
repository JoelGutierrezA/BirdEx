# BirdEx — Etapa 7D: explorador comunitario

Implementado el 16 de noviembre de 2026. Sin commit ni push.

## Ruta y navegación

- /comunidad/avistamientos, dentro del layout interno y las guardas existentes de sesión demo.
- Home activa su acceso «Ver todos los avistamientos», sin «Próximamente».
- NavigationContext reconoce /comunidad como parte de Home; no se añadieron íconos ni se rediseñaron el sidebar o la barra inferior.
- La página incluye «Volver al Home» y mantiene enlaces a /observadores/:id y /aves/:id mediante las tarjetas existentes.

## Fuente, servicios y componentes

CommunityService ahora comparte una única proyección privada de todos los registros públicos entre latestSightings y explorerData. latestSightings conserva su límite de cinco y su orden anterior. explorerData entrega todos los registros elegibles, sin incorporar historial ni fotografías personales.

Se reutilizan los cuatro observadores y los avistamientos mock de 7B; no se añadieron datos ficticios de producción. Con la fuente actual existen cinco registros elegibles. Las pruebas de paginación utilizan fixtures ampliados únicamente dentro de los tests.

Se reutilizan CommunitySightingCard, BirdImage, PhotoCredit, projectProfile, communityRepresentation, CatalogService y los modelos geográficos existentes. El modo explorer de la tarjeta muestra los comentarios compartidos previamente autorizados y «Ubicación protegida» cuando la ubicación pública está oculta. El comportamiento de las tarjetas del Home no cambia.

## Filtros y paginación

La lógica pura selectCommunityPage está separada del componente visual y opera sobre DTO públicos:

- Búsqueda por nombre común o científico, sin distinguir mayúsculas o tildes.
- Especie.
- Región de Chile.
- Rango de fechas inclusivo (desde/hasta), con aviso ante un rango invertido.
- Más recientes o más antiguos, con desempate estable por observador e identificador.
- Limpieza conjunta de todos los filtros.

Los filtros se combinan. Primero se filtra y ordena y después se pagina, a diez registros por página. Cambiar cualquier filtro u orden reinicia la primera página. Si desaparecen registros, se limita la página solicitada al último índice válido; no quedan páginas vacías fuera de rango. Los botones Anterior/Siguiente respetan los límites e indican la página actual.

CommunityFilters, ExplorerSighting y ExplorerData separan el contrato de filtros y datos, y la función de consulta local puede sustituirse por una respuesta paginada de API en una etapa posterior. No se implementó esa API.

## Geografía y privacidad

Las reglas de 7A no se modificaron. El servicio aplica projectProfile y communityRepresentation antes de calcular regiones o entregar registros a la interfaz. Solo incluye perfiles y avistamientos públicos, con ubicación válida y especie activa y existente.

La región se estima con ExplorationService.findRegionAt y los polígonos locales ya existentes. Este método recibe exclusivamente las coordenadas de la representación pública aproximada. No utiliza coordenadas originales, región del observador, distribución de la especie ni nombres personales de lugares. La consulta de polígonos carga un recurso local y no envía coordenadas a servidores externos.

Los registros con ubicación pública oculta conservan publicRegionId=null y aparecen en «Todas las ubicaciones», nunca al seleccionar una región específica. Lo mismo ocurre con puntos sin correspondencia regional. La región es orientativa por la aproximación y simplificación geográfica, especialmente cerca de límites.

Si falla la identificación regional, se conserva el listado autorizado y se informa de la limitación; no se recurre a coordenadas privadas. La página distingue carga, error de consulta, comunidad vacía y búsqueda sin coincidencias.

Las imágenes siguen siendo referencias del catálogo con sus atribuciones, identificadas como tales. Los mocks actuales no contienen fotografías reales de encuentros; se conserva el placeholder cuando falta la referencia. No se exponen fotos privadas ni información personal no autorizada.

## Validación

- npm.cmd --prefix front run build: compilación Angular de producción correcta.
- npm.cmd --prefix front test -- --watch=false: 37 archivos, 308 pruebas aprobadas; 11 pruebas nuevas en esta etapa.
- git diff --check: correcto.
- Cobertura: exclusión de datos privados, coordenadas públicas en consultas regionales, ubicaciones protegidas, fallos geográficos, listado completo frente al límite del Home, filtros combinados, búsqueda científica, orden, paginación, restablecimiento y ajuste de página, navegación desde Home y regreso, estado activo Home, perfiles y fichas, controles etiquetados, estados vacíos y errores.
- Revisión estática responsive: filtros en tres/dos/una columnas; tarjetas en tres/dos/una columnas; inputs con min-width:0; controles de al menos 44 px; espacio inferior del layout conservado; foco visible, etiquetas, navegación semántica, anuncios de resultados y atributos de validación accesibles.
- Revisión visual entre 320 y 1440 px pendiente: al consultar los navegadores, la herramienta devolvió «The browser access host is unavailable». No se simula una comprobación visual que no pudo realizarse.

## Archivos modificados

- front/src/app/app.routes.ts
- front/src/app/features/private/community/components/community-sighting-card/community-sighting-card.html
- front/src/app/features/private/community/components/community-sighting-card/community-sighting-card.ts
- front/src/app/features/private/community/services/community.service.spec.ts
- front/src/app/features/private/community/services/community.service.ts
- front/src/app/features/private/home/home-page.html
- front/src/app/features/private/home/home-page.spec.ts
- front/src/app/layouts/internal-layout/navigation-context.ts

## Archivos creados

- front/src/app/features/private/community/models/community-explorer.spec.ts
- front/src/app/features/private/community/models/community-explorer.ts
- front/src/app/features/private/community/pages/community-explorer-page/community-explorer-page.html
- front/src/app/features/private/community/pages/community-explorer-page/community-explorer-page.scss
- front/src/app/features/private/community/pages/community-explorer-page/community-explorer-page.spec.ts
- front/src/app/features/private/community/pages/community-explorer-page/community-explorer-page.ts
- docs/etapa-7d-explorador-comunitario.md (este informe).

## Restricciones y pendientes

Sin cambios de backend, base de datos, autenticación real, mocks de producción, catálogo, mapa, lógica personal, persistencia, logotipo o íconos oficiales. No se añadieron dependencias, comentarios interactivos, seguidores ni reacciones. Las fotografías y comentarios mostrados proceden exclusivamente de la representación pública autorizada y las referencias del catálogo. No hay publicación o sincronización real. No se inició la etapa 7E. Pendientes: revisión visual con navegador disponible, integración de API y paginación de servidor en etapas autorizadas.
