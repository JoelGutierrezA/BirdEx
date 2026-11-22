# Documentación técnica de BirdEx

La [etapa 11 del catálogo](catalogo.md) incorpora la persistencia editorial real, API NestJS y administración desde las pantallas existentes. Su migración y la carga idempotente de 12 especies están preparadas para revisión y no se aplicaron en Supabase; la demo local se conserva por separado.

`front/` es una aplicación Angular standalone con Router y estilos SCSS. Incluye
acceso demo, Home, perfil local, catálogo de 12 especies, búsqueda y filtros, fichas y exploración
geográfica con MapLibre. La arquitectura y los datos del catálogo se describen
en [catalogo.md](catalogo.md); las licencias de imágenes se conservan en
[fotografias.md](fotografias.md).

La etapa 3 incorpora `/mapa`, 29 ubicaciones de referencia, geolocalización
opcional, filtros y navegación a fichas conservando el estado en memoria.
[mapa.md](mapa.md) detalla los servicios, límites geográficos, condiciones de
OpenFreeMap y validaciones. Los tokens WildDex y el sistema global Outfit + Inter
se documentan en [identidad-visual.md](identidad-visual.md).

La etapa 4 incorpora `/mi-birdex`, descubrimientos personales, colecciones de
Chile y sus 16 regiones, y listas personalizadas. La arquitectura, la persistencia
provisional en `localStorage` y sus validaciones se describen en
[colecciones.md](colecciones.md).

La etapa 5 añade avistamientos personales, historial y edición, con fotos en
IndexedDB y metadatos en una clave independiente de `localStorage`. Reutiliza
catálogo, colecciones, mapa y geolocalización. Su arquitectura, rutas, recuperación
y límites se documentan en [avistamientos.md](avistamientos.md).

La etapa 6 incorpora `/login`, `/home` y `/perfil`, una sesión demo independiente
de los datos personales y un layout compartido con cinco secciones. El menú es
lateral desde 1024 px e inferior en pantallas menores. No autentica usuarios ni
modifica los formatos de colecciones, avistamientos o fotos. Su arquitectura,
inventario y validaciones están en [acceso-demo.md](acceso-demo.md).

La etapa 6C añade `/configuracion`, accesible desde el sidebar y Mi Perfil, sin
agregar botones móviles. Incluye región predeterminada, apartados informativos
de cuenta/privacidad/notificaciones y eliminación confirmada de datos personales
locales. [configuracion.md](configuracion.md) describe prioridades del mapa,
almacenes afectados, resultados parciales, archivos y validaciones.

La etapa 6B añade `/admin`, con un layout independiente, dashboard y gestión local
del catálogo. Incluye usuarios ficticios, revisión de avistamientos simulados y
consulta de las 29 ubicaciones existentes. La capa administrativa conserva IDs,
descubrimientos y referencias históricas, sin tocar fotografías ni el backend.
[administracion.md](administracion.md) documenta las rutas, archivos, almacenamiento,
integración con los servicios existentes, validaciones y límites de la demo.

La etapa 6D organiza las páginas en `features/public/` y `features/private/`, con
layouts independientes y servicios globales en `shared/`. Añade `/registro` con
validación local y navegación al login, sin crear cuentas ni guardar o enviar
contraseñas. [paginas-publicas-privadas.md](paginas-publicas-privadas.md) detalla la
estructura actual, los traslados, las rutas conservadas y sus verificaciones.

`back/` conserva la arquitectura modular de NestJS: `AppModule` registra el
controlador y el servicio. `AppController` expone `GET /api/health`, cuyo servicio
devuelve `{"status":"ok"}`. La respuesta indica disponibilidad del proceso HTTP.

`configureApp`, en `back/src/app.config.ts`, concentra el prefijo `/api` y los
orígenes CORS de desarrollo. Se aplica tanto en el arranque como en las pruebas
HTTP para validar la misma configuración. El puerto predeterminado es 3000;
`PORT` permite sobrescribirlo sin introducir archivos de entorno.

El backend utiliza módulos ESM; las importaciones relativas de TypeScript llevan
extensión `.js` para que el código compilado pueda ejecutarse con Node.js.

Cada aplicación mantiene sus propias dependencias y lockfile. Los comandos de
instalación, desarrollo y validación se documentan en el [README principal](../README.md).

Autenticación, avistamientos comunitarios, persistencia en servidor y
configuración de hosting quedan fuera de esta etapa.
