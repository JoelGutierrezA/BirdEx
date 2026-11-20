# Etapa 10B.3A.1 — Roles PostgreSQL y permisos mínimos

Fecha: 18 de noviembre de 2026. **Preparado en código/SQL; no aplicado a Supabase. Ensayo PostgreSQL aislado pendiente.**

## 1. Auditoría y alcance

Se revisaron [10A](etapa-10a-arquitectura-datos.md), [10B.2](etapa-10b2-conexion-supabase.md), [10B.3A](etapa-10b3a-esquemas-migraciones.md), configuración de runtime/migraciones, scripts, TLS y variables. Se conservan TypeORM 1.1.3, Nest 12, TS 6, Node 24/ESM, CA oficial, validación de certificado/hostname, synchronize=false, migrationsRun=false y logging=false.

No se instala ninguna dependencia, modifica Angular, implementa Auth o cambia Storage. No se ejecuta SQL ni se abren conexiones contra Supabase durante esta entrega. Los archivos de aprovisionamiento son propuestas revisables, no instrucciones ya aplicadas. No se crean roles reales, tablas funcionales o usuarios de aplicación. Se preservan .env, contraseñas y certificado existentes.

La inspección local sanitizada de variables confirma que DATABASE_URL todavía no utiliza la identidad birdex_runtime y que MIGRATION_DATABASE_URL no está configurada. La auditoría anterior detectó una conexión privilegiada; no se sustituyó por credenciales inventadas. El cambio real de identidad queda pendiente de aprovisionamiento autorizado.

## 2. Roles propuestos

| Propiedad | birdex_runtime | birdex_migrator |
| --- | --- | --- |
| Uso | Proceso Nest de producción | Proceso de release separado |
| LOGIN | Sí, sin contraseña predecible en SQL | Sí, sin contraseña predecible en SQL |
| SUPERUSER / CREATEDB / CREATEROLE / REPLICATION / BYPASSRLS | No | No |
| INHERIT y membresías | NOINHERIT y ninguna membresía inicial | NOINHERIT y ninguna membresía inicial |
| CONNECT | Base revisada | Base revisada |
| CREATE persistente en base | No | Solo bootstrap temporal autorizado |
| TEMPORARY de PUBLIC | Permitido | Permitido |
| Propiedad | No propietario de base, esquemas, tablas, funciones ni tipos | Solo objetos propios de app/private/audit, nunca base o esquemas gestionados |
| Esquemas propios | Inicialmente ningún grant de objetos; USAGE y operaciones por objeto solo en futuras migraciones revisadas | Propietario de app/private/audit y su historial técnico |
| auth/storage | Sin acceso general | Sin acceso general ni mantenimiento de estos esquemas |
| private/audit | Sin acceso general | DDL del dominio y mantenimiento de historial, fuera del proceso Nest |
| RLS | Debe respetarla; no es owner ni BYPASSRLS | No es identidad de usuario; como owner es una credencial sensible de mantenimiento |

NOINHERIT por sí solo no impide SET ROLE hacia un rol del que se tenga membresía: se exige además ausencia de membresías. Los roles Auth de BirdEx serán registros/identidades verificadas, no membresías PostgreSQL de cada observador. No se concede postgres, service_role, anon, authenticated ni roles administrativos a ninguno de los dos.

