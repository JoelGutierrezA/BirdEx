# Catálogo de aves — Etapa 11

## Estado de esta entrega

La persistencia y la integración Angular/NestJS están implementadas. La migración `EditorialCatalog1795392000000` quedó **aplicada en Supabase BirdEx mediante TypeORM el 2026-11-22**, con autorización explícita. La carga inicial de 12 especies continúa preparada para revisión, **sin ejecutar**. No se modificaron secretos, configuración de producción ni datos personales del navegador. No se usó Docker ni se hizo commit/push.

Se conservan las páginas, componentes, rutas, estilos y navegación existentes. `CatalogService` selecciona NestJS en modo real y `CatalogStore` en demo; `AdminCatalogService` hace lo mismo para las escrituras. La fuente cambia con la sesión, no se mezclan conjuntos ni se usa el mock cuando el API real falla. La página muestra un error o un catálogo vacío, según corresponda. Las tarjetas y fichas reales no atribuyen los descubrimientos ni avistamientos locales demo a una cuenta real.

## API

| Método | Ruta bajo `/api` | Comportamiento |
| --- | --- | --- |
| GET | `/catalog/species` | Especies activas; filtros `q`, `family`, `habitat`, `region`, `country`, `page` y `limit` |
| GET | `/catalog/species/:id` | Ficha activa por slug; referencia histórica mínima si está oculta/archivada; 404 si no existe |
| GET | `/catalog/options` | Países activos, regiones de primer nivel, hábitats, familias activas y referencias fotográficas editoriales |
| GET | `/admin/species` | Listado administrativo paginado; mismos filtros y `status` opcional |
| GET | `/admin/species/:id` | Ficha editorial completa, incluidos registros ocultos/archivados |
| POST | `/admin/species` | Crear una especie y sus relaciones de hábitat/regiones |
| PATCH | `/admin/species/:id` | Editar información, imagen de referencia y asociaciones; exige `expectedUpdatedAt` |
| PATCH | `/admin/species/:id/status` | Cambiar a `active`, `hidden` o `archived` |

`:id` es el slug histórico, por ejemplo `chucao`, conservando `/aves` y `/aves/:id`. Cada ficha devuelve también `databaseId` (UUID). El slug es único e inmutable desde el API; el UUID se genera una vez y se conserva al repetir la carga. No se cambia el formato de colecciones, avistamientos ni preferencias locales.

La búsqueda combina nombre común/científico sin distinguir mayúsculas o tildes y combina filtros con AND. `page` admite 1–10000; `limit`, 1–100 (24 por defecto). Los contratos Angular de búsqueda siguen devolviendo arrays: el adaptador recorre las páginas de hasta 100 resultados, con un máximo de 100 páginas y un error explícito si es necesario refinar filtros. No trunca silenciosamente. Los nombres admiten 120/160 caracteres, la familia 100 y la descripción 4000; se validan DTO, claves inesperadas, tipos, duplicados, referencias y estados. Las consultas utilizan parámetros.

Los endpoints públicos exponen únicamente la proyección editorial permitida. Para especies ocultas o archivadas solo se devuelve la identidad estable, el estado y una etiqueta genérica de referencia histórica: no se revelan nombres editoriales pendientes, descripción, hábitats, imágenes ni distribución. No se consultan ni se exponen `species_privacy_policies`, revisores, coordenadas o avistamientos privados.

## Administración y permisos

Todos los endpoints `/admin/species` exigen JWT verificado por Supabase/NestJS y una cuenta administradora activa comprobada en PostgreSQL. Una demo nunca envía escrituras editoriales reales, y sus banderas no autorizan al servidor.

Se reutiliza TypeORM `DataSource`/`QueryRunner` y el patrón de administración existente: las escrituras llaman a `app.write_catalog(...)` con una capacidad HMAC ligada a identidad verificada, sesión, transacción, operación, UUID de destino, hash del payload, caducidad y nonce. La función vuelve a comprobar administrador activo, revocaciones y corte de acceso; registra auditoría y rechaza repetición o alteración. El runtime conserva sus permisos directos de solo lectura sobre las tablas editoriales. No hay credenciales administrativas en Angular ni permisos nuevos para los roles `anon`/`authenticated`.

