# Etapa 10C: autenticación con Supabase Auth

Fecha: 2026-11-19. Proyecto verificado: `qpyqvadoguqgnmokpsre`.

## Estado real

La integración Angular/NestJS está implementada. La FK con `auth.users` ya fue aplicada por el usuario y reconciliada mediante TypeORM el 2026-11-19, sin recrearla y con una única entrada en el historial. El bloqueo de FK está resuelto. El registro sigue condicionado a publicar versiones legales definitivas; SMTP y redirecciones requieren la verificación indicada más abajo. No se declara probado un registro completo con correo real ni una sesión real de usuario de principio a fin.

Se verificó con la clave pública que Supabase habilita email, exige confirmación y publica JWKS con ES256. Angular lee las variables locales mediante el generador público y se compila en modo `real`. Se corrigió `SUPABASE_URL` en ambos `.env`: contenía una ruta adicional y se normalizó al origen del proyecto, sin cambiar claves. No se copian credenciales privadas al frontend.

La comprobación HTTP de NestJS con conexión runtime real devolvió:

| Solicitud | Resultado |
| --- | --- |
| `GET /api/health` | 200 |
| `GET /api/auth/registration-policy` | 200, `registrationEnabled: false`, cero documentos publicados |
| `GET /api/auth/me` sin sesión | 401 |
| `GET /api/auth/admin-access` sin sesión | 401 |
| Bootstrap con bearer inválido y rol solicitado por el navegador | 401 |
| Escritura de perfil sin sesión | 401 |

No se crearon usuarios ficticios en Supabase, no se enviaron correos, no se modificaron estructuras de `auth`/`storage` y no se utilizó Docker.

## Archivos y componentes

| Área | Archivos |
| --- | --- |
| SDK y sesión Angular | `front/src/app/shared/auth/auth.service.ts`, pruebas de servicio y guards |
| Configuración pública | `front/scripts/generate-public-config.mjs`, sus pruebas, `front/.env.example`, `environment.ts`, `app-environment.ts` |
| Formularios existentes | Login, Register y PasswordRecovery: TS/HTML; se conservan sus recursos y estilos |
| Flujos nuevos | `features/public/auth-callback/auth-callback-page.ts`, `features/public/password-reset/password-reset-page.ts`, `app.routes.ts` |
| Autorización y separación demo | `shared/session/demo-session.service.ts`, `demo-session.guards.ts`, pruebas; layouts y ramas reales de Home/perfil |
| Pruebas Angular aisladas | `front/angular.json`, `environment.testing.ts`: nunca utilizan el proyecto real aunque `.env` tenga claves |
| NestJS | `back/src/auth/`: configuración, verificador JWT, guards, servicio de identidad, controlador, módulo y pruebas; registro en `app.module.ts` |
| Dependencias | SDK oficial `@supabase/supabase-js` 2.119.2 en Angular; `jose` 6.2.18 en NestJS; package.json y lockfiles |
| PostgreSQL | `1795046400002-auth-foundation.ts`, registro de migraciones; scripts 007 y 008; verificador de dominio actualizado |
| Verificación Auth | `back/scripts/auth/verify-config.mjs`, comando `npm run auth:check` |
| Render sin despliegue | `render.yaml`: variables Auth públicas y conexión runtime exigida, valores externos sin incluir credenciales |

Se reutilizan los módulos y tablas Users, Profiles, Preferences y Roles existentes. No se crearon endpoints duplicados de login, signup o recuperación en NestJS: esas operaciones pertenecen a Supabase Auth.

## Migraciones y FK

Se aplicó `AuthFoundation1795046400002`, transaccionalmente y usando únicamente `MIGRATION_DATABASE_URL` para DDL propio. La lista de ese release excluyó expresamente la FK bloqueada para continuar con el trabajo independiente. El estado previo/historial se guardó localmente en `tmp/supabase-before-auth.json` (ignorado). No es un respaldo completo de Supabase; el release no borra ni reemplaza registros existentes.

Nuevas tablas:

- `app.legal_documents`: tipo terms/privacy, versión, locale, contenido JSON, hash SHA-256 calculado por trigger del servidor, estado draft/published/archived, fecha efectiva. Una versión publicada por tipo/locale; contenido publicado inmutable, incluida su versión/hash. Archivar permite únicamente ese cambio de estado.
- `app.user_document_events`: propietario, documento, tipo `terms_accepted` o `privacy_acknowledged`, tiempo de servidor y canal. Idempotencia por usuario/documento/tipo. Sin UPDATE/DELETE runtime ni registro de consentimientos opcionales inexistentes.
- `app.auth_session_revocations`: sesión Supabase, propietario y expiración del token/revocación. Permite rechazar en NestJS una sesión cerrada sin confiar en borrar solamente la interfaz.