Ser propietario permite alterar/eliminar objetos y políticas de esos objetos; por eso el migrator nunca es runtime. NOBYPASSRLS no convierte al propietario de tablas en una cuenta adecuada para consultas normales. [Atributos de roles](https://www.postgresql.org/docs/17/sql-createrole.html), [privilegios y propiedad](https://www.postgresql.org/docs/17/ddl-priv.html).

## 3. SQL versionado sin secretos

Archivos en back/scripts/database/, **no invocados por npm start, migraciones o Render**:

| Archivo | Responsabilidad y límites |
| --- | --- |
| 001-provision-roles.sql | Transacción: crear roles propios si faltan; validar atributos/membresías de roles existentes sin cambiar sus contraseñas; CONNECT en la base actual; revocar CREATE/TEMP directos de esos roles; comprobar privilegios heredados y acceso a esquemas; defaults en 006, ejecutado como migrator, sin grants públicos futuros |
| 002-enable-schema-bootstrap.sql | Excepción de mantenimiento: conceder temporalmente CREATE en la base a migrator antes de crear los primeros esquemas |
| 003-finish-schema-bootstrap.sql | Retirar el CREATE directo de migrator después del release, incluso cuando se quiera cerrar un intento de bootstrap fallido; revisar después privilegios efectivos |
| 004-verify-roles.sql | SELECT de atributos, membresías, permisos efectivos y propiedad; cero filas no significa aprobación |
| 005-future-grants.template.sql | Solo comentarios: plantilla revisable de USAGE y operaciones/columnas de un objeto concreto; no sentencias ejecutables ni grants a tablas inexistentes |

Los roles nuevos tienen LOGIN pero no se asigna una contraseña en el archivo. La conexión por password seguirá indisponible hasta que el responsable asigne secretos fuertes mediante canal seguro, por ejemplo un cliente autorizado con comando interactivo de contraseña o mecanismo oficial del proveedor. No guardar contraseñas en SQL, repositorio, historial de shell ni logs. El script no modifica atributos/password de roles preexistentes para hacerlos encajar: aborta si detecta incompatibilidad.

Las revocaciones directas de base afectan exclusivamente a birdex_runtime/birdex_migrator. No se revoca CREATE/TEMP/CONNECT de PUBLIC ni se cambia la ACL de auth/storage. ALTER DEFAULT PRIVILEGES está limitado al creador **birdex_migrator**, no a postgres o roles Supabase; no modifica objetos existentes ni concede permisos sobre futuras tablas a runtime. Funciones/tipos también requieren revisión de defaults. [Semántica de defaults por creador](https://www.postgresql.org/docs/17/sql-alterdefaultprivileges.html).

### PUBLIC y condiciones que pueden bloquear el aprovisionamiento

Los privilegios PostgreSQL son aditivos. TEMPORARY heredado de PUBLIC se permite: autoriza objetos temporales de sesion, no DDL persistente ni escalada administrativa. No se revoca PUBLIC ni se modifican roles internos. 001 sigue rechazando CREATE efectivo en la base, CREATE sobre esquemas no autorizados, propiedad incompatible y USAGE de esquemas protegidos.

006-migrator-defaults.sql se ejecuta autenticado como birdex_migrator: Supabase impide a la cuenta postgres modificar esos defaults sin membres?a. No se concede ninguna membres?a para resolverlo.

## 4. Bootstrap y propiedad de esquemas

CREATE SCHEMA necesita CREATE en la base. Ese permiso no se puede limitar a los nombres app/private/audit: mientras dure, migrator podría crear otros esquemas. Es una excepción temporal y sensible de mantenimiento, no un permiso permanente de ejecución.

Secuencia: 001, secretos locales separados, 006 autenticado como migrator, 002, release inicial con MIGRATION_ALLOW_SCHEMA_BOOTSTRAP=true, 003 y 004.

El runner y la migración inicial aún no aplicada ahora consultan hasSchema antes de CREATE SCHEMA. Esto evita exigir CREATE en la base cuando los esquemas ya existen después del bootstrap. El migrator propietario puede mantener sus objetos mediante privilegios de propietario, sin ese grant global de base. Si down eliminó app/private, reaplicar exige otro bootstrap revisado; no se reactiva automáticamente.

Audit y audit.birdex_migrations se conservan al revertir. Down usa RESTRICT y rechaza esquemas no vacíos; no hay CASCADE. No se transfieren propietarios de esquemas preexistentes automáticamente. Si no pertenecen a migrator, la comprobación de mantenimiento bloquea la ejecución. La creación/concesión de roles y el DDL de esquemas son fases distintas.

Excepciones futuras: instalar/mover extensiones, grants o FK hacia auth.users, funciones especiales, cambios de propietario y ACL de esquemas gestionados pueden requerir mantenimiento administrativo separado y autorización específica. No se soluciona dando al migrator membresía en postgres/service_role. PostGIS permanece en extensions, sin cambios; los tipos/funciones futuros se calificarán explícitamente y recibirán solo grants necesarios.

## 5. Comprobaciones implementadas en Nest y CLI

Nuevo role-security.ts ejecuta una consulta parametrizada de catálogos **solo de lectura** y exige todos sus indicadores:

- Identidad exacta runtime o migrator, LOGIN y atributos no administrativos.
- Ninguna membresía y no ser propietario de la base.
- Sin CREATE efectivo de base salvo la excepción CREATE del migrator en bootstrap.
- Sin CREATE ni propiedad fuera del ámbito autorizado; revisa esquemas, relaciones, rutinas y tipos.
- Sin USAGE general de auth/storage; runtime tampoco de private/audit.
- Esquemas propios existentes bajo propiedad de migrator para mantenimiento.

En producción, DatabaseModule rechaza una URL con identidad distinta de birdex_runtime **antes de abrir red**. Para la identidad esperada inicializa una sola conexión y comprueba los privilegios efectivos antes de terminar el arranque; cierra/rechaza una cuenta insegura aunque su nombre sea correcto. TypeOrmModule no duplica initialize al recibir un DataSource ya inicializado. En desarrollo se preserva el comportamiento actual; no se afirma que la cuenta local existente sea segura para producción. Sin URL y con DB_REQUIRED=false siguen disponibles las funciones sin base. Nunca se transforma un rechazo de permisos en una conexión exitosa de respaldo.

Nuevo `npm run db:roles:check`: compila, lee DATABASE_URL y verifica la identidad/permisos runtime; devuelve OK o fallo sanitizado y cierra recursos. **No se ejecutó contra Supabase en esta tarea.** No sustituye a db:check: este último confirma conexión/SELECT 1, no mínimo privilegio.

Los comandos de migración conservan conexión independiente, huella de destino, MIGRATION_ALLOW_WRITE, transacción y bloqueo de release. Ahora exigen birdex_migrator y verifican sus permisos antes de la operación, incluso show remoto. MIGRATION_ALLOW_SCHEMA_BOOTSTRAP permite exclusivamente reconocer el CREATE temporal del mantenedor; no habilita escritura ni elude la huella/otros controles. show --offline no abre conexión y continúa operativo.

No hay fallback entre DATABASE_URL y MIGRATION_DATABASE_URL. El módulo runtime no lee la variable de migración. No se invoca run/revert durante arranque. El registro queda en audit, sin acceso general del runtime.

Las comprobaciones son iniciales: no garantizan protección contra un administrador que cambie grants después ni sustituyen auditoría continua. RLS de tablas futuras no está implementada por crear roles. Cuando haya operaciones internas limitadas que requieran private/audit, deberá revisarse esa concesión y el guard expresamente, no introducir un permiso general silencioso.

## 6. Conexión Supavisor y separación de secretos

En la configuración real del proyecto se obtienen host, referencia y base. Usuarios: **birdex_runtime.PROJECT_REF** para DATABASE_URL y **birdex_migrator.PROJECT_REF** para MIGRATION_DATABASE_URL. Session Mode, puerto 5432; contraseñas codificadas porcentualmente, sin query SSL que reemplace la CA. No se incluyen URLs completas ni hosts del proyecto en esta documentación.

Se conserva DB_SSL=true, DB_SSL_CA_FILE con la CA oficial, rejectUnauthorized=true y comprobación de hostname. No se deshabilita TLS ni se inventan credenciales locales. La validación de URL permite roles personalizados y no depende de postgres como usuario obligatorio. El formato y autenticación de ambos roles deberán probarse en Supavisor después de crearlos, bajo autorización posterior. [Roles Supabase](https://supabase.com/docs/guides/database/postgres/roles).

## 7. Ensayo PostgreSQL aislado

Se comprobó la disponibilidad: docker.exe existe pero su daemon no está accesible; tampoco hay postgres/psql local en PATH. No se instala un servicio global, inicia un servicio externo ni utiliza Supabase como sustituto. **El ensayo real está pendiente.** Las pruebas unitarias/estáticas de abajo no equivalen a ejecutar PostgreSQL.

Playbook para una instancia PostgreSQL 17 temporal y de clúster dedicado, sin datos reales, cuando esté disponible:

1. Crear una base temporal únicamente en ese entorno; generar secretos aleatorios de prueba fuera de Git. No reutilizar identidades de producción ni roles de un clúster compartido.
2. Preparar allí una política de PUBLIC compatible: revisar/retirar CREATE sobre **esa base aislada** y CREATE en su esquema public, si lo concede. Esta preparación no autoriza el mismo cambio global en Supabase. Preparar esquemas auth/storage ficticios sin datos/privilegios para comprobar denegaciones, si se necesita simularlos.
3. Aplicar 001 con mantenimiento local; comprobar dos roles, flags, membresías y defaults; asignar passwords de prueba mediante canal seguro. Conectar realmente con cada LOGIN, no considerar suficiente una prueba de SET ROLE como administrador.
4. Runtime debe poder ejecutar SELECT 1 y no CREATE SCHEMA, CREATE TABLE en app/public/private/audit, CREATE TEMP TABLE, ni acceder a auth/storage. Para probar DROP, primero crear un objeto de fixture propiedad de migrator en app y comprobar que runtime no puede eliminarlo.
5. Aprobar 002 en esa base; aplicar migración mediante las APIs TypeORM preparadas, consultar historial, revertir y reaplicar. Verificar audit conservado, RESTRICT cuando app/private contengan objetos y transacción revertida si falla. No debilitar el validador Supabase para usar URLs localhost: el ensayo puede construir un DataSource específico local con el mismo catálogo/ejecutor, sin modificar producción. Si el entorno exige TLS, proporcionar su CA legítima.
6. Aplicar 003; comprobar ausencia efectiva de CREATE en migrator y que su DDL se limita a esquemas propios. Probar show y releases sobre objetos existentes sin nuevo bootstrap; no asumir permisos sobre auth/storage/extensiones.
7. RLS únicamente en fixture aislado: crear una tabla de prueba en app como migrator, insertar un dato sintético antes de activar RLS, habilitar y forzar RLS, conceder SELECT/INSERT sobre esa tabla y USAGE app a runtime, y crear una política de prueba USING(false) WITH CHECK(false). Runtime debe ver cero filas y fallar al insertar. SET row_security=off no debe darle acceso; una cuenta sin BYPASSRLS debe recibir denegación, no los datos. No reutilizar esa política como diseño de autorización de producción.
8. Comprobar aislamiento también después de intentos fallidos, limpiar exclusivamente fixtures/instancia local y registrar los resultados. No ejecutar ninguno de estos pasos en Supabase sin aprobación independiente.

Pendientes reales: compatibilidad del creador de roles/default privileges de Supabase, efecto de PUBLIC, autenticación de roles personalizados en Supavisor, ownership/grants gestionados y comportamiento de RLS/DDL con PostgreSQL 17. Una prueba local exitosa tampoco certificará todos esos aspectos del proveedor.

## 8. Pruebas ejecutadas y archivos

| Validación | Resultado |
| --- | --- |
| npm run build | Correcto, Node 24/ESM; incluye role-check.js y controles en runtime/CLI |
| npm run lint | Correcto, sin advertencias |
| npm test | 13 archivos, **98 pruebas aprobadas** |
| npm run test:e2e | 1 archivo, **6 pruebas aprobadas**; /api/health y CORS conservados |
| Seguridad de código | Identidad previa a conexión, matriz de indicadores efectivos, rechazo de cada indicador inseguro/faltante, cierre ante fallo y ausencia de doble inicialización |
| SQL de aprovisionamiento | Revisión estática de alcance, atributos, ausencia de contraseñas/grants amplios y respeto de esquemas gestionados; no ejecución SQL |
| Migraciones | Rol dedicado, guards de escritura/destino, plan offline, hasSchema y conservación de RESTRICT/historial, probados sin servidor |
| Credenciales | Inspección local solo de indicadores; runtime esperado aún no configurado y URL migrator ausente; .env no modificado |
| PostgreSQL aislado / RLS real | **Pendiente**: Docker sin daemon y sin PostgreSQL local disponible; no reemplazado por Supabase |
| Supabase | No conexiones, SQL, aprovisionamiento ni migraciones durante esta entrega |

Las 104 pruebas son de código/HTTP con mocks de catálogos y SQL capturado, no 104 verificaciones reales de permisos PostgreSQL. El ensayo con los dos LOGIN, denegaciones CREATE/DROP, RLS, aplicación/reversión y reaplicación sigue pendiente.

Archivos nuevos: scripts/database/001–005, role-security.ts/spec.ts, role-check.ts y provisioning-sql.spec.ts. Cambios: DatabaseModule y sus pruebas, CLI/config de migración, runner y primera migración **aún no aplicada** con sus pruebas, package.json, .env.example y esta documentación. No cambian dependencias, lockfile, Angular ni .env. Se mantienen los cambios pendientes de 10B.3A, sin descartarlos.

## 9. Render y próximos pasos autorizados

Antes de despliegue, configurar en el Web Service solo DATABASE_URL de birdex_runtime, NODE_ENV=production, CORS/PORT, DB_POOL_MAX pequeño (3 inicialmente), DB_SSL=true y CA oficial en archivo disponible mediante DB_SSL_CA_FILE. Una ruta relativa se resuelve desde back; no pegar certificados o secretos en el bundle público. DB_REQUIRED=true cuando la base sea obligatoria.

No colocar MIGRATION_DATABASE_URL, flags de escritura/bootstrap ni credenciales administrativas en el servicio Nest habitual. Usarlas solo en release separado y autorizado, con destino revisado, secretos de corta exposición y posterior retiro de permisos/flags temporales. Variables Auth futuras siguen sin usarse; nunca son credenciales PostgreSQL ni claves service-role generales para dominio. Render continúa sin migraciones al arrancar; no se despliega en esta entrega.

Antes de crear roles en Supabase: revisar los SQL, resolver PUBLIC/default privileges sin afectar roles del proveedor, completar ensayo aislado, aprobar el mantenimiento, crear/proteger identidades, revisar bootstrap temporal y propiedad, y solo entonces cambiar las URLs locales/de servicio. Cualquier modificación de permisos internos requiere aprobación aparte. La configuración local actual no se transforma automáticamente en mínimo privilegio.

Estado: código y propuestas implementados; pruebas de código locales ejecutadas; SQL de roles, migraciones y ensayo PostgreSQL **pendientes de aplicar/verificar**. No se inició otra etapa ni se hizo commit/push.