No existe endpoint DELETE ni borrado físico de especies. Archivar conserva UUID, slug y relaciones. La edición comprueba la versión `updatedAt` del servidor para evitar sobrescribir cambios concurrentes. El formulario actual incorpora la fuente de las asociaciones regionales y una confirmación editorial; las regiones pendientes no aparecen en las consultas públicas. El endpoint solo sustituye asociaciones regionales de Chile y hábitats: conserva las distribuciones de país/lugar que no administra ese formulario.

## Migración aplicada y verificada

**Prevalidación reversible completada el 2026-11-22:** el `up()` compilado se ejecutó mediante un QueryRunner de TypeORM contra Supabase BirdEx, PostgreSQL **17.12**, dentro de una transacción con rollback obligatorio. Se verificaron creación de objetos, propietario, `SECURITY DEFINER`, `search_path` fijo, aislamiento de la clave y permisos efectivos: `birdex_runtime` solo obtiene la ejecución de la función firmada y lectura de fotografías; no obtiene DML editorial directo. `PUBLIC`, `anon` y `authenticated` no pueden ejecutar la función; tampoco se abrió acceso directo a la auditoría. Las firmas inválidas y la operación demo fueron rechazadas con SQLSTATE `42501`.

Después del `ROLLBACK` de esa prevalidación, una conexión nueva confirmó iguales conteos y hashes de los datos de **19 tablas**, la misma huella de **410 objetos/metadatos** y los permisos originales. El historial quedó entonces con **cinco migraciones**, sin aplicar esta ni cargar especies. La compilación y 28 pruebas locales relacionadas pasaron. [Informe verificable de prevalidación](validaciones/editorial-catalog-prevalidation-2026-11-22.json).

**Aplicación definitiva autorizada el 2026-11-22:** se confirmó el proyecto `qpyqvadoguqgnmokpsre`, PostgreSQL **17.12**, TLS verificado y la identidad separada `birdex_migrator`. Se ejecutó `MigrationExecutor` de TypeORM con una lista limitada exclusivamente a esta migración, dentro de una transacción. El código fuente y el SQL compilado coincidieron con las huellas de la prevalidación. Un control adicional permitió al ejecutor únicamente lecturas, ese DDL exacto y su inserción en el historial.

Antes de confirmar la transacción y desde una conexión nueva después del `COMMIT`, se verificaron los objetos, tipos/defaults de las tres columnas, cuerpo/propietario/permisos de la función y conservación de los **410 metadatos anteriores**. Los conteos y hashes de las **18 tablas de datos existentes** se mantuvieron; las cinco entradas previas de `audit.birdex_migrations` permanecieron idénticas y se agregó una sola entrada con **ID 6** para `EditorialCatalog1795392000000`. El esquema pasó a 438 entradas de metadatos. Los permisos previos se conservaron y se verificó también la identidad runtime desde su propia conexión. Las firmas inválidas y la operación demo fueron rechazadas con SQLSTATE `42501` dentro de savepoints revertidos. `app.species`, `app.catalog_photos` y `audit.catalog_actions` quedaron con **0 filas**. No se ejecutaron escrituras editoriales válidas ni la carga inicial. Build NestJS y las 28 pruebas relacionadas volvieron a pasar. [Informe de aplicación](validaciones/editorial-catalog-application-2026-11-22.json).

Los `DELETE` internos de la función solo sustituyen relaciones cuando se invoque una edición administrativa autorizada; no se ejecutan al aplicar el DDL y no borran especies. `down()` continúa bloqueado para exigir una reversión no destructiva revisada por separado.

`back/src/database/migrations/1795392000000-editorial-catalog.ts` está registrada después de las migraciones existentes; ninguna migración anterior se modificó o reejecutó. Creó:

- `app.catalog_photos`, vacía y preparada para almacenar los metadatos y créditos autorizados de las imágenes locales.
- `species.photo_reference_id` y `species.legacy_original`.
- `species_distribution.editorial_approved`, inicialmente `false`.
- Índice de catálogo por estado/nombre/slug.
- `audit.catalog_actions` y `app.write_catalog(text,uuid,text,text,text)`.
- SELECT de referencias fotográficas y EXECUTE de la función firmada para `birdex_runtime`; sin DML directo ni permisos de Data API.

La función reutiliza la clave privada y las comprobaciones de la migración administrativa existente. Se debe comprobar la correspondencia con `ADMIN_DATABASE_SIGNING_KEY`; no se creó, cambió ni aprovisionó ninguna clave. `synchronize` y `migrationsRun` siguen deshabilitados. La reversión automática se bloquea para no destruir referencias.

