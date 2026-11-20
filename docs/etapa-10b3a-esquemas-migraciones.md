# Etapa 10B.3A — Esquemas y migraciones TypeORM

Fecha: 18 de noviembre de 2026. **Infraestructura preparada; ninguna migración aplicada a Supabase.**

## 1. Alcance y auditoría

Se revisaron [10A](etapa-10a-arquitectura-datos.md), [10B.1](etapa-10b1-preparacion-deploy.md) y [10B.2](etapa-10b2-conexion-supabase.md). Se conserva TypeORM 1.1.3 con @nestjs/typeorm 12.0.3, pg 8.23.1, Nest 12.5.0, TypeScript 6.0.3, Node 24.21.0 y ESM/NodeNext. No se añaden dependencias ni modifican lockfiles.

La configuración de conexión sigue centralizada en readDatabaseConfig/postgresOptions: Session Mode 5432, CA oficial local, rejectUnauthorized=true, verificación de hostname, timeouts, logging=false y sincronización/migraciones automáticas desactivadas. La conexión de mantenimiento reutiliza esa validación/TLS y fija pool=1. No modifica DATABASE_URL, certificados, .env ni credenciales existentes.

Se preparan solamente esquemas y registro técnico de migraciones para un release futuro. No hay entidades/tablas funcionales, cambios de Auth/Storage/PostGIS, frontend, rutas ni funcionalidades comunitarias. Actualización de 10A limitada a publicación voluntaria inmediata y moderación posterior, con privacidad predeterminada y autorización desde Nest.

## 2. Archivos y estructura

```text
back/src/database/
  database-config.ts                  # conexión/TLS existentes, reutilizados
  database.module.ts                  # runtime existente, sin migraciones cargadas
  migration-config.ts                 # conexión dedicada, destino y guards
  migration-data-source.ts            # fábrica de DataSource sin efectos al importar
  migration-operations.ts             # estado de lectura y release controlado
  migration-cli.ts                    # entrada ESM compilada, errores sanitizados
  migrations/
    1794960000000-create-birdex-schemas.ts
```

También se añaden migration-config.spec.ts, migration-operations.spec.ts y la prueba de SQL de la migración inicial. Se modifican back/package.json, back/.env.example y docs/etapa-10a-arquitectura-datos.md; se crea este documento. AppModule, DatabaseModule, main.ts y render.yaml no cambian: ningún arranque llama al ejecutor.

MIGRATIONS es una lista explícita de clases importadas con extensión .js en ESM. Evita cargar simultáneamente archivos .ts/.js o pruebas mediante globs. Compila a dist/database/migrations; cada migración futura requerirá timestamp de 13 dígitos, nombre único, SQL revisado y registro en la lista. No modificar una migración ya aplicada: añadir otra.

## 3. Comandos y protección

Desde back, con Node 24:

| Comando | Operación |
| --- | --- |
| npm run db:migration:show -- --offline | Compila, carga clases y lista el plan sin leer credenciales ni conectar; no afirma estado remoto |
| npm run db:migration:show | Compila y consulta historial con MIGRATION_DATABASE_URL, en transacción de solo lectura |
| npm run db:migration:run | Release explícito protegido; aplica pendientes usando MigrationExecutor de TypeORM |
| npm run db:migration:revert | Release protegido; revierte la última aplicada cuando su down sea seguro |

Todos resuelven dist/database/migration-cli.js mediante el script del backend. La fábrica compilada es dist/database/migration-data-source.js; no se necesita ts-node ni un loader ESM adicional. El script CLI usa las APIs reales executePendingMigrations/undoLastMigration de la versión instalada, no comandos de otra versión. No es un archivo default DataSource para invocar directamente el CLI genérico de TypeORM; las entradas soportadas son los scripts anteriores.

