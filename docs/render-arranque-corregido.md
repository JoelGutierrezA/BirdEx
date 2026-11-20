# Corrección del arranque en Render

Fecha: 2026-11-19. No se realizaron despliegues, cambios de credenciales, migraciones, commit ni push.

## Causa identificada en el código

El mensaje anterior no permitía conocer la excepción: `main.ts` descartaba el error y el DataSource de PostgreSQL también eliminaba su código al sanearlo. Además, Nest podía terminar durante la creación de la aplicación antes de que el catch exterior registrase el motivo.

El log recibido no basta para determinar cuál variable o archivo está mal **en la instancia remota**. No se tuvo acceso a su configuración; la respuesta «sí» no especificó valores de CORS ni ubicación del certificado. No se afirma que Render ya esté reparado o desplegado.

Dos fallos concretos reproducidos que explican ese síntoma:

- `CORS_ORIGINS` ausente/vacío con NODE_ENV=production falla **antes** de crear NestJS. Esto explica que pudiera aparecer solo el mensaje genérico, sin los logs de módulos.
- `DB_SSL_CA_FILE` apuntando a un archivo local que no existe en el servidor falla durante la configuración de TypeORM. Los certificados locales de `back/certs` están ignorados por Git y no viajan al checkout de Render.

También se reprodujeron el rechazo de una identidad migrator como runtime y la falta de DATABASE_URL aunque exista MIGRATION_DATABASE_URL. Cada caso ahora tiene un diagnóstico distinto, sin exponer valores.

## Corrección implementada

