# Base técnica — Etapa 1

`front/` es una aplicación Angular standalone con Router configurado y una tabla
de rutas vacía. La pantalla raíz muestra “BirdEx”; utiliza el viewport del
dispositivo, una tipografía adaptable y estilos SCSS básicos.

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

Las funcionalidades de negocio y la configuración de hosting quedan fuera de
esta etapa.