**Importante:** el código instalado de TypeORM 1.1.3 llama a createMigrationsTableIfNotExist desde showMigrations. Por eso no se utiliza el show nativo para consultar un destino vacío. Nuestra consulta usa hasTable y SELECT dentro de SET TRANSACTION READ ONLY: si falta historial lo informa sin crear esquemas/tablas. `[ ]` significa no registrada en ese destino; `[X]`, registrada; `[-]` offline significa estado remoto desconocido.

La operación de escritura valida antes de construir DataSource:

1. MIGRATION_ALLOW_WRITE=true, definido solo para un release autorizado.
2. MIGRATION_DATABASE_URL presente; **sin fallback a DATABASE_URL**.
3. Si la identidad de aplicación está configurada, el rol de mantenimiento debe diferir; cambiar solo contraseña o proyecto no convierte el mismo nombre de rol en una separación válida.
4. Fingerprint del destino coincidente con MIGRATION_TARGET_FINGERPRINT revisado.

El fingerprint SHA-256 incluye host, puerto, base y referencia de proyecto extraída de la identidad del pooler; no incluye contraseña ni depende de ella. show imprime la huella sin imprimir URL, hostname o usuario. El operador debe verificar privadamente el proyecto/base de la URL antes de confirmar esa huella: no basta con copiarla de un destino desconocido. Es protección contra accidentes, no reemplaza permisos PostgreSQL, revisión o autorización humana.

Dentro del release se reserva un QueryRunner y transacción única. pg_try_advisory_xact_lock evita releases concurrentes que utilicen este mismo mecanismo. El bloqueo y todas las operaciones usan la misma sesión; se liberan al commit/rollback. No coordina herramientas externas que ignoren ese bloqueo.

Errores de configuración/conexión/SQL/cierre tienen salida CLI sanitizada y exit code 1; nunca se imprimen URLs, parámetros, errores nativos o SQL fallido. No usar el CLI genérico para eludir los guards o volver a habilitar logging de consultas con credenciales.

## 4. Historial técnico y bootstrap

Registro de aplicadas: **audit.birdex_migrations**, gestionado por TypeORM (id, timestamp, name). Es una tabla técnica futura, no una entidad funcional. Runtime conserva entities/migrations vacíos y no consulta/crea esta tabla.

Como TypeORM necesita un esquema existente antes de crear su historial, el release run prepara audit y revoca acceso PUBLIC en la **misma transacción externa** antes de invocar MigrationExecutor. El ejecutor recibe ese QueryRunner activo y transaction=all; historial, bootstrap y migraciones se confirman juntos o se revierten. Esta preparación tampoco se ejecutó sobre Supabase.

La consulta show nunca hace bootstrap. revert comprueba existencia de historial antes de llamar a TypeORM, para no crearlo en una base vacía.

## 5. Primera migración revisable

Clase: CreateBirdexSchemas1794960000000. up contiene SQL explícito para cada nombre constante:

```sql
CREATE SCHEMA IF NOT EXISTS "app";
REVOKE ALL ON SCHEMA "app" FROM PUBLIC;
CREATE SCHEMA IF NOT EXISTS "private";
REVOKE ALL ON SCHEMA "private" FROM PUBLIC;
CREATE SCHEMA IF NOT EXISTS "audit";
REVOKE ALL ON SCHEMA "audit" FROM PUBLIC;
```

| Esquema | Destino futuro |
| --- | --- |
| app | Usuarios/perfiles, catálogo, registros, listas, preferencias y proyecciones autorizadas |
| private | Originales geográficos y procesos internos restringidos |
| audit | Trazabilidad administrativa/seguridad e historial técnico de migraciones |

No modifica auth, storage, extensions, tablas existentes o extensiones. No crea roles ni concede privilegios a anon/authenticated/service_role. CREATE IF NOT EXISTS permite repetir preparación; REVOKE PUBLIC es deliberado y debe revisarse si ya hubiera esquemas preexistentes con esos nombres. Idempotencia no acredita que el esquema encontrado tenga propietario/grants correctos: eso requiere inspección previa.

### Reversión conservadora