## Carga inicial preparada

Desde `back/`, `npm run catalog:prepare` genera `catalog/initial-catalog.review.json` leyendo los cuatro módulos de datos existentes del frontend. La carga incluye las 12 especies, 7 hábitats, 16 regiones y 12 fotografías con sus créditos y hashes SHA-256 de origen. No añade datos científicos o categorías de conservación. Las asociaciones regionales existentes están expresamente calificadas como demostrativas.

`npm run catalog:review` imprime slugs y hash del artefacto **sin leer credenciales ni abrir la base**. El comportamiento predeterminado de `catalog:load` también es revisión, sin escrituras.

La migración requerida ya está aplicada. Tras una autorización futura específica para la carga y revisión del destino, se podrá ejecutar `npm run catalog:load -- --apply-reviewed`. El proceso exige `CATALOG_SEED_ALLOW_WRITE=true`, `CATALOG_SEED_REVIEW_SHA256` igual al hash revisado y `MIGRATION_TARGET_FINGERPRINT` igual al destino confirmado, además de una credencial separada `birdex_migrator` y TLS verificado. No usa la credencial runtime como alternativa ni aplica migraciones automáticamente.

La carga corre en una transacción y es idempotente: reutiliza países/regiones/hábitats y UUID por slug; no duplica relaciones ni reinicia cambios editoriales en especies existentes. Una identidad científica incompatible o créditos fotográficos distintos provocan un error para revisión. Todas las especies nuevas se cargan `hidden`; sus distribuciones permanecen sin aprobación. Después será necesario revisar y activar cada ficha y aprobar las asociaciones respaldadas por fuentes. No se promete una distribución científica a partir de los mocks.

## Verificación y activación pendiente

Archivos principales de la etapa:

- `back/src/catalog/`: controladores, DTO, servicio de consultas/escrituras, cargador y pruebas SQL/DTO.
- `back/src/domain/catalog.module.ts`, `back/src/database/migration-config.ts` y la migración nueva `1795392000000-editorial-catalog.ts`.
- `back/scripts/catalog/`, `back/catalog/initial-catalog.review.json`, `back/package.json` y `back/test/catalog.e2e-spec.ts`.
- `front/src/app/shared/catalog/`: adaptador HTTP, servicio central, modelos y pruebas reales; `shared/auth/auth.service.ts` añade el transporte editorial protegido.
- Páginas/componentes actuales de catálogo y administración, `AdminCatalogService`, guards y navegación administrativa. Login/registro y mapa gestionan errores del API sin usar mocks como respaldo real.
- `docs/catalogo.md`, `docs/README.md` y `docs/acceso-demo-cloudflare.md`.

Se verifican consultas, filtros, paginación, detalles, DTO, referencias, idempotencia, UUID/slugs, conflictos de edición, estados, firmas, roles y ausencia de permisos DML directos. Las pruebas automatizadas de base de datos usan PGlite en memoria; la prevalidación y aplicación descritas arriba se comprobaron además contra Supabase BirdEx. Las pruebas HTTP comprueban anonimato, cuentas normales y administradores; Angular prueba páginas reales, vacío/error, fotos, edición y separación demo sin escrituras remotas. Las suites existentes cubren los contratos de mapas, colecciones, avistamientos y navegación responsive; sus estilos y media queries se conservaron.

Validación: 477 pruebas Angular, 267 backend (incluidas 20 SQL de catálogo), 26 HTTP, 9 de configuración, 3 de la carga y 2 legales: **784 pruebas correctas**. Builds Angular/NestJS, lint backend y verificación de 26 recursos/SPA correctos. Angular conserva el aviso por tamaño inicial: 612,10 kB frente al umbral de aviso de 500 kB; el límite de error no se supera. Las pruebas de API y autenticación usan dobles locales; no certifican un despliegue productivo ni escrituras reales en Supabase.

Para activar el catálogo real faltan: revisar y autorizar la carga inicial; ejecutarla con el rol de release; comprobar las claves existentes; disponer de una cuenta administradora real; revisar los datos y fuentes; y desplegar backend/frontend con la autenticación híbrida ya disponible. La autorización de esta entrega se limitó a la migración y no habilita la carga, publicación editorial ni el registro real. Colecciones y avistamientos remotos siguen fuera de esta etapa; sus funciones locales y almacenamiento permanecen en la demo.

