# Etapa 10A — Auditoría técnica y arquitectura de datos

Fecha: 18 de noviembre de 2026. Estado: **propuesta para revisión; no implementada**.

## 1. Alcance y recomendación

Se auditaron los manifiestos, rutas, modelos, servicios, repositorios locales y mocks de Angular y NestJS. Esta entrega únicamente crea este documento. No modifica código, instala paquetes, ejecuta migraciones, conecta Supabase, altera datos del navegador ni realiza commit/push.

Se recomienda **Supabase Auth para identidades, NestJS como API de dominio, PostgreSQL con PostGIS, TypeORM con migraciones revisadas y Supabase Storage privado para fotografías**. Angular conservaría componentes y contratos de presentación, sustituyendo gradualmente sus fuentes locales por adaptadores HTTP.

Decisión funcional aprobada posteriormente, reflejada en 10B.3A: perfiles y avistamientos privados por defecto; publicación voluntaria e inmediata cuando sea elegible, sin aprobación administrativa previa. Habrá moderación posterior para retirar incumplimientos y posible revisión automática de fotografías en el futuro. NestJS autoriza y aplica reglas; las ubicaciones públicas serán aproximadas u ocultas. Esta actualización no implementa esos módulos.

| Existe actualmente | Se propone incorporar | Requiere aprobación |
| --- | --- | --- |
| Angular standalone con signals/RxJS y MapLibre | Adaptadores HTTP y sesión real | Manejo de sesiones y protección XSS |
| NestJS con endpoint de salud | Autorización, validación y persistencia | ORM/versiones y políticas RLS |
| Datos personales locales sin identidad real | Propiedad por usuario verificado | Importación voluntaria en dispositivos compartidos |
| Comunidad mock con proyección segura en Angular | DTO público generado y autorizado en backend | Sensibilidad, precisión y moderación |
| Registro y documentos de demostración | Eventos legales versionados | Textos reales, finalidades y retención |
| Sin infraestructura productiva configurada por esta tarea | Pages + Render + Supabase | Correo, presupuesto, respaldos y disponibilidad |

## 2. Estado real del repositorio

### Frontend

`front/package.json` declara Angular 22.2, RxJS y MapLibre GL 6.18. `angular.json` utiliza `@angular/build:application`, SCSS, recursos de `public/` y `src/assets/`, y distribuye el worker de MapLibre. No hay cliente de Supabase ni autenticación real en las dependencias revisadas.

`front/src/app/app.routes.ts` separa layouts públicos, internos y administrativos. `app.config.ts` proporciona HttpClient; su presencia no significa que exista una API de dominio. Por ejemplo, ExplorationService carga el archivo estático `data/chile-regions.geojson` y devuelve ubicaciones mock. Servicios centrales y contratos de almacenamiento ya permiten sustituir fuentes sin rehacer las pantallas.

### Backend

`back/` es un scaffold NestJS 12, TypeScript 6 y ESM, con requisito Node 24.15 compatible dentro de la rama 24. No contiene ORM, driver PostgreSQL, cliente Supabase, autenticación ni módulos persistentes de dominio. `app.module.ts` solo registra AppController/AppService.

`main.ts` escucha `PORT` o 3000. `app.config.ts` establece prefijo `api` y CORS únicamente para localhost:4200 y 127.0.0.1:4200. El endpoint implementado es **GET /api/health**, que devuelve `{ status: 'ok' }`; no comprueba base de datos ni Storage.

Existen suites Vitest en ambos proyectos, pruebas e2e del backend y pruebas frontend de privacidad, almacenamiento, comunidad y navegación. No constituyen controles de autorización productiva.

### Identidad y datos de demostración

DemoSessionService guarda `birdex.demo-session.v1` en **sessionStorage**, con valores `active` o `admin`. No verifica identidad ni credenciales. Los guards requireDemoSession, requireAdminDemo y demoGuestOnly controlan navegación y son manipulables desde el navegador.

El registro valida nombre, correo, contraseñas y confirmaciones separadas de términos y conocimiento de privacidad. RegistrationDraftService conserva solamente nombre/correo **en memoria** al consultar documentos, sin persistir contraseñas ni aceptaciones. No crea cuentas. La recuperación de contraseña no envía correos ni genera tokens reales. El perfil propio usa el nombre constante `Explorador BirdEx`.

### Rutas actuales

| Grupo | Rutas principales | Protección actual |
| --- | --- | --- |
| Público | /, /recuperar-contrasena, /terminos-y-condiciones, /politica-de-privacidad | Sin sesión |
| Invitado | /login, /registro | demoGuestOnly |
| Personal | /home, /perfil, /perfil/vista-publica, /mi-birdex, /configuracion, /mapa | requireDemoSession |
| Catálogo/comunidad | /aves, /aves/:id, /comunidad/avistamientos, /observadores/:id | Dentro del layout interno con guard demo |
| Avistamientos | /avistamientos/nuevo, /mis-avistamientos, /mis-avistamientos/:id, /mis-avistamientos/:id/editar | Guard demo; sin propiedad verificada |
| Administración | /admin/dashboard, /admin/aves y variantes, /admin/usuarios y detalle, /admin/avistamientos, /admin/ubicaciones | requireAdminDemo |

“Público” describe la información autorizada, no una API anónima existente. Para la primera persistencia se propone mantener catálogo/comunidad autenticados conforme a las rutas actuales. Abrir lectura anónima exige decisión explícita y controles antiabuso, conservando el mismo DTO seguro.

## 3. Inventario y correspondencia de modelos

Las rutas siguientes parten de `front/src/app/`. Estados de UI, snapshots y filtros no deben convertirse automáticamente en tablas.