Las dos tablas personales nuevas tienen RLS habilitada y forzada; todas carecen de acceso para PUBLIC/anon/authenticated. Runtime obtiene columnas explícitas. No puede asignar roles ni escribir documentos legales. Su UPDATE de estado de usuario solo es posible sobre una fila propia pending_legal/active y requiere ambas confirmaciones publicadas para activar; no permite reactivar una cuenta suspendida. Los timestamps de aceptación no se reciben del navegador: corresponden a la observación del servidor durante el bootstrap verificado, no a una hora de lectura inferida.

Estado verificado en Supabase: **17 tablas, 103 restricciones validadas**, sin acceso Data API ni asignación de roles runtime. Historial:

```text
[X] CreateBirdexSchemas1794960000000
[X] CreateInitialDomain1795046400000
[X] LinkSupabaseUsers1795046400001
[X] AuthFoundation1795046400002
```

La FK fue confirmada y TypeORM adoptó su definición exacta sin ejecutar DDL. Se verificó que su OID no cambió y que el historial tiene una sola entrada. No es necesario repetir el SQL Editor ni insertar manualmente registros. Véase [resultado de la reconciliación](resolver-fk-supabase-auth.md).

La cuenta local de mantenimiento no dispone de grant option para delegar esa referencia. Si la identidad de SQL Editor tampoco tiene la autoridad requerida, el script se detendrá; se requiere resolver esa operación con el propietario autorizado/proveedor, **no otra contraseña administrativa ni desactivar integridad/RLS**. No se debe marcar manualmente la migración como aplicada sin crear y validar la FK.

## Registro, documentos y bootstrap

Registro conserva sus campos, confirmaciones independientes y ojos de contraseña. Username real debe tener 3–40 caracteres ASCII de letras, números o guion bajo; su unicidad normalizada se aplica en PostgreSQL. Supabase aplica sus reglas de contraseña además del mínimo local de ocho caracteres. Un conflicto posterior del username permite completar el registro de la misma identidad confirmada con otro nombre, sin crear otra cuenta Auth.

Antes de llamar a `signUp`, Angular exige que la política del backend habilite el registro y comprueba que las versiones/hashes confirmados coincidan con los que presentó el formulario. Si cambiaron, pide volver a leer/confirmar. El SDK recibe solo username y confirmaciones de versiones, nunca un rol funcional. La respuesta de registro no enumera correos registrados ni activa la cuenta por mostrar un mensaje de éxito.

Los textos actuales siguen siendo borradores de demostración. No se publicaron, no se inventaron versiones finales y no se insertaron aceptaciones. Las páginas legales reales consultarán la versión publicada del backend; mientras no exista, mantienen el borrador identificado. El formato publicado debe contener `title`, `introduction` y `sections` con títulos y párrafos de texto, equivalente al renderizador actual. Publicar requiere revisión del contenido, datos reales del responsable, versión definitiva y fecha efectiva; no basta renombrar el borrador.

Tras confirmar el correo, el callback utiliza la sesión del SDK. NestJS comprueba firma JWT, consulta a Supabase la identidad y confirmación reales y ejecuta bootstrap en una transacción runtime con `set_config('birdex.user_id', id, true)` en el mismo QueryRunner. Verifica FK, documentos y confirmaciones; crea usuario/perfil/preferencias/eventos idempotentemente. Defaults: usuario, perfil private, avistamientos private y ubicación hidden. Activa la cuenta únicamente al terminar toda la transacción. No acepta role, status ni owner enviados en el body.

Una identidad cuyo bootstrap falló puede reintentarlo al iniciar sesión o completar username/confirmaciones desde el callback, sin repetir signup. Las contraseñas no se envían a NestJS ni se guardan en tablas o almacenamiento local del dominio.

## Login, sesiones y logout

Login usa `signInWithPassword`; luego exige bootstrap/identidad activa de NestJS antes de entrar. Maneja credenciales inválidas, correo pendiente, suspensión, errores de conexión y registro incompleto. No cambia a demo ante errores.

El cliente Supabase está centralizado y usa PKCE, persistencia/renovación oficial y detección del callback. El listener Auth no espera llamadas al SDK dentro del propio callback. La restauración inicial tiene estado de carga; los guards esperan su finalización. Un contador de sesión evita que una respuesta de la primera identidad repueble el estado después de cambiar de usuario o cerrar sesión. El vencimiento limpia la identidad y dirige al login.