## Implementación demo histórica — Etapa 2 y posteriores

El resto del documento describe el catálogo local original, que sigue disponible exclusivamente como demostración independiente.

## Organización del frontend

```text
front/src/app/
├── features/private/catalog/
│   ├── components/   # BirdCard, CatalogFilters y aviso de almacenamiento
│   └── pages/        # CatalogPage y BirdDetailPage
└── shared/
    ├── catalog/      # Modelos, datos, servicios y almacenamiento centrales
    ├── pages/        # Páginas de estado reutilizables
    ├── models/       # Country, Region, Municipality, Place, GeographicAssociation, Photo
    └── components/   # BirdImage, PhotoCredit e Icon
```

Las páginas consultan `CatalogService`; los componentes visuales no importan
datos mock. El servicio expone `search(filters)`, `findById(id)` y `getOptions()`
mediante Observables. Una API futura puede sustituir sus respuestas locales sin
reorganizar las vistas. La aplicación no hace peticiones a APIs ni al backend.

Las rutas se cargan de forma diferida. Las señales de Angular presentan el estado
y RxJS procesa los parámetros de las rutas. No hay una biblioteca adicional de
estado ni persistencia de usuarios.

La etapa 6D sitúa los servicios y datos del catálogo en `shared/catalog/` porque
también los utiliza la imagen destacada del login. Las vistas permanecen privadas;
se trasladan los archivos y sus imports, conservando su comportamiento.

La etapa 6B mantiene este catálogo base y añade una capa local validada de cambios
administrativos mediante `CatalogStore`. `CatalogService` centraliza las consultas
reactivas: búsqueda y filtros usan especies visibles, mientras `allBirds()` y las
fichas por ID conservan las especies históricas. Las listas y avistamientos no
pierden referencias al ocultar o retirar una especie. La persistencia, los fallos
de almacenamiento y la integración se detallan en
[administracion.md](administracion.md).

## Datos y geografía

`data/birds.mock.ts` contiene las 12 especies solicitadas. Cada registro incluye:

- `id`: identificador estable y legible que se utiliza en `/aves/:id`.
- `commonName`, `scientificName`, `description` y `family`.
- `habitatIds`: referencias a `habitats.mock.ts`; la primera indica el hábitat principal.
- `locations`: asociaciones mediante `countryId` y `regionId`.
- `photo`: recurso local con título, autor, dimensiones, origen y licencia.
- `conservation`: campo opcional reservado para un estado con ámbito, fuente y fecha.
  Los registros actuales no lo incluyen.

`geography.mock.ts` declara Chile (`CL`) y 16 regiones con identificadores
separados de `name` y `shortName`. `GeographicAssociation` admite opcionalmente
`municipalityId` y `placeId`, y existen interfaces reutilizables para comunas y
lugares. No se crea un inventario de lugares ni coordenadas. El modelo admite
asociaciones en más de un país; los filtros de esta etapa muestran solo Chile.

Las regiones son una selección de ejemplos para probar la navegación y los
filtros. No son límites de distribución, lugares de observación ni garantías
de presencia. La advertencia aparece en el catálogo y en cada ficha.

Las descripciones son resúmenes breves de elaboración propia. Para contrastar
nombres, familias y hábitats se consultaron las fichas de la Red de Observadores
de Aves y Vida Silvestre de Chile (ROC), entre ellas:

- [Cóndor](https://www.redobservadores.cl/aves/condor/).
- [Chincol](https://www.redobservadores.cl/aves/chincol/).
- [Siete colores](https://www.redobservadores.cl/aves/siete-colores/).
- [Chucao](https://www.redobservadores.cl/aves/chucao/).
- [Carpintero negro](https://www.redobservadores.cl/aves/carpintero-negro/).
- [Flamenco chileno](https://www.redobservadores.cl/aves/flamenco-chileno/).
- [Martín pescador](https://www.redobservadores.cl/aves/martin-pescador/).
- [Tordo](https://www.redobservadores.cl/aves/tordo/).
- [Picaflor chico](https://www.redobservadores.cl/aves/picaflor-chico/).

Las fotografías, autores y licencias están documentados en [fotografias.md](fotografias.md).
Representan especies: la ubicación donde fue tomada una fotografía no determina
las regiones de los datos mock. No todas las fotografías fueron tomadas en Chile.
Si una imagen falta o falla su carga, `BirdImage` muestra un placeholder accesible.

## Filtros y navegación

La búsqueda se normaliza a minúsculas, elimina tildes y ajusta espacios. Se aplica
sobre nombre común o científico. Región, hábitat y familia se combinan mediante
AND; el filtro de hábitat también considera los hábitats secundarios.

Los parámetros `q`, `region`, `habitat` y `family` se guardan en la URL. Al navegar
a una ficha se conservan, y “Volver al catálogo” restaura la selección. “Limpiar
filtros” vuelve a `/aves`. Un filtro sin coincidencias muestra el estado vacío;
un ID desconocido muestra una ficha no encontrada. Las rutas desconocidas tienen
una página 404 dentro de Angular.

`/mapa` y `/mi-birdex` son pantallas provisionales. “Avistamientos recientes” es un
estado vacío en la ficha; no existen observaciones ni personas simuladas.

## Diseño y validación

El estilo utiliza colores naturales, tipografía del sistema y texto simple
“BirdEx”. La presentación es provisional; no se crea un logotipo ni un sistema de
branding definitivo. Los filtros son laterales en escritorio y superiores en
pantallas pequeñas; las tarjetas pasan de tres columnas a dos y una.

Las pruebas automatizadas están en `app.routes.spec.ts`, `app.spec.ts`,
`catalog-filter.spec.ts`, `catalog.service.spec.ts` y `bird-image.spec.ts`.
Se ejecutan con `npm test --prefix front -- --watch=false` desde la raíz.
La prueba de rutas utiliza [RouterTestingHarness de Angular](https://angular.dev/guide/routing/testing).

No se agregan dependencias al proyecto. Las comprobaciones de navegador utilizan
herramientas temporales ajenas al repositorio; no forman parte del runtime ni de
la instalación de BirdEx. No hay cambios de lógica o configuración en `back/`.

### Resultado de la validación

Validación realizada el 14 de noviembre de 2026:

- Compilación de Angular completada sin errores ni advertencias de presupuesto.
- 28 pruebas de frontend aprobadas en 5 archivos.
- Las 5 pruebas existentes del backend también pasan: 1 unitaria y 4 HTTP.
- Navegador: búsqueda común/científica, filtros combinados, enlace directo con
  selección restaurada, ida y vuelta a fichas, limpieza y estados vacíos.
- Diseño revisado a 1440, 1024, 768, 390 y 320 px, sin desbordamiento horizontal.
- Las 12 fotografías cargan localmente, también en móvil; sin errores de consola
  en la comprobación final ni solicitudes a servicios externos durante la navegación.
- `git diff --check` sin incidencias; dependencias y backend sin modificaciones.

### Archivos de la etapa

| Estado | Archivos o carpetas |
| --- | --- |
| Nuevos | `shared/catalog/models/`: `bird.ts`, `catalog.ts` |
| Nuevos | `shared/catalog/data/`: `birds.mock.ts`, `geography.mock.ts`, `habitats.mock.ts`, `photos.mock.ts` |
| Nuevos | `shared/catalog/services/`: servicio, función de filtrado y sus dos archivos de pruebas |
| Nuevos | `features/private/catalog/components/`: `bird-card/` y `catalog-filters/`, cada uno con TypeScript, HTML y SCSS |
| Nuevos | `features/private/catalog/pages/`: `catalog-page/` y `bird-detail-page/`, cada uno con TypeScript, HTML y SCSS |
| Nuevos | `pages/`: portada (TypeScript, HTML, SCSS), página provisional y página no encontrada |
| Nuevos | `shared/models/`: `geography.ts`, `photo.ts` |
| Nuevos | `shared/components/`: imagen con fallback y pruebas, créditos fotográficos e iconos |
| Nuevos | `app.routes.spec.ts` y 12 fotografías en `front/public/images/birds/` |
| Nuevos | `docs/catalogo.md` y `docs/fotografias.md` |
| Modificados | `front/src/app/app.ts`, `app.html`, `app.scss`, `app.config.ts`, `app.routes.ts`, `app.spec.ts` |
| Modificados | `front/src/styles.scss`, `front/src/index.html`, `front/angular.json` |
| Modificados | `README.md`, `docs/README.md` |

Las rutas abreviadas de código en esta tabla parten de `front/src/app/`.
`angular.json` deja la analítica del CLI desactivada y `index.html` evita solicitar
un favicon inexistente mientras no se defina la identidad gráfica.
