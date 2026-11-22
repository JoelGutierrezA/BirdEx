# Registro real de BirdEx preparado

## Borrador de Términos revisado (2026-11-22)

Se reemplazó únicamente la copia local del borrador de Términos con el texto revisado por el propietario y se confirmó a **JG Soluciones Digitales SpA** como operador legal. La versión de revisión se conserva como `1.0.0-review` (`1.0.0` en la página), con estado `draft`, sin aprobación ni publicación. Se sincronizaron las representaciones JSON, Markdown y Angular y la identificación del operador en las copias locales de Privacidad.

Los Términos mantienen pendientes el domicilio, el correo de contacto y la edad mínima/condiciones para menores, además de la revisión jurídica y aprobación definitiva del documento. Confirmar al operador no equivale a aprobar los textos. No se ejecutó staging ni publicación en Supabase: su contenido y estado permanecen sin cambios. La copia local revisada todavía no está sincronizada con el borrador remoto. El registro real sigue bloqueado y no se modificaron sus indicadores de habilitación.

## Actualización: autenticación híbrida (2026-11-22)

El login real y ambos accesos demo pueden coexistir. Consultar [configuración y validación actuales](acceso-demo-cloudflare.md). El resto de este documento describe la preparación histórica y sus materiales.

Verificación actual de solo lectura en Supabase: email habilitado, confirmación obligatoria, firma ES256 y altas públicas deshabilitadas. PostgreSQL conserva ambos documentos `1.0.0-review` en `draft`, cero versiones publicadas y `registrationEnabled=false`. Se mantuvieron RLS y la inmutabilidad de las evidencias; no se modificó ningún dato.

El backend ahora exige `AUTH_REGISTRATION_ENABLED=true`, `AUTH_SMTP_VERIFIED=true` y `AUTH_REDIRECT_ORIGIN` válido antes de permitir nuevas altas de dominio. Los indicadores no sustituyen la configuración: SMTP/remitente/dominio y entrega deben comprobarse en Supabase; el servidor verifica además los ajustes públicos de email, signup y confirmación. Las cuentas ya activas pueden seguir iniciando sesión con las altas públicas cerradas.

En el entorno local faltan esos tres valores. Para invitaciones reales faltan también `SUPABASE_SECRET_KEY`, `ADMIN_INVITES_ENABLED=true` y `ADMIN_INVITE_REDIRECT_URL`; `ADMIN_DATABASE_SIGNING_KEY` sí está presente, pero su correspondencia con la clave privada de PostgreSQL no se comprobó en esta entrega. No se tocaron secretos ni se enviaron correos.

El registro valida campos y versiones legales antes de usar el SDK. Supabase resuelve la duplicidad de correo; las respuestas sin identidad nueva no se muestran como altas exitosas. La unicidad del username se comprueba al completar el bootstrap en PostgreSQL; si existe, la transacción se revierte y la persona puede corregirlo en `/auth/callback`. El backend asigna explícitamente `usuario` en el registro público, sin aceptar roles del formulario o metadatos. Las invitaciones ya existentes conservan su rol autorizado por el backend.

