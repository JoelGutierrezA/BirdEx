# Etapa 10B.2 — Conexión de NestJS a Supabase PostgreSQL

Fecha: 18 de noviembre de 2026. Alcance: configuración de conexión y prueba técnica de lectura, sin persistencia de dominio.

## 1. Arquitectura y auditoría previa

Se revisaron [10A](etapa-10a-arquitectura-datos.md) y [10B.1](etapa-10b1-preparacion-deploy.md), package.json/lockfile, tsconfig.json, tsconfig.build.json, AppModule, main.ts, scripts, variables e ignorados. Se conservan NodeNext/ESM, decoradores y metadata de TypeScript 6, salida dist/main.js, prefijo /api, CORS y escucha 0.0.0.0. Los controladores/servicios de salud no cambian.

TypeORM se integra mediante DatabaseModule y TypeOrmModule.forRootAsync. Nest mantiene una única instancia DataSource; no existe un segundo pool manual en la aplicación. El script db:check se ejecuta como proceso independiente, abre su propio recurso temporal y lo cierra. Ninguna comprobación SQL se incorpora a un endpoint público.

Supavisor **Session Mode, puerto 5432** es el único modo admitido en esta subetapa. No se configura conexión directa ni Transaction Mode como fallback. La selección se valida por esquema PostgreSQL, hostname del pooler y puerto; la verificación final depende de credenciales y servicio reales.

El contexto proporcionado indica PostgreSQL 17.12 y PostGIS 3.3.7 habilitado en extensions. Esta integración no crea, instala, mueve ni configura extensiones; tampoco hace operaciones espaciales o valida esas versiones mediante consultas.

La publicación inmediata con moderación posterior, privacidad predeterminada y arquitectura futura aprobadas siguen vigentes; esta etapa no implementa entidades ni cambia esos flujos.

## 2. Dependencias y versiones

Solo se agregan tres dependencias runtime, fijadas sin rangos y registradas en back/package-lock.json:

| Paquete | Versión | Uso |
| --- | --- | --- |
| @nestjs/typeorm | 12.0.3 | Integración, inyección y ciclo de vida Nest |
| typeorm | 1.1.3 | DataSource PostgreSQL |
| pg | 8.23.1 | Driver PostgreSQL y pool |

Se reutilizan reflect-metadata 0.2.2 y RxJS existentes. No se instalan @nestjs/config, dotenv, Prisma, SDK Supabase ni tipos de pg adicionales. La carga opcional de .env usa process.loadEnvFile nativo de Node 24; la validación es código TypeScript centralizado, sin librería adicional.

Matriz comprobada en 10B.1: Node 24.21.0, Nest 12.5.0, TS 6.0.3, ESM y estas versiones de ORM/driver. En esta etapa se incorporan a la aplicación, conservando los rangos existentes del resto de paquetes. Para reproducir la instalación usar npm ci, no actualizar dependencias sin revisar lockfile.

## 3. Archivos modificados o añadidos

