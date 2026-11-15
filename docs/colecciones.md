# Mi BirdEx y colecciones personales — Etapa 4

## Integración posterior — Etapa 5

El álbum incluye ahora avistamientos personales y contadores. El progreso combina
los descubrimientos manuales existentes con las especies que tienen encuentros,
sin cambiar `birdex.collections.v1` ni duplicar registros manuales. La eliminación
del último encuentro permite conservar su descubrimiento o dejar la especie
pendiente; los estados manuales previos permanecen. Véase [avistamientos.md](avistamientos.md).
El alcance y las validaciones que siguen describen la implementación original de la Etapa 4.

## Alcance y uso

`/mi-birdex` es un álbum personal de las 12 especies del catálogo demostrativo.
Muestra descubiertas, pendientes y porcentaje general, tarjetas con fotografías,
filtros de estado y acceso a las fichas. No requiere iniciar el backend.

Se puede marcar o desmarcar desde el álbum y desde una ficha. El catálogo muestra
un indicador de estado. Existe un único conjunto de identificadores descubiertos:
una especie cuenta una sola vez aunque pertenezca a varias colecciones. Los
indicadores y porcentajes se actualizan inmediatamente.

Una **especie descubierta** es un estado personal. Un **avistamiento** sería un
encuentro individual con sus propios datos. Esta etapa no crea avistamientos,
observadores, fechas, fotografías nuevas ni coordenadas.

## Colecciones

- **Chile:** las especies con asociación al país en el catálogo existente.
- **16 regiones:** cada lista se deriva de `Bird.locations` y de las regiones
  proporcionadas por `CatalogService.getOptions()`.
- **Personalizadas:** nombre obligatorio de hasta 80 caracteres, descripción
  opcional de hasta 500 y selección de especies del catálogo. Pueden estar vacías.

Se pueden crear, editar, agregar o quitar especies y eliminar listas. La
eliminación requiere confirmación del navegador y conserva los descubrimientos
generales. Quitar una especie de una lista tampoco la desmarca como descubierta.

Las colecciones geográficas no se guardan ni contienen copias de las especies:
se calculan a partir del catálogo. Sus cifras representan únicamente esta
selección demostrativa, no el total real de aves de Chile o de una región. El
porcentaje se redondea al entero más cercano; una lista vacía muestra 0 %.

## Arquitectura

```text
front/src/app/features/private/collection/
├── models/collection.ts
├── services/
│   ├── collection.service.ts
│   └── collection.service.spec.ts
├── storage/
│   ├── collection-storage.ts           # Contrato asíncrono
│   ├── collection-validation.ts        # Validación y referencias al catálogo
│   ├── local-collection-storage.ts     # Adaptador de localStorage
│   └── local-collection-storage.spec.ts
├── components/
│   ├── collection-summary/             # Resumen general
│   ├── collection-progress/            # Conteos y barra accesible
│   ├── collection-card/                # Acceso y gestión de una lista
│   ├── collection-bird-card/           # Reutiliza BirdCard y la acción personal
│   ├── collection-form/                # Crear/editar en un diálogo nativo
│   ├── discovery-status/               # Indicador compartido con el catálogo
│   ├── discovery-toggle/               # Acción compartida con las fichas
│   └── storage-notice/                 # Recuperación o guardado no disponible
└── pages/collection-page/
    ├── collection-page.ts
    ├── collection-page.html
    ├── collection-page.scss
    └── collection-page.spec.ts
```

`CollectionService` obtiene especies y opciones de `CatalogService`, administra
el estado con signals y genera las vistas y sus progresos. Los componentes no
importan los mocks ni acceden directamente a `localStorage`.

El token `COLLECTION_STORAGE` proporciona un adaptador con métodos `load()` y
`save()` basados en Observables. Para usar una API posteriormente se puede
reemplazar ese proveedor sin cambiar las acciones de los componentes. Las
escrituras se procesan en orden mediante `concatMap`, mientras el estado visual
se actualiza inmediatamente. Si falla una escritura, se conserva el estado en
memoria y se informa de la falta de persistencia.

## Persistencia provisional

La clave es **`birdex.collections.v1`**. Su formato es:

```json
{
  "version": 1,
  "discoveredBirdIds": ["chucao"],
  "collections": [
    {
      "id": "identificador-generado",
      "name": "Mis favoritas",
      "description": "Una lista personal",
      "birdIds": ["chucao", "chincol"]
    }
  ]
}
```

No se almacenan objetos de especie, datos de perfil, fotografías, ubicaciones,
fechas ni estadísticas duplicadas. Los nombres y descripciones son metadatos de
las listas, introducidos por el usuario. La serialización selecciona solo los
campos permitidos.

Al recuperar se verifican versión, estructura, tipos, nombres, longitudes e
identificadores. Se eliminan duplicados y entradas estructuralmente inválidas.
Desde la etapa 6B se conservan los IDs válidos aunque una especie esté oculta,
retirada o temporalmente ausente del catálogo. La vista calcula el progreso con
las especies conocidas y añade las históricas que tengan referencias personales;
la disponibilidad actual del catálogo no provoca una reescritura de las listas.
Los datos válidos recuperables
se conservan y se guarda una versión normalizada con un aviso visible. Si el JSON
o su estructura principal no son recuperables, el álbum comienza vacío con aviso.
Un registro ausente comienza vacío sin escribir datos innecesarios.

