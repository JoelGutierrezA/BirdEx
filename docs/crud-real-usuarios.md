# Administración real de usuarios

**Estado actualizado:** `AdminUsers1795219200000` ya fue aplicada con autorización explícita mediante TypeORM en Supabase BirdEx, PostgreSQL 17.12. Registro único, funciones, permisos y restricciones verificados; tablas funcionales conservadas. La clave sigue sin aprovisionar y las operaciones reales permanecen bloqueadas. El resto del documento conserva el detalle y los pendientes de las entregas previas; consultar el estado vigente en [la revisión de seguridad](correccion-seguridad-admin-users.md).

**Revisión actual:** [corrección de identidad administrativa y versiones legales](correccion-seguridad-admin-users.md). Sustituye el mecanismo anterior basado en contexto GUC, añade autorización firmada por operación y detalla sus pruebas PostgreSQL en memoria y la configuración adicional pendiente.

Implementación Angular/NestJS preparada para gestionar cuentas reales. **Todavía no está habilitada en Supabase ni desplegada.** La revisión automática de aprobación rechazó aplicar la migración nueva por incorporar funciones y permisos administrativos persistentes sin confirmación específica. No se intentó eludir ese rechazo.

## Alcance y archivos

- `back/src/domain/admin-users.controller.ts`, `admin-users.service.ts`, `admin-users.dto.ts`: endpoints, validación y coordinación de PostgreSQL/Auth, dentro del `UsersModule` existente.
- `back/src/domain/supabase-admin.service.ts`: cliente REST administrativo exclusivo del servidor; no agrega dependencias.
- `back/src/database/migrations/1795219200000-admin-users.ts`: migración nueva y registrada en la configuración de TypeORM. No modifica migraciones anteriores.
- `back/src/auth/identity.service.ts`, `jwt-verifier.ts`, `auth.module.ts`: reutilización de identidad, rechazo de tokens anteriores a una suspensión y exportación del verificador para los guards del módulo de usuarios.
- `front/src/app/features/private/admin/pages/users/`: separa el componente demo existente del componente real, conserva tabla, tarjetas y estilos administrativos; añade formularios, filtros, detalle y confirmaciones.
- `front/src/app/features/private/admin/services/admin-users.service.ts`: transporte administrativo a través del token real existente.
- `front/src/app/shared/auth/auth.service.ts`: petición administrativa autenticada separada y contraseña opcional definida por la persona invitada al completar su registro.
- `front/src/app/features/public/auth-callback/auth-callback-page.ts`: permite a la persona invitada definir su contraseña, sin pasar por el administrador ni por NestJS.
- Layout/rutas administrativas y confirmación compartida: reutilizan sidebar, diálogo, foco y diseño responsive. Las otras secciones administrativas permanecen demo; en modo real se dirigen a Usuarios hasta contar con sus integraciones.
- Pruebas de backend/HTTP/frontend junto a los componentes correspondientes y `back/test/admin-users.e2e-spec.ts`.

## Endpoints

Todos exigen `AuthGuard` y `AdministratorGuard`: JWT verificado y cuenta administradora **activa en PostgreSQL**. No se utilizan roles enviados desde Angular, `sessionStorage` o metadatos del usuario para autorizar.

| Método | Ruta | Resultado |
| --- | --- | --- |
| GET | `/api/admin/users?q=&status=&role=&page=1&limit=10` | Lista paginada, orden por creación descendente e identificador; límite máximo 50 |
| GET | `/api/admin/users/:id` | Detalle sin correo, contraseña, tokens ni datos personales adicionales |
| POST | `/api/admin/users` | Invitación Auth y alta de usuario, perfil privado y preferencias |
| PATCH | `/api/admin/users/:id` | Actualiza username, publicName y role |
| PATCH | `/api/admin/users/:id/status` | Activa o suspende y coordina el bloqueo en Auth |
| DELETE | `/api/admin/users/:id` | Bloqueo y estado **deleting**, eliminación pendiente |