| Archivo / grupo | Cambio |
| --- | --- |
| back/package.json y package-lock.json | Tres dependencias y script db:check |
| back/.env.example | Variables activas de conexión y separación de migraciones |
| .gitignore y back/.env local (ignorado) | Corrección TLS: ignorar back/certs/ y configurar únicamente la ruta de la CA, conservando las credenciales |
| back/src/config/local-environment.ts | Carga opcional y segura de back/.env, sin sobrescribirlo |
| back/src/config/local-environment.spec.ts | Falta de archivo y error de lectura sanitizado |
| back/src/database/database-config.ts | Validación central y opciones comunes de TypeORM |
| back/src/database/database.module.ts | Integración async con Nest y omisión explícita cuando no hay URL |
| back/src/database/postgres-data-source.ts | Inicialización/cierre con errores sanitizados |
| back/src/database/check-connection.ts | Consulta fija SELECT y cierre en finally |
| back/src/database/db-check.ts | Entrada CLI, resultado sanitizado y exit code |
| back/src/database/*.spec.ts | Seguridad de configuración, lifecycle y comprobación de lectura |
| back/src/app.module.ts | Importa DatabaseModule conservando controller/service |
| back/src/main.ts | Carga entorno antes de bootstrap y activa shutdown hooks |
| back/test/app.e2e-spec.ts | Aísla las pruebas HTTP de cualquier credencial real |
| docs/etapa-10b2-conexion-supabase.md | Esta documentación |

No cambian Angular, mapas, mocks, Storage, roles de Supabase, controladores, rutas, esquemas ni migraciones. En la corrección TLS se añade back/certs/ a .gitignore para conservar localmente el certificado .crt suministrado, además de las exclusiones existentes de .env, *.pem y claves.

## 4. Variables de entorno

Ejemplo **sin credenciales** en back/.env.example:

```env
DATABASE_URL=
DB_POOL_MAX=3
DB_SSL=true
DB_REQUIRED=false
MIGRATION_DATABASE_URL=
```

| Variable | Comportamiento |
| --- | --- |
| DATABASE_URL | Cadena privada del pooler Session Mode, puerto explícito 5432; solo backend. Contraseña con caracteres especiales codificados porcentualmente. Nunca en código, Angular, logs o este documento |
| DB_POOL_MAX | Entero 1–10, predeterminado 3; ajustar al presupuesto total de conexiones y número de instancias |
| DB_SSL | Solo true; predeterminado true. false u otros valores se rechazan |
| DB_SSL_CA_FILE | Opcional: certificado CA PEM oficial descargado por el propietario; ruta absoluta o relativa a back/. Debe ser legible, válido y ser CA; no admite una clave privada. Sin archivo configurado se utiliza confianza predeterminada de Node |
| DB_REQUIRED | false por defecto permite ausencia de URL explícitamente señalada; true exige URL y bloquea arranque si falta. Preparado para entornos futuros con módulos persistentes obligatorios |
| MIGRATION_DATABASE_URL | Reservada para futuro proceso separado de migración; no consumida por runtime ni db:check |

NODE_ENV, PORT y CORS_ORIGINS conservan validación y comportamiento de 10B.1. Variables futuras de Auth/Storage siguen sin usarse.

main y db:check cargan opcionalmente back/.env mediante una ruta relativa al módulo compilado, independiente del directorio desde el que se invoque el JS. Las variables ya presentes en el proceso prevalecen, incluidas las de Render. Un archivo ausente se permite; un error real de lectura falla sanitizado. Esa carga automática no crea ni modifica el archivo ni imprime sus valores. El ajuste puntual de DB_SSL_CA_FILE realizado para corregir TLS se documenta en la sección 7.

Los tests no cargan .env: utilizan variables sintéticas aisladas. Las pruebas e2e fuerzan URL vacía para no conectar una base real accidentalmente.

### Validación y TLS

- Rechaza URL malformada, credenciales ausentes/escape porcentual inválido, protocolo distinto de PostgreSQL, otro host/mode/puerto, fragmentos y queries.
- No admitir query evita que sslmode/sslcert/sslrootcert reemplacen la política TLS del driver. Node-postgres documenta ese comportamiento en [SSL y connectionString](https://node-postgres.com/features/ssl).
- Rechaza NODE_TLS_REJECT_UNAUTHORIZED=0; no degrada el cifrado para conseguir una conexión.
- `ssl: { rejectUnauthorized: true }` verifica cadena de confianza y nombre del servidor mediante pg/Node.
- Para una CA adicional legítima, descargarla del panel oficial y configurar DB_SSL_CA_FILE en el entorno local/servicio. El certificado se incorpora mediante ssl.ca sin desactivar verificación. Si falla su lectura/validación, se rechaza la configuración sin imprimir ruta o contenido. No se instala ni descarga un certificado en esta tarea.
- Como alternativa de plataforma, NODE_EXTRA_CA_CERTS debe definirse **antes de arrancar Node**. No sirve añadirla mediante loadEnvFile después de iniciado el proceso. Conservar el archivo fuera de Git; *.pem ya está ignorado.
- Un error TLS no demuestra que la contraseña sea incorrecta. Revisar reloj, cadena oficial y proxies de inspección con su CA autorizada; no usar no-verify ni rejectUnauthorized:false.

Fuentes: [conexiones Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres), [SSL Supabase](https://supabase.com/docs/guides/platform/ssl-enforcement), [carga nativa de entorno Node](https://nodejs.org/docs/latest-v24.x/api/process.html#processloadenvfilepath).

## 5. Configuración y ciclo de vida

postgresOptions es la única función de opciones para Nest y CLI:

```ts
type: 'postgres'
entities: []
migrations: []
synchronize: false
migrationsRun: false
dropSchema: false
installExtensions: false
logging: false
ssl: { rejectUnauthorized: true }
connectTimeoutMS: 10_000
poolSize: DB_POOL_MAX
```

El pool recibe max consistente, conexión máxima 10 s, inactividad 10 s, query_timeout y statement_timeout de 5 s. No se habilita autoload de entidades. **installExtensions:false** evita la instalación automática de extensiones del driver, además de desactivar sincronización, borrado y migraciones. No hay entidades ni archivos/globs de migración.

Sin URL y DB_REQUIRED=false, Nest crea un DataSource no inicializado mediante manualInitialization y emite un aviso fijo de conexión deshabilitada. No abre red y /api/health sigue funcionando. No es una simulación de conexión exitosa. La misma omisión explícita es válida hoy en producción sin persistencia; cuando un entorno requiera base debe definir DB_REQUIRED=true.

Con URL, Nest intenta inicializar una vez. Error de validación o conexión bloquea arranque: no se transforma en estado desconectado silencioso. retryAttempts=1 y toRetry=false evitan bucles y logs de errores nativos. Las excepciones de inicialización/cierre se sustituyen por mensajes fijos sin causa adjunta, contraseña, hostname o URL. logging permanece false.

TypeOrmModule cierra DataSource al cerrar Nest; enableShutdownHooks incorpora cierre ante señales de terminación. CLI usa finally para destruir el DataSource inicializado incluso si falla SELECT o devuelve un resultado inesperado. TypeORM/pg gestionan la limpieza de intentos fallidos de inicialización. No hay pool paralelo dentro del proceso.

Documentación: [Nest/TypeORM](https://docs.nestjs.com/techniques/database), [opciones PostgreSQL](https://typeorm.io/docs/drivers/postgres/).

## 6. Comprobación técnica

Desde back, con Node 24:

```sh
npm ci --no-audit --no-fund
npm run db:check
```

db:check compila antes de ejecutar dist/database/db-check.js para evitar comprobar una versión obsoleta. El entrypoint carga configuración real, construye DataSource mediante las mismas opciones que Nest, inicializa y ejecuta únicamente la consulta explícita:

```sql
SELECT 1 AS connected;
```

Exige una fila con connected=1, destruye la conexión y solo entonces informa:

```text
PostgreSQL connection: OK
```

Cualquier falta de configuración, fallo de validación, TLS, red, autenticación, resultado o cierre devuelve exit code 1 y mensaje fijo de fallo. No se imprime la excepción nativa. Los mensajes de compilación/npm no contienen la configuración. La inicialización del driver puede consultar metadatos PostgreSQL de lectura; no hay SQL de escritura de aplicación ni DDL.

## 7. Verificación y resultado real

Se utilizó Node 24.21.0 y npm 11.20.0, sin modificar el Node global. En la corrección TLS se añadió únicamente DB_SSL_CA_FILE=certs/prod-ca-2021.crt al .env local; se comprobó que todos los demás valores permanecieran idénticos. No se imprimieron ni modificaron credenciales.

| Comprobación | Resultado |
| --- | --- |
| npm ci --no-audit --no-fund | Correcto; lockfile actualizado, 39 paquetes nuevos transitivos, sin cambios de versiones de paquetes preexistentes |
| npm run build | Correcto; ESM y tipos de TypeORM compatibles con TS 6, entrada dist/main.js y CLI dist/database/db-check.js |
| npm test | 8 archivos, **54 pruebas aprobadas**, incluida resolución de la CA desde back/ |
| npm run test:e2e | 1 archivo, **6 pruebas aprobadas**, incluidas /api/health y CORS, sin conexión a la BD real |
| npm run lint | Correcto, sin advertencias: comprobación de tipos/lint del backend |
| Sin DATABASE_URL | Inicialización omitida explícitamente, sin abrir red; health operativo en pruebas |
| Arranque de dist/main.js sin URL | Comprobado en proceso local con NODE_ENV=production, aviso explícito de conexión deshabilitada y /api/health idéntico |
| Arranque compilado con URL inválida | Exit code 1, sin revelar el valor suministrado |
| CLI compilado sin URL | Exit code 1 y único mensaje sanitizado de fallo, sin falso positivo |
| Configuración insegura/inválida | Rechazada; pruebas de puerto, TLS, query de URL, pool, URL ausente obligatoria, CA inválida y errores sanitizados |
| Configuración de esquema | synchronize/migrationsRun/dropSchema/installExtensions false, entities/migrations vacíos; sin autoload ni SQL de escritura propio |
| Lifecycle | Una instancia en Nest, intento único, cierre al terminar contexto; CLI cierra también tras fallo de SELECT/resultado |
| npm run db:check con configuración local real y CA oficial | **PostgreSQL connection: OK**, exit code 0; SELECT 1 AS connected devuelve 1 y se cierra DataSource |
| Diagnóstico acotado del fallo real | Código permitido SELF_SIGNED_CERT_IN_CHAIN; sin imprimir error nativo, URL, host o contraseña |
| Almacén CA del sistema | Prueba temporal con --use-system-ca; mismo fallo TLS, sin desactivar verificaciones |
| CLI compilado desde la raíz del monorepo | **PostgreSQL connection: OK**; confirma que .env y certificado se resuelven independientemente del directorio de ejecución |
| Ignorados | .env y rutas *.pem ignorados, sin credenciales incorporadas; frontend sin modificaciones |

**Causa identificada y resuelta:** el certificado suministrado existía en back/certs/prod-ca-2021.crt, pero DB_SSL_CA_FILE no estaba configurado. El driver utilizaba la confianza predeterminada de Node/sistema, que no validaba la cadena presentada (SELF_SIGNED_CERT_IN_CHAIN). Descargar o guardar un certificado no lo incorpora automáticamente al cliente PostgreSQL. El fallo inicial ocurrió antes de confirmar SELECT; la nueva ejecución sí lo confirmó.

**Configuración aplicada:** se utilizó exclusivamente el certificado oficial ya descargado por el propietario. X509Certificate confirmó formato PEM, condición de CA y vigencia actual. Se configuró DB_SSL_CA_FILE=certs/prod-ca-2021.crt sin cambiar otros valores del .env. La función existente resuelve esa ruta desde back/ mediante import.meta.url, tanto desde src/database como desde dist/database; no fue necesario alterar el driver ni su política TLS. .env.example refleja la misma ruta y back/certs/ queda ignorado.

Se revisó que DATABASE_URL no contiene parámetros SSL en query que puedan reemplazar ssl.ca. Se conserva ssl.rejectUnauthorized=true. pg asigna servername al hostname y Node verifica la identidad del servidor; no se añade checkServerIdentity permisivo ni se utiliza NODE_TLS_REJECT_UNAUTHORIZED=0. La conexión validada con la CA suministrada resolvió el problema: no fue necesario sustituir certificados ni realizar diagnóstico adicional de un posible intermediario. No se infiere que no pueda existir un proxy transparente a partir de esta comprobación.

**Resultado real:** conexión PostgreSQL, autenticación y SELECT técnico confirmados con TLS validado. No se verificaron mediante consultas las versiones de PostgreSQL/PostGIS ni operaciones espaciales. No hay limitación TLS pendiente en este entorno. Para Render será necesario suministrar la misma CA confiable y configurar su ruta en ese servicio; no se desplegó nada. El procedimiento oficial de certificados está en [SSL de Supabase](https://supabase.com/docs/guides/platform/ssl-enforcement).

No se pidió una contraseña por conversación ni se creó ninguna tabla, esquema, extensión o migración; las opciones de instalación/sincronización siguen explícitamente deshabilitadas. La corrección solo ejecutó SELECT de lectura, sin cambios de credenciales, dependencias, autenticación o modelo de datos, commit ni push.

## 8. Límites y siguientes pasos

Esta etapa no demuestra RLS, permisos mínimos, aislamiento multiusuario, PostGIS, autenticación ni persistencia de dominio. No se modifican roles/permisos del proyecto ni se usan credenciales de migraciones como fallback. Antes de cualquier persistencia habrá que preparar un rol runtime mínimo autorizado, revisar entidades/migraciones y probar autorización en la subetapa que corresponda; no se comienza ahora.

GET /api/health continúa siendo liveness del proceso, sin datos internos y sin consulta PostgreSQL en cada petición. Una futura readiness protegida/limitada comprobará dependencias cuando existan módulos que las necesiten; no se crea un endpoint adicional aquí.

No se despliega Render/Cloudflare, modifica Supabase internamente, crea esquema/tabla/migración, ejecuta synchronize, toca Angular ni hace commit/push.
