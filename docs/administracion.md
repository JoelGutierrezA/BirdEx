# Panel administrativo — Etapa 6B

El panel permite gestionar una demostración local de BirdEx. No constituye
autenticación ni autorización real: los guards solo ordenan la navegación.
Una futura API deberá comprobar identidad y permisos en el servidor. No se
modifican NestJS, dependencias, mocks originales, iconos ni logotipo.

## Acceso, rutas y navegación

Desde `/login`, **Acceder como administrador (demo)** abre el dashboard. El estado
usa la clave existente `birdex.demo-session.v1` en `sessionStorage`: `active` sigue
representando al observador y `admin` distingue al administrador. Sin acceso al
almacén, la sesión funciona en memoria con el aviso existente. No hay credenciales,
cookies, JWT ni contraseñas estáticas.

| Ruta                     | Función                                |
| ------------------------ | -------------------------------------- |
| `/admin`                 | Redirección a `/admin/dashboard`       |
| `/admin/dashboard`       | Indicadores y accesos rápidos          |
| `/admin/aves`            | Catálogo, búsqueda, filtros y acciones |
| `/admin/aves/nueva`      | Crear especie                          |
| `/admin/aves/:id`        | Detalle administrativo                 |
| `/admin/aves/:id/editar` | Editar especie                         |
| `/admin/usuarios`        | Lista de usuarios ficticios            |
| `/admin/usuarios/:id`    | Detalle del usuario ficticio           |
| `/admin/avistamientos`   | Revisiones simuladas                   |
| `/admin/ubicaciones`     | Lugares y mapa                         |

El acceso directo sin sesión conserva el destino interno para entrar en el modo
correspondiente. Una sesión de observador que visita `/admin` vuelve a Home; una
sesión administrativa que visita contenido personal vuelve al dashboard.
La raíz y el login también redirigen al inicio del modo activo.

El layout administrativo tiene sidebar desde 1024 px y un menú lateral móvil
mediante `dialog`. Incluye cierre con Escape, recorrido del foco dentro del menú,
restauración del foco al botón de apertura y salto al contenido. **Volver a BirdEx**
activa el modo observador y abre Home. **Cerrar sesión demo** elimina únicamente
la sesión y lleva al login. El layout y la barra móvil de cinco botones del
observador mantienen su comportamiento y apariencia.

## Dashboard y datos de demostración

Los indicadores se calculan desde los servicios, sin números decorativos:

| Indicador inicial         | Origen                                                 |
| ------------------------- | ------------------------------------------------------ |
| 12 especies visibles      | Catálogo efectivo, actualizado con los cambios locales |
| 3 usuarios ficticios      | `admin-demo.mock.ts`                                   |
| 4 avistamientos simulados | `admin-demo.mock.ts`, separados del historial personal |
| 29 ubicaciones            | `ExplorationService` y datos existentes                |
| 2 revisiones pendientes   | Estado actual de los avistamientos simulados           |

La lista y el detalle de usuarios muestran nombre, ID, estado, rol, especies
descubiertas y cantidad de registros simulados. Los contadores se derivan de sus
referencias mock; no representan a las personas que usan este navegador. La
gestión real de cuentas y permisos se identifica como futura y no disponible.

Las revisiones admiten pendiente, aprobado y rechazado. Solo cambian copias en
memoria de los cuatro registros administrativos; actualizan el dashboard y se
reinician al recargar. No publican datos ni consultan o modifican avistamientos
personales. Las fotografías mostradas son referencias estáticas con sus créditos.

Ubicaciones reutiliza los 29 lugares originales con búsqueda, filtros por región
y tipo, coordenadas y selección en `MapCanvas`. Su estado de selección pertenece
al panel y no cambia la exploración personal. No solicita GPS ni modifica el
proveedor, geometrías, datos o implementación del mapa. Agregar, editar y desactivar
ubicaciones se presentan como acciones futuras, sin persistencia.

## Catálogo efectivo y persistencia

`CatalogStore` combina las 12 especies originales con una capa de cambios local.
`AdminCatalogService` expone consultas mediante señales y comandos asíncronos;
`CatalogService` conserva las consultas públicas mediante Observables. Los
componentes públicos no importan datos administrativos ni leen `localStorage`.
El adaptador de almacenamiento está separado de los servicios para una futura
integración con API; esa integración aún requiere implementar el transporte y
las validaciones del servidor.

Solo se utiliza la clave **`birdex.admin-catalog.v1`**, con esta estructura:

```text
{ version: 1, changes: [{ bird, visible, deleted }] }
```