| Servicios y modelos existentes | Fuente actual | PostgreSQL / contrato propuesto |
| --- | --- | --- |
| shared/session/DemoSessionService, SessionAccess | sessionStorage y signals | auth.users, app.users y RBAC; adaptador de sesión real |
| features/public/register/RegistrationDraftService | Memoria temporal | Borrador UI sin tabla; alta y eventos legales separados |
| shared/catalog/services/CatalogService, CatalogStore; Bird, Habitat | birds.mock.ts, habitats.mock.ts y overlay local | species, habitats, species_habitats, species_distribution, conservation_assessments |
| shared/catalog/models/BirdDraft, CatalogChange, CatalogEntry, CatalogSnapshot; AdminCatalogService | LocalCatalogStorage | Comandos de administración y estado de species; no snapshots JSON de dominio |
| shared/models/Country, Region, Municipality, Place, GeographicAssociation | geography.mock.ts | countries, admin_areas jerárquicas, places y distribución |
| shared/models/Photo | photos.mock.ts con autor/licencia/fuente | media_assets y species_media; imagen de referencia distinta de evidencia del observador |
| features/private/sightings/SightingsService, SightingRepository, LocalSightingRepository; SightingDraft, PersonalSighting, SightingLocation | localStorage e IndexedDB | sightings, private.sighting_locations, sighting_public_locations, sighting_photos |
| SightingsSnapshot, PhotoChange, SightingLoadResult | Revisiones y limpieza local | DTO/versionado y tareas de archivos, no tabla por cada tipo |
| features/private/collection/CollectionService; PersonalCollection, CollectionSnapshot, CollectionView | Marcas/listas locales y vistas calculadas | manual_discoveries, lists, list_species; progreso derivado |
| features/private/settings/PreferencesService; UserPreferences | LocalPreferencesStorage | user_preferences.default_admin_area_id; profiles.visibility como fuente única de privacidad del perfil |
| features/private/settings/PersonalDataService | Borrado coordinado local | Flujo de eliminación/exportación con tareas reintentables |
| features/private/community/CommunityService, CommunitySource, ObserverSource | MockCommunitySource y observers.mock.ts | Lectura autorizada de perfiles/avistamientos. ObserverSource contiene originales: no utilizarlo como DTO público HTTP |
| CommunityProfile, ObserverSummary, CommunitySighting, CommunityFeedSighting, SharedSpecies, SharedBird | projectProfile y communityRepresentation | DTO públicos y agregaciones, sin duplicar entidades |
| ExplorerSighting, CommunityFilters, ExplorerData | Búsqueda/paginación local | Contrato de consulta; región derivada solo de representación pública |
| features/private/admin/AdminDemoService; DemoUser, DemoSighting, ReviewStatus | admin-demo.mock.ts y revisión en memoria | Usuarios reales, RBAC, moderación y auditoría; no importar fixtures |
| features/private/map/ExplorationService; ExplorationLocation | locations.mock.ts y GeoJSON estático | Geografía con fuentes/versiones y lugares revisados |
| ExplorationStateService, GeolocationService | Navegación y geolocalización del navegador | Permanecen servicios UI; no persistir posición del dispositivo por defecto |
| features/public/legal/legal-documents.ts | Documentos estáticos | legal_documents, user_document_events y consentimientos específicos |

### Almacenamiento actual

| Almacén | Contenido y transición |
| --- | --- |
| sessionStorage: birdex.demo-session.v1 | Sesión/rol ficticios; nunca migrar como credenciales o privilegios |
| localStorage: birdex.admin-catalog.v1 | Overlay v1 de catálogo; no equivale a edición oficial |
| localStorage: birdex.collections.v1 | discoveredBirdIds y listas personalizadas v1 |
| localStorage: birdex.sightings.v1 | Metadatos v1, revisión global/por registro, pendingPhotoDeletes; límite local 1 MiB |
| IndexedDB: birdex-sightings-photos / store photos, v1 | Blobs por photoId; JPEG/PNG/WebP opcionales, hasta 8 MiB según validación actual |
| localStorage: birdex.preferences.v1 | Región preferida y visibilidad del perfil; región validada actualmente contra Chile |
| Memoria | Borrador de registro, revisión administrativa y estados reactivos; no persistencia central |

Los almacenes personales no están segmentados por usuario real. Cerrar sesión demo no acredita propiedad de esos datos ni permite asignarlos automáticamente a la próxima cuenta.

### Reglas actuales que deben conservarse

- CollectionService calcula descubiertas como unión de marcas manuales y especies con avistamientos propios; publicar no es requisito para el progreso personal.
- Colecciones de país/región son vistas calculadas desde el catálogo; solo listas personalizadas se guardan como tales.
- CatalogService.search excluye especies ocultas/eliminadas, mientras allBirds/findById preservan referencias históricas.
- communityRepresentation exige perfil público, registro público, especie conocida, fecha/revisión válidas y coordenadas originales válidas, incluso cuando la ubicación pública está oculta. Aproxima mediante centros de celdas de 0,1°.
- La proyección base excluye originales, nombre personal del lugar, comentarios y fotos personales. projectProfile solo incorpora sharedComment y foto de referencia expresamente suministrados por la fuente mock. La vista previa propia vacía comentarios/fotos y no publica.
- Home obtiene cinco registros. El explorador pagina de diez en diez y filtra por nombres de especie, especie, región y fechas. Desempata por observador/id. La región se calcula sobre coordenadas públicas.
- Modal compartido, Home, explorador y mapas de especies deben consumir el mismo DTO público, sin reconstruirlo desde el historial privado.

## 4. Arquitectura y entidades propuestas

Angular → Supabase Auth para identidad; Angular → NestJS `/api/v1` para dominio; NestJS → PostgreSQL/Storage. No se propone acceso Angular directo a tablas del dominio mediante PostgREST ni entregar claves administrativas al navegador.

Módulos futuros Nest: Identity/Authorization, Users/Profiles, Catalog/Geography, Sightings/Media, Collections/Preferences, Community, Legal y Administration. Community tendrá una única política de elegibilidad y serialización pública.

Esquemas: `app` para dominio, `private` para originales restringidos y tareas, `audit` para eventos. `auth` y `storage` permanecen gestionados por Supabase. No exponer los esquemas propios mediante Data API ni modificar tablas internas del proveedor en migraciones de dominio.

Convenciones: snake_case; UUID generados por servidor como PK de entidades; códigos ISO para países; PK compuestas para uniones. DATE para observación; TIMESTAMPTZ UTC para eventos. Tablas mutables con created_at, updated_at y revision positiva. NULL indica ausencia real, no información inventada.