Logout registra la sesión actual como revocada en NestJS cuando es posible y utiliza `signOut({scope:'local'})`. Limpia la identidad de la aplicación y redirige al login. El SDK instalado retira la sesión local antes de intentar su revocación remota. Si falla la red, se informa que no se pudo confirmar el cierre remoto; no se afirma una revocación remota que no ocurrió. Las peticiones backend futuras comprueban también la revocación persistida. La limpieza futura de revocaciones expiradas es mantenimiento pendiente, no una tarea automática de este release.

No se borraron datos personales locales heredados. En modo real solo se habilitan Home, perfil y la entrada administrativa autorizada; las demás rutas locales remiten a Home con aviso de integración pendiente. Home/perfil no muestran KPIs, colecciones o avistamientos de una identidad anterior. El entorno demo explícito conserva esas funcionalidades sin modificaciones de su lógica. El panel real tampoco presenta usuarios o acciones mock como datos reales.

## JWT y permisos

NestJS deriva issuer/JWKS de SUPABASE_URL; valida firma mediante JWKS, algoritmo ES256/RS256 permitido, issuer, audiencia authenticated, expiración, UUID del sujeto y de la sesión. Rechaza JWT simétricos y roles técnicos diferentes de authenticated. Después consulta `/auth/v1/user` con el bearer y la clave pública para comprobar sujeto y `email_confirmed_at`; **no confía en `user_metadata.email_verified`**.

El rol funcional viene exclusivamente de `app.users` y solo puede ser usuario/administrador. El guard administrativo comprueba ese rol y el estado activo en PostgreSQL. Los permisos mostrados en Angular son orientación de UI; no autorizan operaciones de servidor.

`008-assign-administrator.template.sql` prepara la asignación privilegiada a una identidad real, activa y confirmada. El UUID nulo bloquea su ejecución accidental. No se ejecutó, no crea administradores ficticios, no concede permisos y no constituye un endpoint público. Su ejecución futura requiere una identidad de mantenimiento ya autorizada, incluida la política RLS correspondiente.

## Endpoints

Todos bajo `/api`; las respuestas Auth tienen `Cache-Control: no-store`.

| Endpoint | Autorización y resultado |
| --- | --- |
| `GET /auth/registration-policy` | Público; disponibilidad y referencias/versiones legales, sin datos de usuarios |
| `GET /auth/legal/:kind` | Público; contenido publicado autorizado |
| `POST /auth/bootstrap` | JWT y correo verificados; body vacío; bootstrap idempotente |
| `GET /auth/me` | JWT, sesión no revocada y cuenta activa; DTO propio |
| `PATCH /auth/profile` | Propietario activo; solo publicName/bio/visibility |
| `PATCH /auth/preferences` | Propietario activo; solo región y defaults de privacidad |
| `GET /auth/admin-access` | JWT y administrador activo verificado en PostgreSQL |
| `POST /auth/logout` | JWT; revocación de su sesión actual |

Los DTOs no incluyen entidades completas, contraseñas, correos duplicados de Auth, metadata cruda ni información ajena. No se habilitaron escrituras de catálogo, mapas, colecciones o avistamientos.

## Recuperación

`/recuperar-contrasena` usa `resetPasswordForEmail`. El mensaje es neutral para direcciones desconocidas, solicitudes aceptadas y límites, sin afirmar entrega. Un error de conectividad/servicio informa que no pudo procesarse.

`/restablecer-contrasena` requiere el evento de recuperación y sesión oficial del SDK, valida mínimo/confirmación y llama a `updateUser({password})`. No crea tokens propios. Un enlace expirado o abierto sin el contexto PKCE necesario requiere solicitar otro. Tras actualizar se cierra la sesión y se ofrece iniciar sesión nuevamente. Las pruebas de estos flujos usan SDK simulado; no se enviaron correos reales.

## Variables y acciones manuales

| Entorno | Variables |
| --- | --- |
| Angular desarrollo | APP_MODE=real, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, API_BASE_URL apuntando a localhost:3000/api |
| Cloudflare Pages futuro | Las mismas variables públicas; API_BASE_URL HTTPS de Render con /api; ninguna clave service_role/secret ni conexión PostgreSQL |
| NestJS / Render futuro | SUPABASE_URL y la misma SUPABASE_PUBLISHABLE_KEY pública; DATABASE_URL de runtime, DB_SSL/CA y DB_REQUIRED según despliegue; CORS_ORIGINS explícito |
| Release controlado | MIGRATION_DATABASE_URL y autorizaciones/fingerprint existentes, separados de peticiones runtime |