El documento admite hasta 500 modificaciones y 2 MiB. Contiene metadatos de especie
y referencias a imágenes estáticas; no guarda archivos, fotografías personales
ni coordenadas nuevas. Los indicadores `original` se derivan de los IDs del catálogo
base, no se confían al documento guardado.

El formulario compartido permite nombre común, científico, familia, descripción,
hábitats, regiones chilenas y una referencia visual existente o imagen de respaldo.
Valida campos obligatorios, límites, identificadores, regiones, hábitats y referencias
de imagen conocidas. No acepta URLs arbitrarias ni incorpora cargas de fotografías.
Los recursos reutilizados mantienen sus créditos y licencias.

Los IDs son únicos, estables y no editables tras crear la especie. Los IDs retirados
quedan reservados para evitar que un nuevo registro herede avistamientos antiguos.
Las 12 especies base pueden editarse u ocultarse, pero no eliminarse. La eliminación
de una especie nueva requiere confirmación y constituye una baja del catálogo:
conserva su ficha y su ID con `deleted: true` y `visible: false` para el historial.
La especie deja de aparecer en la lista administrativa y la búsqueda pública.

Una escritura se valida y persiste **antes** de publicar el cambio a las vistas.
Si se agota la cuota o se bloquea la escritura, se informa del error y se conserva
el estado anterior; el formulario mantiene los datos introducidos. Se compara el
documento leído antes de guardar para detectar cambios de otra pestaña. El editor
también comprueba que los campos de la especie no hayan cambiado desde su apertura.
El evento `storage` actualiza las consultas cuando otra pestaña modifica esta clave.

Al recuperar se verifica versión, estructura, IDs únicos, tipos, referencias
geográficas y fotografías conocidas. Un documento corrupto o una lectura bloqueada
no se sobrescriben automáticamente: se muestra un aviso y se bloquean los comandos
hasta una lectura válida. Se conserva el último catálogo validado en memoria o,
si es la primera carga, el catálogo base. **Reintentar lectura** permite recuperar
los cambios si se restablece el acceso o se corrige el documento. No hay un borrado
automático ni una recuperación garantizada del contenido dañado.

## Integración e integridad de datos personales

- Búsqueda, familias disponibles y catálogo público consultan especies visibles.
  Las actualizaciones, altas y cambios de visibilidad se reflejan reactivamente.
- `findById()` y `allBirds()` mantienen las fichas históricas. Una ficha retirada
  muestra un aviso, conserva descubrimiento e historial y oculta la acción de
  registrar un encuentro nuevo.
- Mi BirdEx muestra especies activas y las ocultas o retiradas que estén referidas
  por descubrimientos, listas o avistamientos personales. Los IDs válidos ausentes
  del catálogo no se eliminan del almacenamiento; los cálculos visuales solo usan
  las especies conocidas. Desaparece la reconciliación que antes descartaba IDs
  solo por no figurar en el catálogo disponible.
- El registro nuevo ofrece especies visibles. Editar un avistamiento histórico
  sigue ofreciendo su especie aunque esté retirada; los nombres usan el mismo
  catálogo central.
- No se modifican formatos ni adaptadores de colecciones, avistamientos,
  preferencias o fotografías. No se cambia el esquema de IndexedDB ni se eliminan
  archivos personales. El panel no utiliza `localStorage.clear()`.
- Salir del panel no elimina cambios administrativos ni datos personales. El
  borrado personal de Configuración tampoco elimina esta capa administrativa.

## Archivos creados y modificados

Los nuevos archivos administrativos se agrupan en:

```text
front/src/app/features/private/admin/
├── admin.routes.ts                 # Rutas diferidas
├── admin.routes.spec.ts            # Acceso, modos y navegación
├── admin-page.scss                 # Estilos comunes limitados al layout admin
├── models/admin-demo.ts
├── data/admin-demo.mock.ts
├── services/
│   ├── admin-catalog.service.ts/spec.ts
│   └── admin-demo.service.ts/spec.ts
├── components/
│   ├── bird-form/admin-bird-form.ts/html
│   └── confirm-action/admin-confirm.ts
└── pages/
    ├── dashboard/admin-dashboard.ts
    ├── birds/admin-birds.ts/html
    ├── birds/admin-bird-editor.ts
    ├── birds/admin-bird-detail.ts
    ├── users/admin-users.ts/html
    ├── sightings/admin-sightings.ts/html
    └── locations/admin-locations.ts/html
```

Desde la etapa 6D, `admin-layout.ts/html/scss` y `admin-navigation.ts` están en
`layouts/admin-layout/`. En `shared/catalog/` se encuentran `models/catalog-overlay.ts`,
`storage/catalog-storage.ts`, `storage/local-catalog-storage.ts` y
`services/catalog-store.ts`. El aviso permanece en
`features/private/catalog/components/catalog-notice/catalog-notice.ts`.