Referencia para las respuestas de signup: [documentación oficial de Supabase](https://supabase.com/docs/reference/javascript/auth-signup).

Fecha: 2026-11-19. **El registro no está habilitado y no se desplegó.** La implementación y los materiales de publicación están preparados; faltan aprobación legal, datos de contacto, SMTP, URLs reales y la prueba con una persona real autorizada.

## Cambios realizados

- Se revisaron las páginas legales existentes y se prepararon textos que describen la autenticación y el perfil reales, distinguiéndolos de las funciones locales de demostración. No se publicó contenido sin aprobación.
- Se guardaron en Supabase dos documentos `1.0.0-review`, estado `draft`, con hash generado por el servidor. No se modificaron migraciones, la FK ni los documentos publicados; no hay versiones publicadas.
- NestJS rechaza también versiones con etiquetas review/draft/candidate y textos con campos pendientes, aunque alguien les asigne por error estado published.
- Se conservaron las confirmaciones independientes del formulario. NestJS comprueba los documentos y hashes vigentes, exige ambas confirmaciones y usa la identidad verificada del JWT/Supabase, no un usuario enviado por Angular. La fecha de evidencia se genera en PostgreSQL. La inserción no acepta fechas del cliente y las evidencias tienen RLS por propietario, sin UPDATE/DELETE runtime.
- Se prepararon dos plantillas HTML en español, con los enlaces oficiales de Supabase.
- Se corrigió recuperación para informar errores de SMTP, límites o servicio; una respuesta de error no deja visible un aviso anterior de solicitud aceptada. Las cuentas desconocidas mantienen un mensaje neutral.
- Se centralizaron los destinos de confirmación/recuperación: origen exacto, sin credenciales, rutas arbitrarias ni comodines. En producción se exige un origen HTTPS configurado y coincidente con el navegador. No se acepta localhost productivo.
- El build real de Cloudflare Pages exige API y origen Auth públicos HTTPS. No se inventó ninguna URL de producción.

No se cambió el diseño, logo, lógica de avistamientos o colecciones. No hay servidor SMTP propio en NestJS, nuevas dependencias ni servicios contratados.

## Documentos para aprobar

Textos completos para revisar:

- [Términos propuestos](legal/terms.es-CL.review.md).
- [Privacidad propuesta](legal/privacy.es-CL.review.md).

Los originales estructurados están en `back/legal/terms.es-CL.review.json` y `privacy.es-CL.review.json`. El renderizador de las páginas públicas acepta ese formato cuando se publiquen. Mientras tanto, mantiene los textos de borrador claramente identificados; los candidatos no se presentan como documentos aprobados.

En `back/legal/operator.review.json` figura **JG Soluciones Digitales SpA como operador legal confirmado**, con `operatorApproved=true` y `publicationApproved=false`. El domicilio y el correo oficial siguen pendientes. No se incluyó domicilio particular, dirección inventada, RUT inventado ni correo supuesto.

Debe completar o aprobar el propietario:

| Campo | Pendiente concreto |
| --- | --- |
| Operador legal | Confirmado: JG Soluciones Digitales SpA; no es una decisión pendiente ni implica aprobación del documento |
| `CONTACT_ADDRESS` | Dirección de contacto que autorice publicar; no usar el domicilio particular por defecto |
| `CONTACT_EMAIL` | Correo oficial real, operativo y verificado |
| `AGE_AND_REPRESENTATION_POLICY` | Requisitos de edad/representación y si requieren controles adicionales; no se inventó una restricción |
| Suspensión y cierre | Incorporados en la sección 9 de los Términos revisados; sujetos a la aprobación definitiva del documento |
| `LEGAL_BASES_AND_OPTIONAL_PURPOSES` | Bases y finalidades delimitadas, sin consentimiento general ni finalidades opcionales presumidas |
| `PROCESSORS_REGIONS_AND_TRANSFERS` | Proveedores/regiones efectivamente usados y garantías aplicables; no asumir contratos o países no confirmados |
| `SMTP_PROVIDER_AND_DATA_SCOPE` | Proveedor que finalmente elija/configure y datos necesarios para el envío |
| `RETENTION_AND_DELETION_POLICY` | Plazos/criterios de conservación, eliminación y respaldos coherentes con la operación real |
| `RIGHTS_REQUEST_PROCESS` | Canal, verificación y atención efectiva de solicitudes; no prometer un portal que no existe |
| `APPLICABLE_REGIME_REVIEW` | Revisión del régimen aplicable y de la fecha real de publicación |

La Ley 21.719 tiene vigencia diferida al **1 de diciembre de 2026**; debe revisarse el texto para la fecha efectiva de lanzamiento. [Fuente oficial BCN](https://www.bcn.cl/leychile/Navegar/imprimir?idNorma=1209272). Los textos son propuestas sujetas a aprobación, no una declaración de cumplimiento ya verificado.

Para regenerar los documentos de revisión: `npm run legal:review` desde `back`. El staging solo admite borradores y no sobrescribe un borrador que haya sido editado de forma distinta en la base. Se ejecutó con autorización local de escritura de drafts; ningún flag de publicación o signup fue activado.

Después de aprobar y completar los textos se podrá usar `back/legal/publish-approved.template.sql` con el rol migrator. Por defecto **se detiene**: exige confirmación explícita, rechaza campos `{{...}}`, publica ambos documentos en una transacción con fecha de servidor y no reemplaza versiones publicadas. No se ejecutó. El hash se recalcula en PostgreSQL y las versiones publicadas quedan inmutables. Esta operación tampoco cambia el interruptor de altas de Supabase.

## SMTP y plantillas

No se eligió ni contrató un proveedor. En el proyecto BirdEx, abrir **Authentication → Email → SMTP Settings** y completar con los valores del proveedor elegido:

| Campo | Valor que debe aportar el propietario |
| --- | --- |
| Host | Servidor SMTP real del proveedor |
| Port | Puerto indicado por el proveedor; normalmente 587 o 465 según su transporte |
| Username | Usuario SMTP/API de envío que indique el proveedor |
| Password | Secreto SMTP, únicamente en el panel de Supabase; nunca en frontend, Git o chat |
| Sender email | Dirección oficial verificada, todavía pendiente |
| Sender name | BirdEx |
| Autenticación/transporte | Autenticación con credenciales y TLS según proveedor/Dashboard; no desactivar validaciones |

Completar la verificación del remitente/dominio y registros DNS que exija el proveedor. El correo habilitado en Auth no prueba que SMTP esté operativo. El envío predeterminado de Supabase está limitado a miembros del equipo y no sustituye la comprobación de SMTP personalizado. [Guía oficial SMTP](https://supabase.com/docs/guides/auth/auth-smtp).

En Email Templates copiar estos archivos y asuntos:

| Plantilla Supabase | Archivo | Asunto |
| --- | --- | --- |
| Confirm signup | `back/email-templates/confirmation.html` | Confirma tu correo en BirdEx |
| Reset password | `back/email-templates/recovery.html` | Restablece tu contraseña de BirdEx |

Ambos botones utilizan exactamente `{{ .ConfirmationURL }}`. No reemplazar ese enlace por SiteURL, RedirectTo, un token propio ni un enlace estático: Supabase construye la verificación y conserva el destino solicitado por el SDK. No se incluyen contraseñas ni valores personales en las plantillas. [Variables oficiales](https://supabase.com/docs/guides/auth/auth-email-templates).

Mantener confirmación de email activada. El script `npm run auth:check` comprobó email habilitado, confirmación requerida, JWKS ES256 y **altas del proveedor deshabilitadas**. No valida credenciales SMTP ni entrega de mensajes con una clave pública. No se envió ningún correo en esta entrega.

## URLs exactas de desarrollo

Site URL para desarrollo: `http://localhost:4200`.

Redirect URLs que corresponden al código:

```text
http://localhost:4200/auth/callback
http://localhost:4200/restablecer-contrasena
```

Si se usa también `127.0.0.1`, autorizar explícitamente:

```text
http://127.0.0.1:4200/auth/callback
http://127.0.0.1:4200/restablecer-contrasena
```

Login sigue en `/login`; la solicitud de recuperación en `/recuperar-contrasena`. No son destinos del enlace de verificación y no necesitan agregarse por esa razón. La confirmación llega a `/auth/callback` y el enlace de recuperación a `/restablecer-contrasena`. PKCE requiere completar el enlace en el navegador que inició el flujo; no se inventan tokens para otros navegadores.

En desarrollo `AUTH_REDIRECT_ORIGIN` puede omitirse: solo se permite HTTP de loopback como fallback. Si se configura, debe coincidir exactamente con el origen utilizado en el navegador.

## Producción y vistas previas

Todavía no existen URLs de Cloudflare Pages ni Render. No se sustituyeron por dominios ficticios.

Cuando se conozcan, configurar:

| Plataforma | Variables/valores |
| --- | --- |
| Cloudflare Pages | Node 24.21.0; root `front`; build `npm ci && npm run build`; salida `dist/birdex/browser` |
| Frontend | `APP_MODE=real`, las variables Supabase públicas existentes, `API_BASE_URL=<ORIGEN_RENDER_REAL>/api`, `AUTH_REDIRECT_ORIGIN=<ORIGEN_PAGES_REAL>` |
| Render | Blueprint existente, Node 24.21.0, root `back`, build/start existentes; DATABASE_URL runtime, TLS/CA oficial, SUPABASE_URL/clave pública y `CORS_ORIGINS=<ORIGEN_PAGES_REAL>` |
| Supabase | Site URL igual al origen público definitivo de Pages; añadir las dos rutas exactas bajo ese mismo origen |

Los valores entre `<...>` son parámetros pendientes, no URLs para pegar literalmente. No copiar credenciales de migración, mantenimiento o SMTP al frontend ni al entorno de peticiones normales. Mantener el API base con `/api` y CORS con orígenes completos sin rutas, no con `*`.

El comando `npm run auth:redirects -- --origin URL_REAL` desde `front` genera las dos Redirect URLs y el origen para CORS. Ejemplo local verificable:

```text
npm run auth:redirects -- --origin http://localhost:4200
```

Para previews, usar solo orígenes concretos de despliegues controlados, con configuración de Auth apropiada y preferiblemente proyecto de prueba separado. No añadir comodines globales ni cambiar Site URL productivo por cada preview. Sin una URL aprobada, no habilitar Auth real en esa preview. Cada build real de Pages exige su `AUTH_REDIRECT_ORIGIN` exacto y API HTTPS; el helper rechaza que una copia del bundle use otro origen.

## Verificación funcional real pendiente

No se simuló éxito creando cuentas ficticias. No hay correo oficial/SMTP ni documentos aprobados para completar un alta legítima ahora. Tampoco se dispone todavía de URLs productivas. La prueba completa real queda pendiente de esas decisiones externas.

Con aprobación y configuración listas, el propietario realizará con una identidad real autorizada:

1. Leer ambas versiones publicadas, marcar las casillas por separado y enviar el formulario una vez.
2. Recibir y abrir el correo de confirmación en el navegador iniciador; comprobar callback y correo confirmado.
3. Verificar bootstrap, rol usuario, perfil private y preferencias private/hidden; confirmar dos evidencias legales propias con tiempo de servidor y sin duplicados al reintentar.
4. Iniciar/cerrar sesión y comprobar que una sesión cerrada no permite consultar identidad o perfil privado ni panel administrativo.
5. Solicitar recuperación, abrir el enlace y restablecer contraseña; comprobar error visible ante fallo SMTP y rechazo de enlaces expirados.

Un signup autogestionado requiere que el propietario autorice una ventana de altas del proveedor para esa prueba. Este código no la habilita. Una invitación manual a una persona real permite probar partes del flujo, pero no se presentará como prueba del signup público. Mantener o restablecer el cierre de altas hasta la decisión de apertura definitiva.

## Pruebas y entrega

Se ejecutan builds NestJS/Angular, lint backend, suites existentes y pruebas relevantes nuevas: versiones/confirmaciones, usuario/fecha no falsificables en el body, rechazo de placeholders o versiones de revisión, redirecciones exactas, bloqueo de SMTP, recuperación tras error, defaults privados, bootstrap idempotente y protección administrativa. Las pruebas SDK son locales/simuladas y no prueban una entrega SMTP real.

Resultados con Node 24.21.0:

| Validación | Resultado |
| --- | --- |
| Build NestJS y lint con tipos | Correctos, sin avisos de lint |
| Suite backend | 132 pruebas correctas |
| E2E backend | 6 pruebas correctas |
| Suite Angular | 394 pruebas correctas |
| Configuración y generación de URLs | 7 pruebas correctas |
| Documentos y plantillas | 2 pruebas correctas |
| Build Angular | Correcto; aviso de tamaño inicial de 598,20 kB frente al umbral de aviso de 500 kB |
| Formato de archivos modificados | Prettier correcto; el proyecto no tiene target de lint Angular |
| Recursos/SPA | Verificación correcta; logo, iconos, fotos, GeoJSON y worker conservados |

Total de las suites: **541 pruebas correctas**. Después de los últimos ajustes se repitieron solo los grupos afectados de identidad y Auth/redirecciones/recuperación: 15 backend y 34 Angular, también correctos; no se suman otra vez al total.

La consulta real sobre las tablas legales confirmó ambos borradores en `draft`, cero documentos publicados y `registrationEnabled=false`. También confirmó RLS forzada y ausencia de permisos runtime para insertar una fecha, cambiar el propietario o reescribir evidencias. La consulta pública de Auth confirmó que las altas del proveedor siguen deshabilitadas. Ninguna de estas verificaciones envió correos ni creó cuentas.

No se cambió el esquema PostgreSQL ni se repitieron ensayos de Docker. La FK y las cuatro migraciones permanecen aplicadas. La única escritura nueva en Supabase fue preparar los dos drafts legales. No se habilitaron altas, no hubo despliegue, commit ni push.

El registro está **preparado en código, pero no listo para abrirse**: faltan aprobación y datos legales concretos, SMTP, URLs reales y el resultado de la prueba autorizada. Configurar Render/Pages para obtener sus URLs es el trabajo externo que el propietario indicó realizar después de esta entrega.