Creación: `{ username, publicName, email, role, status }`. Edición: `{ username, publicName, role }`. Estado: `{ status }`.

Roles permitidos: `usuario`, `administrador`. Estados de entrada: `active`, `suspended`. El listado incluye también `pending_legal`, `deleting` y `deleted`. Los nombres de usuario permiten 3–40 letras, números o guion bajo, con unicidad sin distinguir mayúsculas. Nombre público obligatorio, máximo 100 caracteres. Se rechazan campos inesperados y filtros inválidos. Todas las consultas utilizan parámetros.

Una invitación inicialmente habilitada queda en `pending_legal` hasta que la propia persona confirme las versiones legales vigentes. El administrador no acepta documentos en su nombre. Una cuenta suspendida puede habilitarse para completar ese paso; no se fabrican eventos legales. La persona puede definir su contraseña en `/auth/callback`, directamente con Supabase Auth.

## Migración pendiente de aprobación

La nueva migración crea:

- `audit.user_actions`: historial de acciones y fallos del proveedor; sin claves, tokens, contraseñas ni correos. El runtime no tiene permisos directos de escritura o borrado sobre la auditoría.
- `private.user_access_cutoffs`: corte temporal de acceso tras suspensión/eliminación pendiente. El runtime no obtiene acceso directo al esquema privado.
- `app.session_cutoff_revoked(bigint)`: devuelve únicamente si el token de la identidad actual es anterior al corte.
- `app.admin_users(text, uuid, text, text, text)`: operaciones limitadas con `SECURITY DEFINER`, `search_path=pg_catalog`, autorización firmada y verificación de administrador activo en cada llamada. El GUC no autoriza operaciones administrativas.
- `private.admin_request_key` y helper HMAC privado: clave independiente e inaccesible para runtime, con aprovisionamiento explícito posterior a la aprobación. Sin clave las operaciones fallan cerradas.
- Políticas del propietario técnico `birdex_migrator` en usuarios, perfiles, preferencias y eventos legales para ejecutar estas funciones bajo FORCE RLS. No amplía los permisos directos del runtime sobre otras cuentas.

Las funciones no se conceden a `PUBLIC`, `anon` ni `authenticated`. No se abren tablas a la Data API. El runtime conserva la separación respecto del migrador; no recibe DDL, actualización directa de roles ni acceso a `auth` o `storage`.

Un bloqueo transaccional de PostgreSQL serializa los cambios administrativos y protege la última cuenta administradora activa frente a modificaciones concurrentes. Se impide suspender o eliminar la propia cuenta. Una cuenta en eliminación no puede editarse ni reactivarse.

Tras la aprobación, verificar el destino BirdEx y ejecutar **una sola vez con TypeORM** la migración pendiente mediante el mecanismo existente de release, con `MIGRATION_DATABASE_URL` de `birdex_migrator`, autorización explícita de escritura y fingerprint revisado. Consultar primero `npm run db:migration:show` y después de aplicar comprobar el historial `audit.birdex_migrations`, funciones, ACL y rechazo de un contexto sin administrador. No usar las credenciales migradoras en Render runtime y no ejecutar migraciones al iniciar NestJS.

**Orden de despliegue:** aplicar y verificar la migración aprobada antes de desplegar este backend. El nuevo control de sesiones depende de la función creada por ella. No se habilita `synchronize` ni la ejecución automática de migraciones.

SQL para revisión: [`sql/admin-users-review.sql`](sql/admin-users-review.sql). Es la salida de la migración nueva; no sustituye su registro mediante TypeORM.

## Eliminación e integridad

DELETE no elimina físicamente la identidad ni utiliza cascadas. Cambia el estado a `deleting`, impide las APIs autorizadas, registra el corte de acceso e intenta bloquear Auth. Devuelve explícitamente `deletion: pending` solamente cuando esa operación se completó.