Los archivos existentes modificados para integrar esta etapa son:

| Grupo                 | Archivos y motivo                                                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Enrutamiento y acceso | `app.routes.ts`, `demo-session.service.ts`, su prueba y `demo-session.guards.ts`; modos y acceso administrativo                             |
| Login                 | `login-page.ts/html/scss`; botón secundario y redirección según modo                                                                        |
| Catálogo              | `catalog.service.ts`, `bird-detail-page.ts/html`; consultas reactivas e historial de especies retiradas                                     |
| Colecciones           | `collection.service.ts` y su prueba; catálogo dinámico y conservación de referencias                                                        |
| Avistamientos         | `sightings.service.ts`, `sighting-editor-page.ts/html`, `sighting-summary.ts`; selección visible para registros nuevos e historial completo |
| Layout normal         | `internal-layout.ts/html`; aviso de recuperación del catálogo sin cambiar su navegación                                                     |
| Estilos globales      | `styles.scss`; importa los estilos administrativos limitados a `app-admin-layout`                                                           |
| Documentación         | `README.md`, `docs/README.md`, `docs/catalogo.md`, `docs/colecciones.md` y este documento                                                   |

Se preservan los ajustes previos del usuario en Configuración, icono de salida y
sidebar plegable. El backend, mapas y mocks originales, barra móvil normal,
iconos, fotografías estáticas, logotipo, paquetes y lockfiles no reciben cambios
por esta etapa.

## Validación

Ejecutar desde la raíz con las dependencias existentes:

```bash
npm run build --prefix front
npm test --prefix front -- --watch=false
```

La compilación de producción pasa sin advertencias. La suite completa pasa
**235 pruebas en 29 archivos**. Incluye CRUD, IDs originales y reservados,
visibilidad, bajas históricas, integración con las consultas públicas, recarga,
validación del documento, almacenamiento bloqueado/corrupto/lleno, conflictos
entre pestañas y formularios, usuarios y revisiones simuladas, sesión y rutas.

Se realizaron pruebas nativas con Playwright y Brave/Chromium sobre el build de
producción, con contextos aislados de los datos del usuario:

- Acceso directo, login, guardas por modo, enlaces activos, volver a BirdEx y salir.
- Alta, edición, ocultación, baja confirmada, cancelación y recarga; filtros y
  ficha pública, Mi BirdEx e historial mantienen los cambios y sus referencias.
- Comparación exacta de los metadatos personales y del contenido SHA-256 de fotos
  de prueba en IndexedDB antes y después de operaciones administrativas. También
  se conservan las referencias de una especie nueva tras retirarla.
- Lecturas corruptas/bloqueadas, cuota de escritura, ID duplicado y recuperación
  con reintento, sin borrar datos personales ni claves ajenas.
- Usuarios, selección de estados de revisión, contador pendiente y filtros de
  ubicaciones con selección y coordenadas en el mapa.
- **72 combinaciones responsive**: nueve pantallas en 320, 375, 390, 430, 768,
  1023, 1024 y 1440 px; sin desbordamiento horizontal y con layouts separados.
- **38 vistas de accesibilidad**: contraste de textos y controles administrativos,
  foco visible, salto al contenido, diálogos con Tab/Shift+Tab/Escape y restauración
  del foco, incluso sin Google Fonts. No se registraron errores de consola.

Los guiones y capturas de navegador son artefactos temporales fuera del repositorio;
no se añaden dependencias ni configuraciones de pruebas de navegador al proyecto.
Se revisan además el diff, ausencia de secretos y hashes de los recursos protegidos.

## Limitaciones y pendientes

- Todo funciona en el navegador y origen actual. No hay persistencia en servidor,
  permisos reales, cuentas administrables, publicaciones ni sincronización entre
  dispositivos. La capa administrativa puede inspeccionarse o alterarse localmente.
- Los cambios de revisión son volátiles. Las referencias visuales reutilizan
  imágenes existentes; no se implementa un gestor de archivos.
- Una baja conserva metadatos históricos y cuenta para el límite del documento;
  no existe purga ni reutilización de IDs retirados.
- No se implementa edición de ubicaciones ni gestión real de cuentas. Las acciones
  futuras se identifican como no disponibles.
- Los ensayos de navegador corresponden a Brave/Chromium local. No sustituyen una
  comprobación en dispositivos físicos, Safari o Firefox ni certifican conformidad
  completa con WCAG.
- No se crean configuraciones de hosting, Docker, CI/CD ni backend. No se realizan
  commit, push o despliegue, ni se inicia una etapa posterior.
