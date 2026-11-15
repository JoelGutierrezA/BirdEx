# Catálogo de aves — Etapa 2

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