Se conservan perfil, preferencias, eventos legales, referencias del catálogo y auditoría. En el esquema consultado aún no hay tablas funcionales de avistamientos, colecciones o fotografías que limpiar. No se modifican las estructuras internas de Auth ni Storage. La eliminación definitiva de identidad debe coordinarse posteriormente con la limpieza explícita de dependencias y una política de conservación aprobada; no se implementa un proceso de purga automático ni se promete su ejecución.

Si falla Auth después de suspender o marcar eliminación, PostgreSQL **mantiene el bloqueo** y la API devuelve error, no éxito. La operación puede reintentarse; la eliminación pendiente es idempotente. Si falla la creación después de enviar la invitación, se intenta bloquear la identidad y se informa que requiere conciliación; no se borra una identidad ante un commit ambiguo. Revisar Auth y PostgreSQL antes de reenviar una invitación, y no asumir atomicidad entre ambos servicios.

## Configuración externa necesaria

En **Render**, conservar las variables runtime, TLS y CORS existentes y agregar exclusivamente al backend:

```dotenv
SUPABASE_SECRET_KEY=valor_secreto_del_proyecto
ADMIN_DATABASE_SIGNING_KEY=clave_aleatoria_independiente_de_64_hex
ADMIN_INVITES_ENABLED=true
ADMIN_INVITE_REDIRECT_URL=https://birdex-c2n.pages.dev/auth/callback
```

