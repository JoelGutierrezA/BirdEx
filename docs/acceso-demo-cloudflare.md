# Autenticación híbrida y demos en Cloudflare Pages

Actualizado el 2026-11-22. Los cambios están implementados y verificados localmente; no se desplegaron automáticamente.

## Configuración de frontend

Los controles de autenticación real y demo son independientes. Para ofrecer los tres accesos en el mismo sitio:

```dotenv
APP_MODE=real
REAL_AUTH_ENABLED=true
DEMO_ACCESS_ENABLED=true
```

Completar también `API_BASE_URL` (API NestJS HTTPS con `/api`), `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (solo clave pública `sb_publishable_`) y `AUTH_REDIRECT_ORIGIN` (origen HTTPS exacto del sitio). `APP_MODE` conserva compatibilidad: si se omite `REAL_AUTH_ENABLED`, se habilita Auth real cuando `APP_MODE=real`. `DEMO_ACCESS_ENABLED=true` funciona con ambos valores de `APP_MODE`; `false` deshabilita ambos accesos demo. No se incorporan secretos al bundle.

Para publicar únicamente demos, usar `APP_MODE=demo`, `REAL_AUTH_ENABLED=false` y `DEMO_ACCESS_ENABLED=true`. En desarrollo también se respeta `DEMO_ACCESS_ENABLED`; en producción siempre requieren habilitación explícita.

En Cloudflare Pages: raíz `front`, build `npm run build`, salida `dist/birdex/browser` y Node 24 compatible con `package.json`. Configurar las variables por entorno y generar un despliegue nuevo; no basta con cambiar variables sin recompilar. La salida conserva el fallback SPA para acceder por URL directa. No se cambió la configuración remota ni se hizo commit o push.

## Sesiones y navegación

| Tipo            | Entrada                                   | Identidad y datos                                                       |
| --------------- | ----------------------------------------- | ----------------------------------------------------------------------- |
| `real`          | Correo y contraseña, botón Iniciar sesión | Supabase persistente; identidad y rol comprobados por NestJS/PostgreSQL |
| `demo-observer` | Entrar a BirdEx                           | Explorador ficticio y datos locales; destino `/home`                    |
| `demo-admin`    | Ver administración (demo)                 | Usuarios y operaciones ficticios/locales; destino `/admin/dashboard`    |

Los enlaces de confirmación y recuperación seleccionan el flujo real. El registro envía las versiones y hashes legales que la persona confirmó; NestJS crea usuario, perfil privado, preferencias y evidencias después de verificar el correo. El rol público es siempre `usuario`. Los cambios de sesión no atribuyen registros locales a una cuenta real.

La selección demo se recuerda por pestaña. Seleccionarla bloquea las solicitudes privadas y administrativas antes del transporte, incluso si había una cuenta Supabase guardada. Los eventos de renovación de Supabase no sustituyen una demo activa. El cierre de demo conserva los datos locales y no cierra la sesión persistida de Supabase; el cierre real revoca la sesión en NestJS y cierra el SDK. El rol demo nunca se usa como autorización de servidor.

La administración demo reutiliza las cinco páginas, el sidebar, logo, iconos y menú móvil existentes:

- `/admin/dashboard`.
- `/admin/aves`, `/admin/aves/nueva`, `/admin/aves/:id` y `/admin/aves/:id/editar`.
- `/admin/usuarios` y `/admin/usuarios/:id`, con formularios de creación y edición existentes.
- `/admin/avistamientos`.
- `/admin/ubicaciones`.

Los invitados deben elegir acceso; un observador demo no puede abrir rutas administrativas. Los enlaces directos administrativos se conservan al pasar por el login. La [etapa 11](catalogo.md) incorpora el Catálogo de aves al administrador real, junto con Usuarios; las otras secciones siguen siendo locales. El CRUD real de usuarios conserva listado, filtros, paginación, detalle, edición, estado, eliminación pendiente e invitaciones. La fuente de datos se selecciona por la sesión activa en cada operación; no hay fallback de errores reales a datos ficticios.

## Registro real e invitaciones pendientes

Ver [estado y configuración del registro real](registro-real-preparado.md). El 2026-11-22 se comprobó en modo de solo lectura que las altas del proveedor siguen cerradas y ambos documentos legales siguen como borradores. No se enviaron correos ni se crearon cuentas.

Además de publicar los documentos definitivos y abrir las altas en Supabase, completar y comprobar SMTP, remitente/dominio, Site URL, Redirect URLs y CORS. En NestJS configurar `AUTH_REGISTRATION_ENABLED=true`, `AUTH_SMTP_VERIFIED=true` y `AUTH_REDIRECT_ORIGIN` con el mismo origen del frontend. No activar las verificaciones declaradas antes de realizar las comprobaciones externas.

Para invitaciones reales, configurar exclusivamente en NestJS `SUPABASE_SECRET_KEY`, `ADMIN_INVITES_ENABLED=true` y `ADMIN_INVITE_REDIRECT_URL`; verificar también que `ADMIN_DATABASE_SIGNING_KEY` coincida con la clave privada ya aprovisionada en PostgreSQL. El backend conserva todos sus guards y las autorizaciones firmadas por operación. No se cambiaron secretos, datos ni migraciones.

## Validación

Se probaron rutas de producción, ambos botones demo, los cinco enlaces de ambos sidebars, enlaces directos de detalle/creación/edición, CRUD local sin llamadas administrativas, restauración por pestaña, cambio entre sesiones, bloqueo del transporte privado y permisos reales verificados por el backend. SDK y HTTP se simulan en las suites: eso no certifica una entrega SMTP ni un alta real.

La revisión visual usó un build de producción híbrido aislado con claves públicas ficticias y un API local que rechaza operaciones reales: login con credenciales y ambos botones demo, dashboard de escritorio, Usuarios y menú móvil a 393 × 852 con las cinco secciones. No se modificaron cuentas o registros de usuarios durante esa revisión.

Comandos con Node 24:

```sh
# front/
npm test -- --watch=false
npm run test:config
npm run build
npm run verify:build
# back/
npm test
npm run test:e2e
npm run build
npm run lint
```

Resultados finales: **466 pruebas Angular, 223 backend, 16 HTTP y 9 de configuración: 714 correctas**. Builds Angular/NestJS y lint backend correctos. El build Angular conserva un aviso por tamaño inicial (613,93 kB frente a 500 kB), sin superar el límite de error de 1 MB. Se verificaron los 26 recursos públicos y la salida SPA.

La prueba del dominio publicado y la verificación de alta real/confirmación por correo quedan pendientes de configurar los servicios y desplegar el código. No se utilizó Docker.