| Entidad propuesta | Campos y reglas principales |
| --- | --- |
| app.users | id UUID igual a auth.users.id; username, username_normalized único; status pending_legal/active/suspended/deleting/deleted; timestamps. Correo canónico en auth.users, consultable privadamente desde /me; sin segundo correo editable o hash de contraseña en dominio con alternativa B |
| app.profiles | user_id PK/FK, public_name, bio opcional, avatar_asset_id opcional, country_code/admin_area_id opcionales, visibility private/public predeterminada private. Única fuente de privacidad del perfil |
| app.user_preferences | user_id PK/FK, default_admin_area_id opcional; nuevos defaults propuestos default_sighting_visibility=private y default_location_mode=hidden; updated_at. No JSON ilimitado |
| app.roles, permissions, user_roles, role_permissions | Códigos únicos y relaciones N:M. Roles iniciales observer/admin; asignación administrativa solo mediante procedimiento privilegiado y auditado |
| app.countries | code ISO 3166-1 alpha-2 PK, name, status; sin enum cerrado a Chile |
| app.admin_areas | id, country_code, parent_id opcional, level, code, name, short_name opcional, geometry opcional, source/version. Jerarquía adaptable a regiones/provincias/comunas u otros niveles nacionales |
| app.places | id, country_code, admin_area_id opcional, name, kind, point/boundary opcional, source, status. Directorio revisado, distinto de una etiqueta privada de ubicación |
| app.species | id, slug único estable compatible con IDs de rutas actuales, common_name, scientific_name, family, description, status active/hidden/archived. Familia como texto controlado inicial; normalización taxonómica completa pendiente de proveedor |
| app.species_taxon_refs | id, species_id, provider, external_id, source_url, checked_at; UNIQUE(provider,external_id); no reutilizar IDs internos tras cambios taxonómicos |
| app.habitats, species_habitats | Hábitat id/code/name; unión species_id/habitat_id con rank para conservar hábitat principal |
| app.species_distribution | id, species_id, country_code, admin_area_id/place_id opcionales, source, checked_at. Distribución editorial, no prueba de observación |
| app.conservation_assessments | id, species_id, label, scope global/national, country_code si nacional, source_url, checked_at; conservar procedencia |
| app.species_privacy_policies | species_id PK/FK, minimum_location_mode, minimum_precision_degrees opcional, rationale restringida, policy_version, reviewed_by/at. No inferir sensibilidad automáticamente de conservación |
| app.sightings | id, owner_id, species_id, observed_on, comments privado opcional, shared_comment opcional explícito, visibility private/public, requested_location_mode approximate/hidden, status active/deleted, moderation_status not_reviewed/retained/removed, revision y timestamps/deleted_at; no se exige revisión previa para publicar |
| private.sighting_locations | sighting_id PK/FK, original_point geography(Point,4326), private_place_name opcional, country_code/admin_area_id opcionales, accuracy_m opcional, provenance. Fila ausente si no hay ubicación |
| app.sighting_public_locations | sighting_id PK/FK, mode approximate/hidden, public_point/precision_degrees/public_admin_area_id opcionales, policy_version, source_revision, derived_at. hidden obliga a NULL punto/región/precisión |
| app.media_assets | id, owner_id opcional para material editorial, purpose, bucket/object_key o external_url mutuamente excluyentes, mime_type, bytes, width/height, checksum opcional, state pending/ready/rejected/deleting, author/source_url/license/license_url/title cuando procedan, created_at. UNIQUE(bucket,object_key); no guardar URL firmada como identidad |
| app.sighting_photos | id, sighting_id, original_asset_id, public_asset_id opcional, position, created_at; UNIQUE(sighting_id,position). Modelo admite N fotos, UI inicial conserva una. Derivado público saneado distinto de original |
| app.species_media | species_id, asset_id, position; imagen editorial con atribución, sin atribuirla al observador |
| app.manual_discoveries | user_id + species_id PK, marked_at; solo marcas manuales, no insertar marcas automáticas por cada avistamiento |
| app.lists, list_species | lists: id, owner_id, name hasta 80, description hasta 500, revision/timestamps. Unión list_id/species_id con added_at; privadas inicialmente |
| app.legal_documents | id, kind terms/privacy/consent_notice, version, locale, content_hash, immutable_content_ref, published_at/effective_at; UNIQUE(kind,version,locale); contenido publicado inmutable |
| app.user_document_events | id, user_id, document_id, event_type terms_accepted/privacy_acknowledged, occurred_at del servidor, channel. Idempotencia por usuario/documento/tipo; conocimiento no equivale a consentimiento |
| app.consent_purposes, user_consent_events | Finalidades opcionales concretas; evento id/user/purpose/document/granted o withdrawn/occurred_at. Historial append-only, estado derivado; sin autorización general o concesión por defecto |
| audit.admin_events | id, actor_id opcional, action, target_type/target_id, result, occurred_at, request_id; sin contraseñas, JWT, originales geográficos o payload completo de usuarios |
| app.import_batches, import_items | Lote id/owner/source_namespace/version/digest/status/timestamps. Ítem batch_id/owner/namespace/entity_kind/local_id/target_id/digest/result; UNIQUE(owner,namespace,entity_kind,local_id) |
| private.storage_tasks | id, asset_id, operation, state, attempts, next_attempt_at, created_at; tareas durables de saneamiento, borrado y reconciliación |

El contrato de usuario reúne rol, correo y privacidad desde sus fuentes canónicas: no requiere duplicarlos como columnas editables de users. Países/áreas opcionales del perfil deben ser suficientemente generales para no revelar una ubicación personal precisa.

### Cardinalidades

Identidad 1 → 0..1 usuario de dominio durante alta y exactamente uno al activar. Usuario 1 → 1 perfil y preferencias al completar bootstrap; 1 → N avistamientos/listas/marcas. Especie 1 → N avistamientos. Avistamiento 1 → 0..1 original, 0..1 proyección y 0..N fotos. Usuarios/especies y listas/especies tienen relaciones N:M diferentes. País 1 → N áreas/lugares; área 0..1 padre y N hijas del mismo país.

El álbum público deriva exclusivamente de especies con observaciones elegibles, no de todas las marcas privadas. Una foto editorial puede ilustrar muchos resultados sin convertirse en foto tomada por esos observadores.

### Diagrama entidad-relación

Diagrama lógico; AUTH_USERS corresponde a la tabla gestionada por Supabase. Los nombres abreviados equivalen a las tablas anteriores.