`SUPABASE_SECRET_KEY` requiere una clave secreta `sb_secret_...` del mismo proyecto; no es una clave pública ni una contraseña PostgreSQL. Se envía en `apikey`, no como JWT de usuario. No agregarla a Angular, Cloudflare Pages, archivos versionados o logs. La clave pública existente `SUPABASE_PUBLISHABLE_KEY` se sigue utilizando para verificar sesiones. [Referencia oficial de claves Supabase](https://supabase.com/docs/guides/getting-started/api-keys).

Antes de activar `ADMIN_INVITES_ENABLED`, configurar y comprobar **SMTP de Supabase**, remitente, plantilla de invitación y URL de redirección permitida. No configurar el SMTP en Angular ni inventar un remitente. [Invitación administrativa](https://supabase.com/docs/reference/javascript/auth-admin-inviteuserbyemail).

El callback debe corresponder al frontend configurado en **modo real**, con URL permitida en Supabase y origen permitido en CORS. El despliegue demo actual puede conservar `APP_MODE=demo` y `DEMO_ACCESS_ENABLED=true`: allí no se inicializa Supabase y no se ofrecen operaciones reales. Para usar el panel real se necesita un despliegue configurado con `APP_MODE=real`, `DEMO_ACCESS_ENABLED=false` y sus variables públicas existentes. Si se mantienen demo y real simultáneamente, utilizar despliegues separados y un origen/callback estable para el real. No se cambia automáticamente Cloudflare ni se elimina el acceso demo.

## Verificación y bloqueos

La consulta real, de solo lectura y con TLS verificado, confirmó el proyecto BirdEx y la identidad `birdex_migrator`. Resultado: **0 usuarios en app.users, 0 administradores activos**, sin tablas reales de avistamientos/descubrimientos. No se crearon usuarios ficticios ni se modificó Supabase.

Los contadores de descubrimientos y avistamientos devuelven `null` y la interfaz muestra **No disponible**: no se reemplazan por datos demo ni se inventa un cero. Será necesario conectarlos al esquema funcional cuando exista.

Pendiente para verificar el flujo real completo:

1. Aprobación específica y aplicación de la migración nueva; pruebas PostgreSQL de permisos, concurrencia y auditoría tras aplicarla.
2. Configurar `SUPABASE_SECRET_KEY`, SMTP y variables de invitación en Render. Estas variables administrativas faltan en el entorno local revisado; la configuración remota no se inspeccionó ni modificó.
3. Disponer de una primera cuenta real, con aceptación legal válida y rol administrativo asignado por un procedimiento del propietario. El CRUD no puede crear su propio primer administrador sin una identidad administradora previa; no se otorga ese rol por registrarse ni mediante metadatos.
4. Documentos legales definitivos publicados para completar cuentas invitadas. No se publicaron borradores ni se aceptaron documentos por otra persona.
5. Desplegar código y configuración y probar invitación/correo, aceptación, edición, activación, suspensión, corte de sesión y eliminación pendiente con cuentas autorizadas.

No se afirma haber probado escrituras reales, envío de correos, controles de concurrencia PostgreSQL o eliminación de identidades. La ejecución remota de la migración quedó bloqueada por aprobación; no se ejecutó ni siquiera su prevalidación transaccional. No se utilizó Docker ni se realizó commit o push.

## Resultados de pruebas de la entrega inicial

- Backend: **174 pruebas unitarias** aprobadas; incluye DTO, parámetros, roles, conflictos, protección de administrador, corte de tokens, orquestación de invitaciones/estado/eliminación pendiente, auditoría de fallos y errores de Auth.
- Backend HTTP: **16 pruebas** aprobadas, incluidas las seis rutas administrativas sin JWT, rechazo de sesión demo, rechazo de usuario normal y autorización con identidad verificada del servidor. Se simulan el verificador y las dependencias, sin abrir PostgreSQL ni enviar correo.
- Angular: **417 pruebas** aprobadas. Incluye siete escenarios originales y dos adicionales del panel real, separación de transporte demo, conservación de navegación demo existente, formularios, edición de rol, confirmaciones, activación, errores y detalle real.
- Build de NestJS y Angular aprobados. Lint del backend con `oxlint --type-aware` aprobado, sin advertencias. Angular no tiene un comando ESLint configurado; se verifica con compilación estricta, pruebas y Prettier de los archivos modificados.
- Verificación del build público aprobada: 25 recursos idénticos, 12 fotografías, logo/iconos, GeoJSON y salida SPA. Permanece una advertencia de tamaño inicial Angular: 611,01 kB frente al umbral de advertencia de 500 kB. No se modificaron presupuestos para ocultarla.
- Tras endurecer la validación de tipos de filtros, se repitieron las 25 pruebas administrativas del backend, lint y build.

Las pruebas de código y HTTP no sustituyen la validación pendiente sobre PostgreSQL y Supabase Auth real. El SQL exportado usa `BEGIN` y `ROLLBACK` como prevalidación revisable; la aplicación definitiva y el historial corresponden al mecanismo TypeORM existente, previa aprobación.

## Inventario de archivos

```text
back/.env.example
back/src/auth/auth.module.ts
back/src/auth/identity.service.ts
back/src/auth/identity.service.spec.ts
back/src/auth/jwt-verifier.ts
back/src/database/migration-config.ts
back/src/database/migration-config.spec.ts
back/src/database/migrations/1795219200000-admin-users.ts
back/src/domain/users.module.ts
back/src/domain/admin-users.controller.ts
back/src/domain/admin-users.dto.ts
back/src/domain/admin-users.service.ts
back/src/domain/admin-users.spec.ts
back/src/domain/supabase-admin.service.ts
back/test/admin-users.e2e-spec.ts
front/src/app/features/private/admin/admin.routes.ts
front/src/app/features/private/admin/components/confirm-action/admin-confirm.ts
front/src/app/features/private/admin/pages/users/admin-users.ts
front/src/app/features/private/admin/pages/users/admin-demo-users.ts
front/src/app/features/private/admin/pages/users/admin-real-users.ts
front/src/app/features/private/admin/pages/users/admin-real-users.html
front/src/app/features/private/admin/pages/users/admin-real-users.spec.ts
front/src/app/features/private/admin/services/admin-users.service.ts
front/src/app/features/private/admin/services/admin-users.service.spec.ts
front/src/app/features/public/auth-callback/auth-callback-page.ts
front/src/app/layouts/admin-layout/admin-layout.html
front/src/app/shared/auth/auth.service.ts
docs/crud-real-usuarios.md
docs/sql/admin-users-review.sql
```