- `src/main.ts` utiliza un bootstrap comprobable y conserva salida 1 ante fallo.
- `src/bootstrap.ts` registra etapa/código/explicación seguros. Nest utiliza `abortOnError:false` y sus errores nativos se silencian durante inicialización para que no se vuelquen datos del driver antes de nuestro manejador. Tras arrancar se restablece el registro normal de errores.
- `src/config/startup-errors.ts` permite únicamente mensajes y códigos definidos por la aplicación. No serializa errores arbitrarios, stack, cause, SQL, tokens, contraseñas ni URLs de conexión.
- Configuración de servidor, CA, DataSource y validación del rol conservan el código técnico saneado hasta el log final. Fallos de conexión ya no se convierten incorrectamente todos en un fallo de permisos del rol.
- Se mantiene `process.env.PORT`, con escucha en **0.0.0.0**. Render proporciona PORT; no hace falta fijarlo a 3000. [Port binding oficial](https://render.com/docs/web-services).
- Se permite `CORS_ORIGINS=none` **explícito**, para iniciar el backend antes de contar con la URL del frontend. Significa lista de orígenes vacía, no un comodín. No autoriza solicitudes CORS de ningún navegador; health sigue disponible. La ausencia de la variable sigue siendo un error de producción.

Ejemplo del nuevo log:

```json
{"event":"startup.failed","stage":"nest-initialization","code":"DB_CA_FILE_NOT_FOUND","message":"DB_SSL_CA_FILE apunta a un archivo inexistente. En Render monta la CA oficial como Secret File."}
```

| Código | Causa que identifica |
| --- | --- |
| CORS_REQUIRED / CORS_INVALID | Falta CORS o su formato no es admisible |
| DB_URL_REQUIRED / DB_URL_INVALID | Falta URL runtime o no es Session Mode 5432 sin query |
| DB_CA_FILE_NOT_FOUND | El certificado indicado no existe |
| DB_CA_FILE_UNREADABLE / DB_CA_INVALID | Archivo ilegible o contenido no válido como CA |
| DB_TLS_UNTRUSTED | Cadena no confiable; incluye SELF_SIGNED_CERT_IN_CHAIN |
| DB_TLS_HOSTNAME / DB_TLS_EXPIRED | Nombre de servidor incorrecto o certificado fuera de vigencia |
| DB_AUTH | PostgreSQL rechazó autenticación, SQLSTATE 28P01/28000 |
| DB_RUNTIME_IDENTITY | URL con postgres/migrator en lugar de birdex_runtime |
| DB_ROLE_SECURITY | El runtime no cumple las restricciones de permisos |
| DB_DNS / DB_TIMEOUT / DB_REFUSED | DNS, timeout o conexión de red rechazada |
| PORT_INVALID / LISTEN_IN_USE | Puerto inválido u ocupado |

## Configuración exacta en Render

Aplicar primero esta corrección en la rama utilizada por Render mediante el procedimiento de revisión/publicación del propietario. No se hizo commit/push automáticamente. Cambiar el YAML local no actualiza por sí solo un servicio ya creado.

Settings del servicio:

```text
Root Directory: back
Build Command: npm ci --no-audit --no-fund && npm run build
Start Command: npm run start:prod
Health Check Path: /api/health
```

No añadir `back/` a esos comandos: ya parten del root back. El resultado ejecutado es `back/dist/main.js`.

Environment:

| Nombre exacto | Valor/configuración |
| --- | --- |
| NODE_VERSION | 24.21.0 |
| NODE_ENV | production |
| CORS_ORIGINS | Origen HTTPS exacto del frontend, sin ruta ni barra final; si aún no existe, `none` con esta corrección instalada |
| DATABASE_URL | URL **runtime** existente, usuario `birdex_runtime.<PROJECT_REF>`, Session Mode 5432 y contraseña codificada; no pegar la URL administrativa/migrator ni la URL HTTPS de Supabase |
| DB_REQUIRED | true |
| DB_SSL | true |
| DB_SSL_CA_FILE | `/etc/secrets/supabase-ca.crt` |
| DB_POOL_MAX | 3; opcional, ya es el default |
| PORT | Lo proporciona Render; se lee sin sobrescribirlo |

No agregar `?sslmode=...`, sslrootcert ni otros parámetros a DATABASE_URL: el driver configura la CA y verificación mediante sus opciones, y el parser rechaza parámetros que podrían reemplazarlas.

Para los endpoints Auth también deben estar `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY`, con los valores públicos existentes del mismo proyecto. **Su validación es diferida: su ausencia por sí sola no explica este fallo de arranque**, aunque impedirá operar Auth. No se necesita service_role para esta integración.

No se requieren `MIGRATION_DATABASE_URL`, `DB_MAINTENANCE_DATABASE_URL`, MIGRATION_ALLOW_WRITE ni fingerprint para iniciar NestJS. No copiarlos a Render runtime para resolver este error. No hay migraciones automáticas: `migrationsRun:false`, `migrations:[]`, `synchronize:false`, `installExtensions:false`.

## CA oficial: Secret File

1. En Supabase BirdEx, descargar el **Server root certificate / CA** desde Database Settings → SSL Configuration, o usar el mismo certificado oficial previamente verificado localmente.
2. En Render → servicio → Environment → Secret Files, crear un archivo llamado **supabase-ca.crt**.
3. Pegar el PEM completo, con sus líneas BEGIN CERTIFICATE y END CERTIFICATE. No pegar una ruta de Windows, una clave privada, comillas alrededor del bloque ni una contraseña.
4. Establecer `DB_SSL_CA_FILE=/etc/secrets/supabase-ca.crt`.
5. Guardar y redeplegar el código corregido. Confirmar arranque y `/api/health` con 200.

Render expone Secret Files en `/etc/secrets/<filename>`. [Documentación de Render](https://render.com/docs/configure-environment-variables). `render.yaml` ahora declara esa ruta concreta, pero **el archivo debe crearse en el panel**.

Las rutas relativas de DB_SSL_CA_FILE se resuelven respecto de back a partir del módulo, sin depender del cwd; las absolutas funcionan directamente. El `.env` local también se busca respecto de back y es opcional: Render debe usar sus variables de Environment. Las variables del proceso prevalecen sobre las del archivo local.

Si DB_SSL_CA_FILE no está configurado, el cliente usa el almacén de confianza de Node, manteniendo verificación TLS. Si la CA del proyecto no está allí, falla con DB_TLS_UNTRUSTED. No hay fallback silencioso cuando un archivo configurado no existe. Se mantiene `rejectUnauthorized:true` y la comprobación predeterminada del nombre del servidor, sin checkServerIdentity personalizado. [CA y verificación recomendada por Supabase](https://supabase.com/docs/guides/platform/ssl-enforcement).

No utilizar `NODE_TLS_REJECT_UNAUTHORIZED=0`, certificados desconocidos ni desactivar la verificación para arrancar.

## Validaciones realizadas

- Build NestJS correcto y lint sin avisos después del ajuste de pruebas.
- 86 pruebas relacionadas con bootstrap, configuración, CA, ciclo DataSource, rol y saneamiento de errores correctas.
- 7 e2e correctas, incluida denegación CORS con lista vacía y health accesible.
- Se ejecutó `dist/main.js` desde root back en un proceso real con NODE_ENV=production, PORT asignado, CORS=none, CA oficial local y DATABASE_URL runtime real. Health respondió 200; no se registraron valores secretos. Las credenciales de migración/mantenimiento se dejaron vacías en ese proceso: no son necesarias.
- Se ejecutaron cuatro procesos locales de fallo controlado: CORS faltante, certificado inexistente, identidad migrator indebida y solo URL migrator sin runtime. Todos terminaron con status 1, su código específico y sin imprimir la contraseña señuelo. Los fallos se produjeron antes de intentar conexiones de prueba externas.
- La prueba real de producción solo inicializó runtime/consultó metadatos de arranque y health. No se ejecutaron migraciones ni SQL de escritura. No se usó Docker.

**Pendiente externo:** configurar/verificar las variables y el Secret File de Render y desplegar estos cambios. El próximo log seguro distinguirá el fallo concreto remoto si persiste; no hace falta repetir una auditoría general.
