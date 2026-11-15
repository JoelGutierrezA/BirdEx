# Exploración geográfica — Etapa 3

La Etapa 5 reutiliza `MapCanvas` en el selector y detalle de avistamientos mediante
opciones de punto seleccionado, selección manual y textos configurables. Estas
opciones están desactivadas por defecto y no cambian la exploración de `/mapa`.
Los avistamientos pueden guardar coordenadas solo al confirmar su formulario;
la geolocalización de la exploración continúa siendo temporal. Véase [avistamientos.md](avistamientos.md).

## Biblioteca y proveedor

El mapa utiliza **MapLibre GL JS 6.18.0**, instalado como única dependencia nueva.
Se carga de forma diferida al entrar a `/mapa`. Su worker ESM se copia desde
`node_modules` a `assets/maplibre/` al compilar; se añade la versión a su URL para
evitar reutilizar un worker de otra versión. Los estilos de sus controles se
incluyen localmente. No se utiliza una biblioteca Angular adicional.

El estilo base es [OpenFreeMap Liberty](https://openfreemap.org/quick_start/),
configurado en `features/private/map/map.config.ts`. Se comprobó su funcionamiento real
desde el navegador, incluido el worker local y las fuentes del mapa.

Condiciones revisadas el **15 de noviembre de 2026**:

- La instancia pública es gratuita, sin registro, clave API ni tarjeta.
- El proveedor declara no limitar las vistas o solicitudes normales del mapa.
- Se conservan las atribuciones que el estilo proporciona automáticamente:
  OpenFreeMap, © OpenMapTiles y datos de OpenStreetMap. El control permanece disponible.
- El servicio se ofrece según disponibilidad, sin SLA; no se asume infraestructura
  garantizada para un despliegue de producción.
- No se hacen descargas offline. Si se incorporaran más adelante, sus términos
  limitan cada descarga a 3000 teselas o 50 MB, hasta 4 solicitudes paralelas y un
  User-Agent identificable; los casos mayores requieren consultar al proveedor.
- Los términos requieren que quien integra el servicio sea mayor de edad y tenga
  autoridad para hacerlo. Esto no exige restringir la edad de quienes ven el mapa.

Referencias: [servicio y atribución](https://openfreemap.org/),
[términos](https://openfreemap.org/tos/), [privacidad](https://openfreemap.org/privacy/).
Se utilizan teselas de OpenFreeMap; no se consulta directamente el servidor público
de teselas de OpenStreetMap. La disponibilidad y las condiciones deberán revisarse
de nuevo antes de publicar en producción. No se configura hosting en esta etapa.

## Organización

```text
front/src/app/features/private/map/
├── components/
│   ├── location-search/   # Buscador local accesible y sugerencias
│   ├── map-canvas/        # Ciclo de vida de MapLibre y marcadores
│   ├── map-results/       # Especies del catálogo y enlaces a sus fichas
│   └── map-toolbar/       # Mi ubicación y vista general de Chile
├── data/locations.mock.ts
├── models/exploration.ts
├── pages/map-page/        # Coordinación, filtros y panel responsive
├── services/
│   ├── exploration.service.ts
│   ├── exploration-state.service.ts
│   ├── geolocation.service.ts
│   └── region-geometry.ts
└── map.config.ts
```

Los componentes no importan mocks. `ExplorationService` consulta las ubicaciones
locales y obtiene las aves mediante `CatalogService`. No se duplica ni modifica
ninguna de las 12 especies originales. La relación con un lugar se realiza por
su región; no demuestra presencia en un parque, ciudad o humedal concreto.

`ExplorationLocation` extiende `GeographicAssociation`, reutilizando los campos
`countryId`, `regionId`, `municipalityId` y `placeId`. Añade identificador, nombre,
tipo, centro aproximado y zoom. Los identificadores no dependen del texto visible.
La estructura permite agregar países y búsquedas por comuna posteriormente.

## Ubicaciones mock

Se incluyen **29 ubicaciones de referencia**:

- Las 16 regiones de Chile, de Arica y Parinacota a Magallanes.
- Ciudades: Santiago, Valparaíso, Valdivia y Punta Arenas.
- Parques nacionales: Lauca, Conguillío y Torres del Paine.
- Humedales: Batuco, Ojos de Mar y río Cruces.
- Reservas nacionales: Pingüino de Humboldt, Lago Peñuelas y Altos de Lircay.

Los centros son aproximados: no identifican entradas oficiales, senderos ni
avistamientos. El buscador normaliza tildes y mayúsculas y también considera la
categoría y el ID regional. Presenta sugerencias; Tab y Enter permiten elegirlas.
Seleccionar un lugar centra el mapa, coloca un marcador y consulta su región.
También se puede seleccionar un punto de referencia del propio mapa.

Los filtros de especie y hábitat se combinan. Las tarjetas muestran fotografía,
nombres común y científico, hábitat, región de referencia y acceso a la ficha.
La interfaz distingue expresamente especies potenciales de avistamientos reales.
Se manejan búsquedas y combinaciones de filtros sin resultados.

## Geolocalización y privacidad

La API del navegador se invoca únicamente al pulsar **Mi ubicación**. El navegador
gestiona el permiso. Se necesita un contexto seguro (HTTPS o localhost), soporte
de geolocalización y autorización del usuario. Se gestionan rechazo, falta de
soporte, posición no disponible y timeout, manteniendo disponible el buscador.

Una respuesta autorizada centra el mapa y muestra el indicador de posición. La
región se busca localmente mediante un algoritmo punto-en-polígono, con soporte
de multipolígonos y huecos. Fuera de las regiones disponibles se muestra un estado
sin referencias, sin asignar especies ficticias a la posición.

Los límites se descargan desde el propio frontend como un archivo estático,
`public/data/chile-regions.geojson`, y se reutilizan durante la sesión. Proceden
de geoBoundaries gbOpen, con datos de BCN/OCHA referidos a 2020 y contornos
simplificados. Su origen, adaptación y licencias están en
[`chile-regions.LICENSE.md`](../front/public/data/chile-regions.LICENSE.md).
Son orientativos cerca de límites y costas. El archivo ocupa aproximadamente 3 MB
y se solicita solo al resolver una ubicación autorizada, sin coordenadas en la URL.

Las coordenadas GPS se mantienen únicamente en la página y su marcador mientras
está abierta. No se envían al backend, no se incluyen en la URL ni se escriben en
localStorage, sessionStorage o bases de datos. La vista basada en GPS no se guarda
en el servicio de estado. Al salir se descarta la posición precisa; se puede
conservar la región de referencia. Elegir un lugar cancela una petición pendiente.

El navegador sí pide mapas del área visible a OpenFreeMap y fuentes a Google
Fonts. Esos proveedores reciben sus solicitudes de red; sus políticas son
independientes del backend de BirdEx. No se implementa un geocodificador externo.

## Navegación, estado y responsive

`ExplorationStateService` conserva en memoria la ubicación mock seleccionada,
filtros y cámara (centro y zoom). Al abrir `/aves/:id?from=map`, la ficha ofrece
**Volver al mapa** y reutiliza ese estado. El catálogo conserva su navegación y
sus filtros por URL. Una recarga completa reinicia el estado del mapa.

La geolocalización tiene un tratamiento específico: al volver se recupera una
vista regional de referencia, no la posición GPS. No se añade persistencia de usuarios.

En escritorio hay mapa principal y panel lateral con scroll. Hasta 768 px el mapa
va primero y el panel inferior puede plegarse. Los gestos cooperativos permiten
recorrer la página sin capturar innecesariamente el scroll: Ctrl/⌘ con rueda para
zoom y dos dedos para mover el mapa en pantallas táctiles. Hay controles de zoom,
escala y atribución; el canvas acepta navegación por teclado.

Sin WebGL 2 o si falla el proveedor, se informa en el mapa y se mantienen búsqueda,
filtros y fichas. El fallo de fondo ofrece reintento.

## Tipografía

Los tokens de familias, pesos, tamaños y alturas de línea están centralizados en
`styles/_tokens.scss`, aplicados desde `styles.scss`. Google Fonts se carga con
`display=swap`, Outfit 500/600/700 e Inter 400/500/600; se incluye Inter 400 italic
para conservar los nombres científicos en cursiva. Hay fuentes de sistema de respaldo.

H1 utiliza Outfit 700, H2/H3 Outfit 600 y los subtítulos Outfit 500. Lectura,
controles, etiquetas y navegación utilizan Inter, con los pesos correspondientes.
Los títulos principales miden 40/30/22 px en escritorio y 32/24/20 px en móvil;
los párrafos principales, 16 px. Las tarjetas compactas del panel tienen un ajuste
específico de 20 px para sus títulos. Los textos secundarios son de 14 px y las
etiquetas de 13 px.

La paleta original no cambia. Se conserva la variante accesible del gris para
texto sobre fondos claros, porque el gris oficial sobre el fondo oficial queda
ligeramente por debajo de 4,5:1. No se usa amarillo para texto extenso.

La compilación no descarga fuentes para incrustarlas: se desactiva únicamente
la optimización de inlining de fuentes del builder Angular. Así la compilación
funciona independientemente de Google Fonts y el navegador puede utilizar los
fallbacks. No se añade configuración de hosting ni un tema oscuro.

## Validación automatizada

```bash
npm run build --prefix front
npm test --prefix front -- --watch=false
npm test --prefix back
npm run test:e2e --prefix back
```

Los tests cubren la búsqueda local, las cinco categorías, referencias geográficas,
combinación de filtros y reutilización de especies. También cubren geometrías con
huecos, errores de geolocalización, cancelación, ausencia de solicitudes automáticas,
conservación de filtros/cámara y navegación mapa–ficha–mapa. Las pruebas de componentes
no requieren GPU; el mapa tiene un estado de degradación para ese entorno.

Se verifican por separado en navegador el proveedor real, worker, atribuciones,
fuentes, permisos simulados y responsive. Las herramientas temporales de QA no
son dependencias del proyecto.

Resultados del **15 de noviembre de 2026**:

- Compilación Angular de producción correcta, sin advertencias de presupuesto.
- **57 pruebas frontend** correctas en 10 archivos, incluidas las pruebas previas.
- **5 pruebas backend** correctas: una unitaria y cuatro HTTP; backend sin cambios.
- Proveedor real, worker local, controles, búsqueda Batuco, filtros combinados y
  navegación mapa–ficha–mapa comprobados en Chromium/Brave.
- Geolocalización autorizada con coordenadas de prueba de Santiago; rechazo,
  indisponibilidad, timeout y ausencia de API simulados. Sin solicitud automática
  ni conservación de coordenadas precisas después de navegar.
- Las siete combinaciones de familia/peso/estilo de Outfit e Inter cargan.
  Al bloquear Google Fonts, las cuatro pantallas principales siguen utilizables.
- **35 combinaciones** de cinco rutas y anchos 320, 390, 768, 769, 901, 1024 y
  1440 px, sin desbordamiento horizontal. Panel móvil plegable comprobado.
- **1387 comprobaciones de texto** en navegador: mínimos observados de 4,73:1
  para texto normal y 5,49:1 para texto grande. En 24 comprobaciones de controles,
  el contraste mínimo del borde fue 4,80:1. Iconos revisados por encima de 3:1.
- Foco visible en ubicación, buscador, selector y zoom; alternativa sin WebGL
  conserva las 12 fichas. Sin errores de consola en los recorridos comprobados.
- Selección de Batuco con Tab/Enter comprobada. El aviso sin WebGL queda debajo
  de los botones y dentro del mapa incluso a 320 × 600 px. Los avisos de gestos
  y el foco de los controles usan los tokens WildDex.

Los contrastes corresponden a la interfaz HTML de BirdEx y los controles de
MapLibre; no constituyen una auditoría completa WCAG ni del texto dibujado en
el mapa por el proveedor.

## Archivos principales de esta etapa

Nuevos: `features/private/map/`, `public/data/chile-regions.geojson`, su licencia y esta guía.

Modificados: dependencias y lockfile del frontend; `angular.json` para CSS/worker e
inlining de fuentes; `app.config.ts` para HttpClient; configuración de `/mapa`;
accesos de portada/header; enlace de regreso de la ficha; estilos globales y de
componentes para tipografía; `index.html` para Google Fonts; pruebas de rutas y
documentación. Los archivos mock originales, el backend y los PNG oficiales del
logo se conservan. No se realiza commit, push ni despliegue.

Detalle de archivos existentes modificados en esta etapa:

- `README.md`, `docs/README.md`, `docs/identidad-visual.md`.
- `front/package.json`, `front/package-lock.json`, `front/angular.json`.
- `front/src/index.html`, `front/src/styles.scss`, `front/src/styles/_tokens.scss`.
- `front/src/app/app.config.ts`, `app.routes.ts`, `app.routes.spec.ts`,
  `app.html`, `app.scss` y `app.spec.ts`.
- `front/src/app/features/private/home/home-page.html` y `home-page.scss`.
- `front/src/app/features/private/catalog/components/bird-card/bird-card.scss` y
  `catalog-filters/catalog-filters.scss`.
- `front/src/app/features/private/catalog/pages/catalog-page/catalog-page.scss` y
  `bird-detail-page/bird-detail-page.ts`, `.html` y `.scss`.
- `front/src/app/shared/components/icon/icon.ts`, `bird-image/bird-image.ts` y
  `photo-credit/photo-credit.ts`.

Los cambios del menú y del footer que ya estaban sin commit al comenzar esta
etapa se respetan. No forman parte de la nueva lógica del mapa.
