# Documentación técnica de BirdEx

`front/` es una aplicación Angular standalone con Router y estilos SCSS. La etapa
2 incorpora la portada, el catálogo de 12 especies, búsqueda y filtros locales,
fichas y pantallas provisionales. La arquitectura, los datos y las limitaciones
se describen en [catalogo.md](catalogo.md); las licencias de imágenes se conservan
en [fotografias.md](fotografias.md).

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

Mapas interactivos, autenticación, avistamientos, colecciones persistentes y
configuración de hosting quedan fuera de esta etapa.