```mermaid
erDiagram
    AUTH_USERS ||--o| USERS : identity
    USERS ||--|| PROFILES : has
    USERS ||--|| USER_PREFERENCES : configures
    USERS ||--o{ USER_ROLES : assigned
    ROLES ||--o{ USER_ROLES : groups
    ROLES ||--o{ ROLE_PERMISSIONS : grants
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : authorizes
    COUNTRIES ||--o{ ADMIN_AREAS : contains
    ADMIN_AREAS o|--o{ ADMIN_AREAS : parent
    COUNTRIES ||--o{ PLACES : contains
    ADMIN_AREAS o|--o{ PLACES : locates
    COUNTRIES o|--o{ PROFILES : identifies
    ADMIN_AREAS o|--o{ PROFILES : identifies
    ADMIN_AREAS o|--o{ USER_PREFERENCES : prefers
    SPECIES ||--o{ SPECIES_TAXON_REFS : references
    SPECIES ||--o{ SPECIES_HABITATS : occupies
    HABITATS ||--o{ SPECIES_HABITATS : describes
    SPECIES ||--o{ SPECIES_DISTRIBUTION : occurs
    COUNTRIES ||--o{ SPECIES_DISTRIBUTION : contains
    ADMIN_AREAS o|--o{ SPECIES_DISTRIBUTION : associates
    PLACES o|--o{ SPECIES_DISTRIBUTION : associates
    SPECIES ||--o{ CONSERVATION_ASSESSMENTS : assessed
    SPECIES ||--o| SPECIES_PRIVACY_POLICIES : protects
    USERS ||--o{ SIGHTINGS : owns
    SPECIES ||--o{ SIGHTINGS : observed
    SIGHTINGS ||--o| SIGHTING_LOCATIONS : restricts
    SIGHTINGS ||--o| SIGHTING_PUBLIC_LOCATIONS : projects
    SIGHTINGS ||--o{ SIGHTING_PHOTOS : illustrates
    MEDIA_ASSETS ||--o{ SIGHTING_PHOTOS : original
    MEDIA_ASSETS o|--o{ SIGHTING_PHOTOS : public_derivative
    USERS o|--o{ MEDIA_ASSETS : owns
    MEDIA_ASSETS o|--o{ PROFILES : avatar
    SPECIES ||--o{ SPECIES_MEDIA : illustrated
    MEDIA_ASSETS ||--o{ SPECIES_MEDIA : reference
    MEDIA_ASSETS ||--o{ STORAGE_TASKS : processes
    USERS ||--o{ MANUAL_DISCOVERIES : marks
    SPECIES ||--o{ MANUAL_DISCOVERIES : discovered
    USERS ||--o{ LISTS : owns
    LISTS ||--o{ LIST_SPECIES : includes
    SPECIES ||--o{ LIST_SPECIES : listed
    USERS ||--o{ USER_DOCUMENT_EVENTS : records
    LEGAL_DOCUMENTS ||--o{ USER_DOCUMENT_EVENTS : version
    USERS ||--o{ USER_CONSENT_EVENTS : expresses
    CONSENT_PURPOSES ||--o{ USER_CONSENT_EVENTS : purpose
    LEGAL_DOCUMENTS ||--o{ USER_CONSENT_EVENTS : informs
    USERS o|--o{ ADMIN_EVENTS : audits
    USERS ||--o{ IMPORT_BATCHES : requests
    IMPORT_BATCHES ||--o{ IMPORT_ITEMS : tracks
```

El esquema físico debe añadir FK compuestas de país/área/lugar y referencias de revisión/auditoría. El diagrama resume relaciones; no sustituye esas restricciones.

## 5. Privacidad geográfica y archivos

### Publicación y ubicación

1. Nest valida originales recibidos por endpoints personales y los guarda únicamente en private.sighting_locations. El propietario procede del JWT verificado, nunca de owner_id del cliente.
2. Al guardar, calcula una proyección según preferencias y política de especie; gana la regla más protectora. La UI no puede rebajar restricciones del servidor.
3. Se recomienda **calcular en backend y persistir separadamente la representación pública**. Facilita estabilidad, versionado y revisión; evita serializar accidentalmente originales. No debe ser una segunda copia exacta en una tabla llamada pública.
4. Cambios de coordenadas, preferencia o política invalidan la proyección anterior. Original/proyección/revision se actualizan en transacción. La lectura exige source_revision y policy_version vigentes; una reproyección masiva pendiente excluye resultados obsoletos.
5. Cada lectura revalida cuenta activa, perfil público, registro público/no eliminado, especie visible, ubicación original válida y ausencia de retirada por moderación. Un registro elegible se publica inmediatamente por decisión voluntaria del propietario; no exige aprobación administrativa previa. La moderación posterior puede retirarlo y revocar su representación pública.
6. hidden devuelve location NULL y **Ubicación protegida**; approximate solo centro autorizado, precisionDegrees y **Ubicación aproximada**. No divulgar nombre privado, precisión GPS, originales, EXIF ni región exacta oculta.
7. Filtros, mapas, conteos y detalles utilizan esa misma consulta. No filtrar registros hidden por una región obtenida del original: el resultado revelaría información protegida.

La celda actual de 0,1° es referencia de comportamiento, **no garantía de anonimato ni distancia constante**. Evaluar latitudes, fronteras, meridiano, lugares de nidificación y fuentes de datos. No variar aleatoriamente el punto por petición: combinar consultas podría reconstruir originales. Especies sensibles pueden imponer ocultación o celdas mayores; no tener clasificación nunca habilita exactitud pública.

Construir DTO con lista permitida explícita; no serializar entidades ORM completas ni spreads de datos privados. comments y shared_comment son distintos: publicar texto exige acción expresa y advertencia sobre datos de ubicación escritos manualmente. No convertir comentarios locales actuales en públicos por omisión.

### Fotografías

Originales en bucket privado; derivados saneados sin EXIF/GPS ni metadatos no autorizados. Verificar firma real del archivo, MIME, tamaño, dimensiones, propiedad y contenido antes de ready. Mantener inicialmente límite de producto 8 MiB aunque el proveedor permita más. Descargas backend de URLs arbitrarias requieren controles contra SSRF.

Nest autoriza el acceso y firma por poco tiempo el recurso permitido. El DTO público no incluye path del original. También los derivados permanecen en bucket privado para facilitar revocación. Una firma emitida puede funcionar hasta expirar y una copia descargada no puede recuperarse: definir TTL/caché con esa limitación. Revocar publicación impide firmas nuevas y programa limpieza/invalida cachés.