Si el navegador bloquea la lectura, no ofrece almacenamiento o se agota la cuota,
la aplicación continúa en memoria e indica que los cambios pueden perderse. Una
escritura posterior correcta guarda el estado completo y retira ese aviso.

El almacenamiento pertenece al origen y al perfil del navegador actual. Borrar
los datos del sitio elimina el progreso. Cambiar entre `localhost` y `127.0.0.1`,
puertos o navegadores utiliza almacenes distintos. No hay cuenta, sincronización
entre dispositivos ni actualización automática entre pestañas ya abiertas; una
recarga recupera el último estado guardado. No se añade una migración a servidor.

## Navegación e integración visual

El selector permite consultar Chile, cada región y las listas personalizadas.
Los filtros **Todas / Descubiertas / Pendientes** se conservan en la URL mediante
`collection` y `status`. Las fichas abiertas desde el álbum ofrecen **Volver a
Mi BirdEx**, recuperando esa selección. Las entradas desconocidas de la URL usan
Chile y el filtro Todas como respaldo.

Las tarjetas del catálogo reutilizan `DiscoveryStatus`; la ficha y el álbum
comparten `DiscoveryToggle`. Se conservan la búsqueda, los filtros y los regresos
al catálogo y al mapa. No se modifica el código de `features/private/map/`.

Se mantienen los tokens WildDex, Outfit e Inter. Los estados descubiertos usan
verde y texto identificable; las acciones principales, petróleo; los porcentajes,
un detalle amarillo con texto oscuro. Las tarjetas de especies existentes se
reutilizan. El formulario utiliza un diálogo nativo, etiquetas, controles de
teclado y cierre con Escape. Las regiones se pueden desplegar para evitar una
pantalla inicial excesivamente larga.

## Validación

```bash
npm run build --prefix front
npm test --prefix front -- --watch=false
```

Las pruebas de esta etapa cubren conteo único, marcar/desmarcar, progreso por
región, listas superpuestas, creación/edición, cambios de especies, eliminación,
persistencia, estructura inválida, referencias inexistentes, almacenamiento no
disponible, errores/cuota y escrituras asíncronas ordenadas. Los recorridos de
componentes comprueban formularios, confirmación, filtros, indicadores compartidos
y regreso desde una ficha. No se añaden dependencias al proyecto.

Resultados del **15 de noviembre de 2026**:

- Compilación de producción correcta, sin advertencias de presupuesto.
- **86 pruebas frontend aprobadas** en 13 archivos, incluidas las pruebas previas
  y 29 pruebas nuevas de esta etapa.
- **5 pruebas backend aprobadas**: una unitaria y cuatro HTTP, sin cambios en su código.
- Recorrido en Chromium/Brave: marcar/desmarcar, persistencia tras recargar,
  filtros, indicadores catálogo–ficha–álbum, progreso regional y listas superpuestas.
- Creación, edición de nombre/descripción, cambios de especies, listas vacías y
  eliminación con cancelación/confirmación, conservando los descubrimientos.
- Recuperación de JSON corrupto y datos parcialmente válidos; descarte de
  duplicados, IDs inexistentes y campos ajenos. Almacenamiento bloqueado y cuota
  agotada simulados, con estado en memoria y aviso visible.
- Regresión del mapa: selección de Batuco, filtros de especie/hábitat y regreso
  desde una ficha conservados.
- **35 combinaciones responsive** en anchos 320, 390, 768, 769, 901, 1024 y
  1440 px; además, el diálogo se revisó en los siete anchos. Sin desbordamientos.
- **3374 comprobaciones de texto**: contraste mínimo observado 4,73:1 para texto
  normal y 5,49:1 para texto grande. En 27 comprobaciones de controles, el borde
  alcanzó al menos 4,80:1. Iconos y barra de progreso superaron 3:1.
- Foco visible en campos, checkboxes, selector, filtros y acciones. El formulario
  rechaza nombres de solo espacios, anuncia el error y enfoca el campo. Escape
  cierra el diálogo y devuelve el foco. Respaldo sin Google Fonts comprobado.
- Sin errores de consola en los recorridos de navegador. No se realizaron
  solicitudes al backend desde la funcionalidad de colecciones.

Los contrastes corresponden a los elementos y estados revisados; no constituyen
una auditoría completa de todos los criterios WCAG. Las herramientas temporales
de navegador y sus capturas permanecen fuera del repositorio.

## Archivos existentes modificados

- `front/src/app/app.routes.ts`: sustituye la pantalla provisional de `/mi-birdex`.
- `front/src/app/app.routes.spec.ts`: verifica el álbum en la ruta existente.
- `front/src/app/app.html`: retira la etiqueta provisional de Mi BirdEx.
- `front/src/app/features/private/home/home-page.html`: actualiza el acceso al álbum.
- `front/src/app/features/private/catalog/components/bird-card/bird-card.ts` y `.html`:
  indicador de descubrimiento.
- `front/src/app/features/private/catalog/pages/bird-detail-page/bird-detail-page.ts`,
  `.html` y `.scss`: acción personal, aviso de almacenamiento y regreso al álbum.
- `front/src/app/shared/components/icon/icon.ts`: icono de confirmación.
- `README.md` y `docs/README.md`: documentación de esta etapa.

Nuevos: `features/private/collection/` y esta guía. Backend, mocks originales, mapa,
tipografía, paleta, logos, manifiestos de dependencias y configuración de hosting
se conservan. No se realizan commit, push ni funcionalidades de la Etapa 5.