down ejecuta DROP SCHEMA IF EXISTS private RESTRICT y luego app RESTRICT. Rechaza esquemas con objetos: no hay CASCADE ni eliminación de tablas/dependencias. La transacción revierte los cambios parciales si falla. **audit y su historial se conservan intencionadamente**; no se destruye auditoría para aparentar una reversión completa.

Antes de revertir, comprobar propietario, inexistencia de objetos, dependencias, permisos y si los esquemas preexistían fuera de esta migración. No restaura grants anteriores ni elimina audit; esos cambios requerirían una revisión/migración posterior expresamente autorizada. Consultar [DROP SCHEMA / RESTRICT de PostgreSQL 17](https://www.postgresql.org/docs/17/sql-dropschema.html).

## 6. Roles, permisos y RLS pendientes

- **Mantenimiento:** rol independiente con CONNECT y CREATE en la base para preparar esquemas, propiedad de objetos propios y capacidad de mantener historial; acceso técnico limitado a lo necesario para los releases. No recibe propiedad de auth/storage ni permisos de administración Supabase por esta etapa.
- **Runtime Nest:** rol sin superuser/BYPASSRLS, distinto del propietario; CONNECT y USAGE/grants por objeto estrictamente necesarios cuando existan tablas. No CREATE en base/esquemas ni permisos de migración. Acceso a private/audit solo para operaciones de servidor concretas, no lectura general administrativa.
- **Usuarios Auth:** identidades auth.users/JWT verificadas por Nest; no son roles PostgreSQL individuales ni autorización del frontend. No crear contraseñas paralelas ni modificar Auth interno.
- No usar service_role como acceso general al dominio, ni conceder PUBLIC/anon/authenticated acceso a los esquemas propios. REVOKE PUBLIC no elimina grants específicos ya existentes: revisar estos y default privileges antes del release real.
- Mantener private y audit fuera de esquemas expuestos de Supabase Data API; comprobar la lista en el panel antes de aplicar, sin modificarla automáticamente. No asumir que RLS por sí sola oculta tablas o sustituye permisos de esquema.
- Futuras tablas personales: RLS deny-by-default, políticas por propietario/DTO seguro, FORCE RLS donde corresponda y contexto verificado transaccional sin fugas entre conexiones. No se inventan políticas para tablas inexistentes en esta etapa.
- Historial técnico: revisar default privileges del rol migrador para que tablas nuevas no hereden grants amplios. El acceso al esquema audit queda reservado; conceder solo al mantenedor lo necesario. Diseñar retención/protección de futuras tablas de auditoría aparte del historial de TypeORM.

La consulta de catálogos realizada detectó que la conexión de aplicación actual es privilegiada (por identidad administrativa, superuser o BYPASSRLS). **No se asume mínimo privilegio ni se habilita producción de dominio con esa cuenta.** No se alteró ninguna credencial ni rol. Debe aprovisionarse/configurarse la separación por un responsable antes de persistencia real; no se crean roles automáticamente en esta subetapa.

## 7. Variables y PostGIS

| Variable | Uso |
| --- | --- |
| DATABASE_URL | Runtime Nest; no fallback DDL |
| MIGRATION_DATABASE_URL | Solo mantenimiento; actualmente no configurada localmente |
| MIGRATION_ALLOW_WRITE | false por defecto/ejemplo; true solo en release autorizado |
| MIGRATION_TARGET_FINGERPRINT | Vacía inicialmente; huella verificada del destino para run/revert |
| DB_SSL / DB_SSL_CA_FILE | TLS verificado y CA oficial existentes, compartidos sin duplicar implementación |
| DB_POOL_MAX | Runtime existente; mantenimiento fuerza 1 para sesión/control de concurrencia |

No se modifica .env. Los ejemplos no contienen credenciales. No copiar el rol actual de aplicación a MIGRATION_DATABASE_URL ni crear un fallback administrativo para superar el guard. Mantener credenciales de release fuera del servicio runtime y de bundles Angular.

PostGIS permanece en extensions. En futuras migraciones, usar nombres calificados: extensions.geography(Point,4326), extensions.geometry y funciones como extensions.ST_DWithin. Conceder USAGE de extensions y funciones necesarias de forma limitada cuando corresponda; no mover/recrear extensión, no asumir search_path que incluya esquemas editables por terceros. Aquí installExtensions=false y no se ejecuta SQL de PostGIS.

## 8. Validaciones y límites

| Validación | Resultado |
| --- | --- |
| npm run build | Correcto; CLI, fábrica y primera migración .js en dist/database, compatibles con ESM |
| npm run lint | Correcto, sin advertencias |
| npm test | 11 archivos, **70 pruebas aprobadas** |
| npm run test:e2e | 1 archivo, **6 pruebas aprobadas**; health/CORS sin cambios |
| npm run db:migration:show -- --offline | Correcto; una migración registrada en código, estado remoto no consultado por este comando |
| CLI compilado desde raíz del monorepo | Plan offline correcto; imports de fábrica/migración resueltos |
| run/revert compilados con escritura deshabilitada | Exit code 1 antes de construir conexión; comprobación negativa con variables de proceso aisladas, sin DDL |
| Configuración y SQL en pruebas | Separación de roles, sin fallback, TLS, flags, fingerprint, readonly show, bloqueo, rollback/cierre y SQL limitado a esquemas propios |
| Catálogos Supabase, solo lectura | Tres esquemas y registro técnico ausentes; conexión de aplicación privilegiada detectada |
| PostgreSQL aislado | No disponible; ejecución/reversión nativas pendientes, no simuladas como éxito |
| Revisión de alcance | Sin cambios frontend/lockfiles/arranque; .env/certificados ignorados y sin nuevos secretos |

Consulta real **solo de lectura** usando la conexión existente de aplicación, separada de los comandos DDL: pg_namespace/to_regclass confirmaron app=false, private=false, audit=false, historial=false. No se ejecutó run/revert ni bootstrap contra Supabase. Las invocaciones negativas del CLI se bloquearon antes de crear conexiones. La migración inicial permanece sin aplicar. La falta de credenciales de migración impide consultar su estado mediante show remoto dedicado; no se sustituyeron silenciosamente por las de aplicación. El plan offline se verificó sin conectar.

Se detectó docker.exe pero no un daemon PostgreSQL/Docker local disponible; tampoco psql/postgres locales en PATH. No se arrancó ni creó un servicio externo. Por tanto **no hay ensayo real local de aplicación/reversión**. Pruebas unitarias capturan SQL y mockean el ejecutor; no equivalen a probar DDL, grants, permisos Supabase o rollback nativo en PostgreSQL 17. Queda pendiente un ensayo aislado antes de autorizar el release real.

## 9. Revisión antes de una ejecución futura

1. Revisar SQL y la conservación intencional de audit en down; comprobar esquemas preexistentes y respaldo.
2. Preparar roles independientes y corregir runtime privilegiado, sin reutilizar credenciales de mantenimiento.
3. Configurar conexión de mantenimiento, CA, destino exacto y grants/default privileges. Verificar exclusión Data API y no exposición de private/audit.
4. Probar run/show/revert y rechazo RESTRICT en PostgreSQL aislado; confirmar atomicidad de bootstrap/historial y concurrencia.
5. Consultar show dedicado de solo lectura, revisar el destino privadamente y registrar la huella.
6. **Obtener autorización antes de aplicar a Supabase**. Solo entonces habilitar temporalmente MIGRATION_ALLOW_WRITE y fingerprint para un único proceso de release.
7. Revisar historial/resultado; retirar flags de escritura del entorno normal. No añadir comandos de migración a start/start:prod o Render.

No se solicita aprobación para escribir ahora: la ejecución real queda expresamente fuera de esta entrega. Sin commit, push ni comienzo de otra etapa.