La clave service-role de Storage evita RLS: solo servidor, operaciones internas acotadas y autorización previa. Un UUID en el path no es autorización. Véase [Storage Access Control](https://supabase.com/docs/guides/storage/security/access-control).

PostgreSQL y Storage no comparten transacción. Reservar asset pending, subir de forma autorizada, validar/sanear y confirmar asociación en transacción; tareas durables eliminan huérfanos y reintentan fallos. No borrar metadatos antes de registrar limpieza pendiente. Aplicar las mismas garantías a avatares públicos.

## 6. Autenticación: comparación y decisiones

| Criterio | A. NestJS administra autenticación | B. Supabase Auth + NestJS |
| --- | --- | --- |
| Seguridad | Implementar hash seguro, por ejemplo Argon2id, verificación, sesiones, renovación/revocación y recuperación de un uso con tokens almacenados con hash | Proveedor administra credenciales/flujos; BirdEx mantiene responsabilidad de permisos, secretos, sesiones y configuración |
| Complejidad | Alta; no existen módulos propios reutilizables | Menor; adaptar SessionAccess, verificar JWT y crear dominio |
| Mantenimiento | Ataques de fuerza bruta, correo, parches y ciclo completo de credenciales propios | Menos código crítico propio, dependencia operativa del proveedor |
| Angular | Cliente propio y decisión bearer/cookies/refresh | SDK de Auth y bearer a Nest; jamás modo demo como respaldo |
| Administración | RBAC en dominio | Mismo RBAC; no confiar en metadata editable del usuario |
| Coste gratuito | Sin licencia Auth, pero consume Render y requiere correo/operación | Cuotas Auth de Supabase; correo productivo/respaldos siguen sin resolverse por ser gratuito |
| Escalabilidad | Diseñar sesiones multiinstancia, rotación y capacidad | Identidad gestionada; dominio/consultas/medios aún deben escalar |
| Portabilidad | Mayor control y responsabilidad | Dominio PostgreSQL portable; identidades requieren plan de salida específico |

**Se recomienda B** porque el backend está vacío y no hay inversión previa en Auth propia. Supabase no sustituye la autorización de Nest.

Proponer firma asimétrica y validación en Nest de firma/JWKS, algoritmo permitido, issuer, audience, exp y sub. Decodificar sin verificar no autentica. Cachear claves y gestionar rotación; fallar cerrado ante token inválido. JWKS requiere claves asimétricas, según [verificación oficial de JWT](https://supabase.com/docs/guides/auth/jwts).

Después de verificar identidad, comprobar status y permisos de dominio; un JWT vigente no habilita una cuenta suspendida. Para acciones críticas prever autenticación reciente/MFA y revocación. Rol nunca procede de parámetros, sessionStorage o user_metadata.

Alta: identidad verificada → bootstrap idempotente de usuario/perfil/preferencias y eventos legales en transacción → activar. Si Auth creó identidad y falla dominio, conservar acceso restringido/pending_legal y reintentar; no conceder acceso solo por existir JWT. Guardar versión efectivamente presentada y hora servidor; no aceptar fechas importadas como prueba legal.

Decisiones pendientes:

- Aprobar A/B. Si A, diseñar credenciales/sesiones antes del esquema físico.
- Confirmación de correo, MFA administrativo, bloqueo, renovación y cierre de cuenta.
- SPA+SDK con bearer y estrategia XSS/CSP frente a BFF/cookies HttpOnly. No asumir que almacenamiento del SDK en navegador resiste XSS; cookies añadirían CSRF/SameSite y configuración entre dominios.
- Proveedor SMTP y redirects permitidos para verificación/recuperación; no aceptar destinos arbitrarios.
- Documentos reales, retención, finalidades y condiciones de activación. Este diseño técnico no valida jurídicamente los textos demo.

SMTP predeterminado de Supabase es para pruebas: restringe destinatarios y actualmente limita a dos mensajes por hora, sin garantía de entrega. Prever SMTP propio antes de abrir registro real: [documentación SMTP](https://supabase.com/docs/guides/auth/auth-smtp).

## 7. Permisos y defensa en profundidad

| Actor | Permisos propuestos |
| --- | --- |
| Sin sesión | Documentos, salud mínima y flujos Auth; comunidad anónima pendiente de decisión |
| Observador activo | Catálogo/comunidad seguros y CRUD de sus registros, fotos, listas, perfil y preferencias |
| Propietario de perfil privado | Datos propios y vista previa segura; ningún acceso adicional a datos ajenos |
| Administrador | Acciones expresas de catálogo, usuarios, geografía y moderación; sin acceso indiscriminado a originales |
| Proceso interno | Saneamiento, proyección y limpieza con permisos acotados y trazabilidad |

Permisos iniciales: species.read/write/archive, users.read/status/manage_roles, geography.write y sightings.moderate. locations.read_private debe ser excepcional, no inherente a admin; justificar/auditar su uso. No mostrar correos o coordenadas en listados administrativos sin necesidad funcional.

Autorización por objeto en toda consulta, validación DTO, límites/rate limiting y protección contra asignación masiva de owner/role/status. 404 para recursos personales ajenos sin confirmar existencia; 401 sin autenticación, 403 para acción de rol denegada.

RLS propuesta: rol runtime distinto del propietario, sin BYPASSRLS; políticas por propietario y lectura comunitaria expresa, FORCE ROW LEVEL SECURITY cuando corresponda; rol separado para migración. No usar postgres propietario como runtime y asumir protección RLS.

Una conexión ORM compartida no hereda auth.uid() del bearer. Probar contexto de identidad por transacción: Nest verifica JWT y establece identidad con set_config(..., true) en la misma conexión/transacción de las consultas. No usar SET de sesión reutilizable en pool. Solo servidor confiable establece contexto; SQL del cliente no se ejecuta. Diseñar grants de lectura comunitaria sin acceso a originales. Si se necesitan vistas/funciones elevadas, revisar propietario, search_path, permisos y efecto sobre RLS.

[RLS de Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security) explica acceso y bypass. Las políticas SQL concretas y pruebas de aislamiento con pool/ORM son requisito futuro, no protección existente.

## 8. ORM, integridad y migraciones

| Aspecto | Prisma | TypeORM |
| --- | --- | --- |
| Encaje actual | Introducir cliente y generación; no hay implementación existente | Introducir entidades/repositorios; no hay implementación existente |
| Tipado | Cliente generado y selecciones tipadas | Entidades, repositorios y QueryBuilder; vigilar carga de relaciones |
| PostgreSQL avanzado | Capacidades dependen de versión; SQL para reglas fuera del DSL | Columnas espaciales documentadas y SQL explícito de migraciones |
| Migraciones | Flujo versionado con edición; revisar motor/versión elegida | TS/SQL revisables y control de transacciones |
| Coste | No requiere comprar una base Prisma: utilizaría Supabase | No requiere servicio adicional: driver pg |
| Riesgo | Cambios de generación y capacidades entre versiones | Decoradores, relaciones y cambios mayores; prohibir synchronize |

Recomendación: **TypeORM**, por el peso de PostGIS, RLS e índices/reglas SQL que requieren revisión explícita. No implica que Prisma carezca de soporte espacial. La documentación actual de TypeORM anuncia una versión mayor y describe [columnas espaciales PostgreSQL](https://typeorm.io/docs/drivers/postgres/); Prisma permite [editar migraciones](https://www.prisma.io/docs/orm/migrations/editing-a-migration). Antes de instalar, fijar una matriz compatible con Nest 12, TypeScript 6, Node 24 y ESM mediante prueba acotada; no copiar recetas antiguas sin verificar.

### Integridad e índices

- PK/FK explícitas; indexar FK consultadas. UNIQUE de username normalizado, slug, códigos y claves de importación; validación Angular no reemplaza restricciones.
- CHECK de estados, longitudes, bytes/dimensiones positivos y coherencia hidden/approximate; coordenadas válidas, SRID 4326. Fecha no futura validada en servicio según zona acordada; no usar CHECK dependiente del reloj como única validación.
- FK compuestas impiden país/área/lugar incompatibles. Evitar ciclos en jerarquía con validación transaccional/trigger; padre del mismo país y nivel compatible.
- Distribución sin duplicados con NULL: índices parciales por nivel o NULLS NOT DISTINCT según versión PostgreSQL seleccionada.
- Índices sightings(owner_id, observed_on DESC, id), sightings(species_id, observed_on DESC, owner_id, id), índices parciales de elegibilidad, list_species(species_id), user_roles(user_id). Ajustar con EXPLAIN y volumen real.
- GiST para geometría; búsqueda normalizada de nombres con índice apropiado, por ejemplo trigramas si se aprueba extensión. Nunca SQL arbitrario del cliente.
- Concurrencia optimista: UPDATE condicionado por revision con incremento atómico, ETag/If-Match y 409/412 ante conflicto. No sobrescritura silenciosa de avistamientos/listas/perfil/preferencias.

### Migraciones y eliminaciones

Migraciones timestamp/nombre descriptivo versionadas en back, revisadas como código; synchronize y migración al arrancar desactivadas. Flujo expandir → rellenar → validar → retirar, compatible con versiones anteriores durante release. Revisar SQL de extensiones, schemas, RLS, grants e índices. No crear ninguna migración en esta tarea.

Trabajo de release único/coordinado, credencial dedicada y respaldo previo. Seeds editoriales idempotentes por código/slug separados del esquema; nunca fixtures ficticios en producción. Revertir aplicación no garantiza revertir datos: preparar forward fix/restauración y ensayarlos.

Especies referenciadas: archivar, FK RESTRICT, conservar ficha histórica; jamás CASCADE a avistamientos. Borrar lista puede CASCADE a sus uniones, no especies. Borrar avistamiento revoca publicación inmediatamente y agenda limpieza física según retención aprobada. Cierre de cuenta coordinado: deleting, revocación, borrado/anonimización y finalización Auth; un CASCADE desde auth.users no limpia Storage. Eventos legales/auditoría requieren retención limitada y eventual anonimización aprobadas.

Transacciones para bootstrap/legal, edición de registro+original+proyección, listas, roles e importación. No mantenerlas abiertas durante cargas o llamadas externas.

## 9. Endpoints REST propuestos

Base de dominio nueva: **/api/v1**. Mantener /api/health como liveness; readiness futura sin detalles de infraestructura. Ninguna ruta de esta sección está implementada por esta entrega.

Con alternativa B, el SDK invoca operaciones Auth en **el host Supabase**, bajo /auth/v1. Nest no crea un segundo emisor de tokens. Una fachada Nest, si se aprueba, delegaría sin persistir credenciales ni duplicar sesiones.

| Proveedor / método / ruta | Responsabilidad | Permisos |
| --- | --- | --- |
| Auth POST /auth/v1/signup | Crear identidad y solicitar verificación | Invitado, límites antiabuso |
| Auth POST /auth/v1/token?grant_type=password | Login | Credenciales, nunca modo demo |
| Auth POST /auth/v1/token?grant_type=refresh_token | Renovar sesión | Refresh válido conforme al proveedor |
| Auth POST /auth/v1/recover | Solicitar recuperación sin enumerar cuentas | Público limitado; redirect permitido |
| Auth PUT /auth/v1/user | Actualizar contraseña con sesión válida de recuperación/usuario | Titular |
| Auth POST /auth/v1/logout | Cerrar/revocar sesión según alcance | Titular |
| Nest POST /api/v1/me/bootstrap | Alta/reanudación idempotente de dominio y eventos legales | Identidad verificada; acceso restringido hasta completar |
| GET/PATCH /api/v1/me | Cuenta propia, solo campos editables | Titular; no role/status arbitrarios |
| GET/PATCH /api/v1/me/profile | Perfil/visibilidad canónica | Titular; privatizar revoca publicación |
| GET /api/v1/observers/:id | Perfil/álbum autorizado, nunca correo | Lector autorizado; privado/inexistente sin filtración |
| GET/PATCH /api/v1/me/preferences | Región y defaults | Titular |
| GET /api/v1/species y /species/:slug | Búsqueda visible y detalle histórico según contexto | Lector; sin edición |
| GET /api/v1/geography/countries, /geography/admin-areas, /geography/places | Opciones jerárquicas y búsqueda acotada | Lector |
| GET/POST /api/v1/me/sightings | Historial propio/registro | Titular; owner del token |
| GET/PATCH/DELETE /api/v1/me/sightings/:id | Detalle/edición/borrado | Propietario; revisión para mutar |
| POST /api/v1/me/sightings/:id/photos/upload-intent | Reservar subida limitada | Propietario; cuotas |
| POST /api/v1/me/photos/:id/complete | Validar y confirmar procesamiento/asociación | Propietario; idempotente |
| GET /api/v1/me/photos/:id/access | Acceso temporal a foto propia | Propietario |
| DELETE /api/v1/me/sightings/:id/photos/:photoId | Desasociar y programar limpieza | Propietario; revisión |
| GET /api/v1/me/collection | Progreso y vistas geográficas | Titular |
| PUT/DELETE /api/v1/me/discoveries/:speciesId | Marcar/desmarcar descubrimiento manual | Titular; no elimina avistamientos |
| GET/POST /api/v1/me/lists | Listar/crear listas privadas | Titular |
| GET/PATCH/DELETE /api/v1/me/lists/:id | Consultar/editar/borrar lista | Propietario; revisión |
| PUT/DELETE /api/v1/me/lists/:id/species/:speciesId | Asociar/desasociar especie | Propietario; idempotente |
| GET /api/v1/community/sightings | DTO públicos; Home cinco, explorador diez por página | Lector autorizado; política única |
| GET /api/v1/community/sightings/:id | Detalle del modal compartido | Revalidar elegibilidad |
| GET /api/v1/community/sightings/:id/photos/:photoId/access | Firmar derivado saneado | Solo mientras siga autorizado |
| GET /api/v1/species/:slug/community-sightings | Registros/mapa por especie | Misma política pública y paginación |
| GET /api/v1/observers/:id/album | Especies con avistamientos públicos elegibles | Misma política del perfil |
| GET /api/v1/legal/documents/current | Documentos publicados/versiones | Público |
| POST /api/v1/me/document-events | Aceptar términos/reconocer privacidad exacta presentada | Titular; validar tipo/versión |
| GET/POST /api/v1/me/consents | Consultar o registrar concesión/retirada específica | Titular; append-only |
| POST /api/v1/me/imports/preview | Validar importación sin escribir registros finales | Titular |
| POST /api/v1/me/imports/:id/confirm | Confirmar/reanudar lote voluntario | Titular; idempotencia; privado por defecto |
| GET /api/v1/me/imports/:id | Estado, errores y correspondencias | Titular |
| POST /api/v1/me/export | Solicitar exportación personal | Titular |
| DELETE /api/v1/me | Eliminación coordinada | Titular; autenticación reciente |

Los flujos Auth se consumirán mediante SDK y contrato oficial de [Supabase Auth](https://supabase.com/docs/reference/javascript/auth-signup). El inventario muestra responsabilidades de integración, no endpoints Nest duplicados. No registrar contraseñas/tokens ni revelar existencia de cuentas en recuperación.

| Administración | Responsabilidad | Permiso |
| --- | --- | --- |
| GET /api/v1/admin/summary | Métricas mínimas | Dashboard autorizado |
| POST /api/v1/admin/species | Crear especie/referencias | species.write |
| PATCH /api/v1/admin/species/:id | Editar catálogo | species.write |
| POST /api/v1/admin/species/:id/archive | Archivar preservando historia | species.archive |
| GET /api/v1/admin/users y /admin/users/:id | Listado/detalle mínimo | users.read |
| PATCH /api/v1/admin/users/:id/status | Suspender/reactivar | users.status |
| PUT /api/v1/admin/users/:id/roles | Cambiar roles, sin autoescalada | users.manage_roles |
| POST/PATCH /api/v1/admin/geography/places y /admin-areas (con :id al editar) | Mantener directorio geográfico | geography.write |
| GET /api/v1/admin/sightings | Cola mínima de moderación | sightings.moderate |
| PATCH /api/v1/admin/sightings/:id/moderation | Revisar, retirar o restituir con motivo, después de publicar | sightings.moderate |
| PATCH /api/v1/admin/species/:id/privacy-policy | Política y reproyección | Permiso específico auditado |

Filtros comunitarios: q, speciesId, publicRegionId, from, to, order, page y pageSize. Validar rangos/tamaño y parametrizar SQL. Conservar fecha asc/desc con desempate owner_id/id; devolver items/page/pageSize/total. Home solicita cinco; explorador conserva tamaño diez. Abrir/cerrar modal no modifica filtros/página.

Conteos calculados solo sobre filas autorizadas. Mapas reciben conjuntos acotados por bbox/página o agregación segura, no originales filtrados en Angular. Privatización entre listado/detalle deja el detalle indisponible; cliente refresca sin revelar contenido anterior. Una búsqueda pública nunca debe permitir reconstruir originales mediante filtros sucesivos.

## 10. Sustitución de mocks e importación local

| Fuente | Tratamiento futuro |
| --- | --- |
| birds/habitats/geography/photos mocks | Candidatos a catálogo inicial curado: comprobar taxonomía, distribución, licencias y atribuciones; no afirmar distribución exhaustiva |
| locations.mock.ts y GeoJSON | Revisar procedencia/licencia/calidad y generalizar países; no son observaciones reales |
| Overlay administrativo local | No importar automáticamente; eventual revisión editorial aislada sin heredar permisos |
| Colecciones, marcas y avistamientos locales | Importación voluntaria por cuenta verificada, selección y validación servidor |
| Blobs IndexedDB | Subida voluntaria con idempotencia/saneamiento; informar archivos ausentes sin inventarlos |
| Preferencias | Sugerencias a confirmar y mapeo geográfico; perfil y registros importados privados por defecto |
| Sesión, DemoUser y admin-demo.mock.ts | No migrar identidades, roles, credenciales o revisiones ficticias |
| observers.mock.ts y avistamientos comunitarios ficticios | No migrar a producción ni atribuir a nuevas cuentas; solo fixtures aislados de desarrollo/pruebas |
| Confirmaciones legales demo | No son prueba real; solicitar documentos vigentes durante alta |

Flujo: exportación de seguridad → identidad verificada → selección de datos del dispositivo → vista previa de conflictos/correspondencias → confirmación → subida/confirmación de lotes → informe. No eliminar originales del navegador automáticamente ni convertir un valor local public en autorización de publicación remota.

Namespace estable del conjunto local, conservado en reintentos/exportaciones; UNIQUE(owner,namespace,tipo,local_id). No todos los IDs locales son UUID: existe fallback local-*. Registrar mapa hacia UUID nuevos y slugs de catálogo. Mismo ítem/digest devuelve resultado previo; mismo ID con contenido distinto exige resolver conflicto, sin sobrescribir. Entre dispositivos/namespaces, advertir posibles duplicados sin fusionar observaciones repetidas legítimas. No revelar coincidencias de archivos con otros usuarios.

Lotes reanudables con errores parciales visibles. Validar cada unidad antes de transacción; fallar una foto no duplica observación. Especies desconocidas/archivadas requieren resolución explícita; no sustituirlas por otra parecida. Conservar observed_on válida; created_at nuevo es momento de importación porque el modelo local no contiene fecha histórica de creación. Marcas, listas y archivos conservan relaciones mediante mapa de IDs. No importar pendingPhotoDeletes como fotos activas.

Reemplazar adaptadores por dominio, conservando modelos de presentación y pruebas: catálogo → sesión/perfil → preferencias/colecciones → avistamientos/fotos → comunidad/admin. Evitar mezcla silenciosa local/remota. Caída de API produce error/reintento, nunca sesión admin demo ni mocks como respaldo productivo. Modo demostración aislado hasta retirada aprobada.

## 11. Despliegue gratuito y operación

Restricciones contrastadas con documentación oficial el **18-11-2026**, sujetas a cambios. Propuesta para piloto, sin garantía de disponibilidad o coste cero en producción.

| Componente | Propuesta y límites |
| --- | --- |
| Cloudflare Pages | Angular estático: npm ci y npm run build desde front; confirmar salida del builder, previsiblemente dist/birdex/browser, y fallback SPA de enlaces profundos antes de desplegar. Free: 500 builds/mes, uno simultáneo y timeout de 20 minutos. [Límites Pages](https://developers.cloudflare.com/pages/platform/limits/) |
| Render Free | Web service Nest desde back, build y ejecución del JS compilado; comprobar Node 24/ESM. Suspende tras 15 min sin tráfico y tiene arranque frío; 750 horas/mes por workspace. Filesystem efímero: no guardar fotos, sesiones o tareas allí. No depender de cron residente ni migrar en cada wake. [Render Free](https://render.com/docs/free) |
| Supabase Free | BD 500 MB, Storage 1 GB, 50.000 usuarios activos mensuales, egress 5 GB y cached egress 5 GB; dos proyectos activos y pausa tras una semana de inactividad según plan. Cuotas no equivalen a capacidad garantizada de BirdEx. [Precios Supabase](https://supabase.com/pricing) |

Un GB de archivos representa del orden de 125 fotos de 8 MB antes de derivados/avatares: estimación, no cuota prometida. Optimizar resolución, miniaturas, cuotas por usuario y métricas de bytes/egress. No habilitar transformaciones de pago sin presupuesto. Las pausas deben reflejarse en timeouts/errores recuperables, sin tráfico artificial para evadir límites.

### Conexiones y release

Nest persistente: conexión directa si la red lo admite o **Supavisor modo sesión para IPv4**, TLS verificado y pool pequeño inicial (por ejemplo 3–5, a ajustar a cuota real), timeouts y cierre ordenado. Modo transacción tiene restricciones de prepared statements y debe probarse con ORM/contexto RLS. No asumir que URL runtime sirve para migrar: conexión directa o sesión dedicada y rol separado. [Conexiones Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres).

Migración de producción mediante tarea única de release/CI autorizada o procedimiento manual, sin depender de capacidades pagas inexistentes en Free. Bloqueo/coordinación, respaldo y despliegue detenido si falla. Liveness/readiness separadas. No arrancar varias instancias ejecutando migraciones competitivas.

### Configuración propuesta

| Dónde | Variables / manejo |
| --- | --- |
| Angular, públicas | API_BASE_URL, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY (o anon pública según SDK), entorno y redirect permitido. Generar configuración pública al build o archivo controlado; definir variables en Pages no las convierte mágicamente en configuración Angular runtime |
| Nest runtime | NODE_ENV, PORT, DATABASE_URL de rol mínimo, DB_POOL_MAX, CORS_ORIGINS, AUTH_ISSUER, AUTH_AUDIENCE, JWKS_URL, SUPABASE_URL, buckets/límites/TTL de archivos. SUPABASE_SERVICE_ROLE_KEY solo si se requiere internamente; nunca frontend |
| Release/CI | MIGRATION_DATABASE_URL privilegiada separada, credenciales de respaldo/despliegue; no bundles/logs, rotación y acceso restringido |
| Supabase Auth | Site URL, allowlist de redirects y SMTP propio; secretos SMTP fuera de Angular |

Son nombres propuestos; no se crea .env. Futuro .env.example sin secretos. Nunca reutilizar contraseña maestra postgres para consultas normales.

CORS: orígenes exactos local/staging/producción; no reflejar Origin arbitrario ni aceptar todos los previews con credenciales. Bearer: permitir Authorization, Content-Type, If-Match y preflight; credentials solo si se decide cookies. CORS no sustituye autenticación. Revisar HTTPS/CSP y dominios de mapas, imágenes y Auth al desplegar.

### Respaldos y recuperación

No asumir backups restaurables automáticos en Free: Supabase recomienda exportar y conservar copias externas. Backup de BD **no incluye objetos Storage**, solo metadatos. Diseñar copia cifrada PostgreSQL y archivos por separado, manifiesto/checksums y ensayo de restauración: [Backups Supabase](https://supabase.com/docs/guides/platform/backups).

Objetivo inicial pendiente de presupuesto: RPO 24 h y RTO 48 h para piloto, exportación diaria, copia previa a migración y ensayo periódico. Definir responsable, retención, custodia de claves, recuperación de roles/RLS y borrados en respaldos. Si correo, automatización o disponibilidad requieren pago, aprobarlo antes de ofrecer servicio estable.

## 12. Riesgos y decisiones pendientes

| Riesgo actual/futuro | Respuesta propuesta | Decisión previa |
| --- | --- | --- |
| Guards demo manipulables | JWT verificado y permisos por objeto | Auth, sesiones, MFA y correo |
| Originales y metadatos privados | Separación, DTO permitido, saneamiento y firmas cortas | Sensibilidad, precisión, TTL/retención |
| Bypass RLS/contexto perdido en pool | Rol mínimo y contexto transaccional probado | Diseño SQL y matriz ORM/pool |
| Datos locales sin propietario | Importación voluntaria y namespace estable | Confirmación en dispositivos compartidos |
| Catálogo/geografía demostrativos | Curación con fuentes/licencias | Proveedores taxonómicos/geográficos mundiales |
| Publicación inmediata con moderación posterior | Publicación voluntaria de registros elegibles; retirada posterior con revocación | Capacidad de revisión y futura automatización de fotografías |
| Desfase BD/Storage | Estados y tareas durables idempotentes | Ejecutor viable en presupuesto gratuito |
| Cambios mayores Node/TS/ORM | Fijar versiones, probar ESM/build/migraciones | ORM y matriz compatible |
| Documentos describen demo | Versiones reales y eventos tipados | Revisión de textos, finalidades, retención y región de alojamiento |
| Pausas/cuotas gratuitas | Observabilidad, límites y recuperación | Presupuesto y objetivos de servicio |
| Revocación con cachés/firmas vigentes | Revalidación, invalidación y TTL limitado | Plazo máximo de revocación |

No se necesita rediseñar pantallas para comenzar. Sí faltan decisiones de seguridad/operación antes de persistir y publicar. Ninguna cuenta, sesión o revisión demo es dato de confianza.

## 13. Orden posterior recomendado

1. Aprobar identidad, ORM/versiones, permisos, publicación/geoprivacidad, documentos y presupuesto; responsables y criterios de aceptación.
2. Preparar entornos/módulos Nest y validar ESM/Node/TS/driver; diseñar conexiones, roles/RLS y respaldos en entorno aislado.
3. Crear futuras migraciones revisadas de núcleo, geografía y catálogo curado; probar constraints, archivo histórico y restauración. Sin fixtures en producción.
4. Integrar Auth, bootstrap idempotente, perfil/preferencias/eventos legales y guards reales; probar aislamiento entre usuarios y suspensión.
5. Persistir marcas/listas conservando progreso y concurrencia.
6. Persistir avistamientos privados, fotos saneadas, limpieza e importación voluntaria sin publicación automática.
7. Activar comunidad/moderación después de probar revocación, sensibilidad y filtros seguros; reutilizar modal y mapas actuales.
8. Conectar administración real auditada; retirar demo productiva tras comprobar equivalencia.
9. Ensayar despliegue, releases, caídas/pausas, correo, backups y restauración antes de abrir registro público.

Validaciones futuras: autorización cruzada, perfiles privados/públicos, hidden/approximate, especies sensibles/archivadas, borrado, paginación determinista, conflictos e importación repetida. Archivos: EXIF, MIME falso, cuotas, carga incompleta y revocación. Ejecutar builds/suites Angular/Nest al cambiar código y añadir pruebas reales de autorización de servidor.

## 14. Validación de esta entrega

Auditoría estática y consulta de fuentes oficiales enlazadas. No se accedió a bases remotas, credenciales ni almacenamiento real del navegador. Se revisó formato del documento y alcance del diff.

Único archivo entregado: `docs/etapa-10a-arquitectura-datos.md`. No se ejecutan builds/tests porque no cambia código ni pruebas; tampoco instalaciones, tablas, migraciones, conexiones Supabase, despliegues, eliminación de mocks, commit o push. La aprobación del diseño precede a cualquier implementación posterior.