No se utiliza service_role. `.env` permanece ignorado. Los ejemplos no contienen claves reales. Las pruebas Angular tienen configuración demo aislada y cada prueba real inyecta un SDK simulado, por lo que `npm test` no usa las credenciales locales para crear cuentas.

Acciones manuales concretas:

1. Mantener cerrado el alta pública del proveedor mientras haya bloqueos: en Supabase Auth, **Allow new users to sign up = desactivado**. La comprobación real encontró esa opción habilitada. BirdEx impide su signup y dominio, pero una clave pública no impide por sí sola llamadas directas a Supabase. Esta opción requiere Dashboard autorizado; no se solicitó una credencial de administración para cambiarla. [Configuración oficial](https://supabase.com/docs/guides/auth/general-configuration).
2. Resolver la FK mediante la operación 007 con autoridad apropiada y verificar el historial.
3. Revisar/publicar versiones legales definitivas en legal_documents; no hay contenido final aprobado en esta entrega. El servidor calcula su hash y preserva las versiones aceptadas.
4. En URL Configuration configurar Site URL y permitir exactamente los callbacks del entorno: `http://localhost:4200/auth/callback` y `http://localhost:4200/restablecer-contrasena`; en producción, las mismas rutas bajo el dominio HTTPS real. No usar localhost en el release público. Con PKCE, completar el enlace en el mismo navegador que inició el flujo.
5. Revisar Custom SMTP, remitente verificado y plantillas de confirmación/recuperación. No se pudo comprobar SMTP con la clave pública. El servicio por defecto de Supabase limita la entrega a miembros del equipo y no sustituye un SMTP productivo. [SMTP oficial](https://supabase.com/docs/guides/auth/auth-smtp).
6. Con FK, documentos, URLs y correo verificados, reabrir el alta del proveedor de forma controlada y probar el ciclo con una identidad real autorizada: registro, correo, confirmación, bootstrap, login, perfil privado, logout y recuperación. No se inventan resultados de esa prueba.

## Pruebas y límites

Se ejecutaron build y suites Angular/NestJS. Las pruebas nuevas cubren login SDK y fallos sin fallback; documentos/versiones/confirmaciones independientes; firma JWT real con claves efímeras locales y transporte JWKS simulado; issuer/audiencia/algoritmo/expiración/sujeto; correo no confirmado; suspensión; bootstrap idempotente y defaults privados; ausencia de autoasignación; contexto de propietario; espera de guards; autorización administrativa contra backend; logout, recuperación y cambio entre identidades.

Resultados finales con Node 24.21.0:

| Comprobación | Resultado |
| --- | --- |
| Build NestJS | Correcto |
| Lint backend con tipos | Correcto, sin avisos |
| Pruebas backend | 123 correctas, 18 archivos |
| E2E backend | 6 correctas |
| Pruebas Angular | 380 correctas, 45 archivos |
| Pruebas generador público | 4 correctas |
| Formato frontend Auth y pantallas modificadas | Prettier correcto |
| Build Angular real | Correcto; aviso de tamaño descrito abajo |
| Verificación recursos/SPA | Correcta; iconos, fotos, GeoJSON y worker conservados |
| Verificación del bundle | Modo real y clave pública presentes; ninguna conexión PostgreSQL, clave service_role o sb_secret incluida |

Total: **513 pruebas correctas**. La regresión de eventos verifica además que un SIGNED_IN encolado no vuelva a cargar una identidad después de SIGNED_OUT.

La verificación real de solo lectura confirmó 17 tablas, 103 restricciones, permisos/RLS, PostGIS y estado de migraciones. El script `npm run auth:check` valida correspondencia con el proyecto de la conexión, opciones públicas de email y JWKS, sin cuentas, intentos de login ni envío de correos.

El build Angular funciona con advertencia de tamaño inicial: aproximadamente 597 kB frente al umbral de aviso de 500 kB; no se aumentó el presupuesto para ocultarlo. No existe un target de lint Angular en el repositorio: se comprueba formato de los archivos Auth modificados y compilación Angular estricta; el backend ejecuta su lint con análisis de tipos.

El flujo completo con usuarios reales, los correos SMTP y la operación administrativa de FK siguen sin prueba por los bloqueos descritos. No está listo para abrir registro público ni desplegar autenticación productiva. No hubo despliegue, commit ni push.
