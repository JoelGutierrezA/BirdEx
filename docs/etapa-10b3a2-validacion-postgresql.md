# Etapa 10B.3A.2 — Validación aislada de PostgreSQL

Fecha local: 18 de noviembre de 2026. **Ensayo real aprobado en PostgreSQL 17.12; Supabase real no fue utilizado ni modificado.**

## 1. Resultado

Los roles, SQL de aprovisionamiento y ejecutor TypeORM existentes superaron **16 grupos de comprobaciones reales**, repetidos en un segundo clúster efímero nuevo. Se aplicó, revirtió y reaplicó la migración inicial; se verificaron permisos mediante conexiones LOGIN independientes, RLS y fallos controlados. Ambos ensayos terminaron con limpieza correcta.

También pasaron build, lint y las 104 pruebas backend existentes. Estas últimas siguen siendo pruebas de código/HTTP; no se confunden con las comprobaciones reales PostgreSQL descritas aquí.

No se autoriza ni ejecuta ninguna operación sobre Supabase como consecuencia de este resultado.

## 2. Entorno utilizado

| Componente | Valor comprobado |
| --- | --- |
| Docker Engine local | 29.2.1, Docker Desktop con motor Linux |
| PostgreSQL | 17.12 (Debian 17.12-1.pgdg13+1), imagen oficial postgres:17.12 |
| Cliente de ensayo | Node v24.21.0 en imagen node:24.21.0-bookworm-slim |
| TypeORM / pg | 1.1.3 / 8.23.1, dependencias existentes del backend |
| Base | Exclusiva y aleatoria por ejecución, prefijo birdex_rehearsal_ |
| Red | Docker --internal, contenedores exclusivos y **sin puertos publicados** |
| TLS | Certificado/clave X.509 v3 de prueba, CA temporal por ejecución, rejectUnauthorized=true y SAN del alias interno |
| Autenticación | Passwords aleatorios de 32 bytes por LOGIN, SCRAM-SHA-256 en las conexiones de ensayo |
| Datos | PGDATA en tmpfs; sin volúmenes de datos de usuario |
| PostGIS | No instalado: estas pruebas no requieren operaciones espaciales |

Digest observado PostgreSQL: `sha256:58b1ad1807d86ca43d0e37fded9f0a899a7ab8763fa9576a63059a52de223e1b`.

Digest observado Node: `sha256:d6aa754f16b3197301076f047b5def2f02ea1dbbc2ca920407d46d7ec7f87b20`.

Docker estaba instalado pero detenido. Se inició el Docker Desktop existente mediante su CLI, sin instalar servicios globales ni contratar/crear servicios externos. Se descargaron las dos imágenes oficiales al caché local. Había una carpeta PostgreSQL 15 residual con datos, pero sin postgres/initdb/pg_ctl/psql ejecutables: no se utilizó, abrió ni modificó ese contenido.

Antes del primer SQL de escritura del ensayo, el cliente verificó base exacta generada, identidad administrativa de ese contenedor, server_version_num=170012 y sesión TLS activa. La CA temporal exclusiva y el hostname interno validado vinculan el cliente al servidor recién creado. El orquestador verifica etiquetas únicas, contexto Docker local y red interna.

## 3. Reutilización y archivos

Se revisaron [10B.3A](etapa-10b3a-esquemas-migraciones.md) y [10B.3A.1](etapa-10b3a1-roles-permisos.md). Se ejecutaron los archivos existentes 001-provision-roles.sql, 002-enable-schema-bootstrap.sql, 003-finish-schema-bootstrap.sql y 004-verify-roles.sql. La plantilla 005 solo contiene comentarios y no se aplica.

Se reutilizaron postgresOptions, createPostgresDataSource, MIGRATIONS, migrationOperation y assertRoleSecurity compilados del backend. No se duplicaron las clases de migración ni las reglas de privilegios, y no se debilitó el validador de URL Supabase para aceptar localhost. El adaptador de prueba construye explícitamente la conexión al alias interno con las opciones TLS y de seguridad comunes.

Cambios de esta entrega:

- back/scripts/database/rehearse-postgresql.mjs: orquestación local opt-in, secretos/CA efímeros, montajes mínimos y limpieza comprobada.
- back/scripts/database/rehearse-postgresql-runner.mjs: comprobaciones de PostgreSQL desde un contenedor Node en la misma red interna.
- back/package.json: comando técnico db:rehearse:isolated, sin dependencias nuevas.
- docs/etapa-10b3a2-validacion-postgresql.md: este informe.

**No se modificaron los SQL de roles, las migraciones ni la configuración productiva:** no se detectaron defectos en ellos durante las ejecuciones reales. Se conservaron los cambios pendientes de etapas anteriores. No cambia Angular, Auth, modelo de datos, secretos o lockfile.

## 4. Pruebas de roles y permisos

| Comprobación real | Resultado |
| --- | --- |
| Aprovisionar con el TEMPORARY heredado de PUBLIC inicial | 001 rechazó la condición insegura; ROLLBACK dejó ambos roles sin crear |
| Adaptar ACL exclusivamente en la base temporal | Se retiró CREATE/TEMPORARY de PUBLIC para esa base y CREATE de public; ninguna política del proveedor fue tocada |
| Ejecutar 001 y repetir sobre roles ya creados | Correcto; sin passwords en SQL versionado ni cambios de atributos incompatibles |
| Conectar con birdex_runtime y birdex_migrator | Dos autenticaciones reales independientes y TLS activo; no se sustituyeron por SET ROLE desde superusuario |
| Atributos/membresías/propiedad | assertRoleSecurity aprobó todos los indicadores esperados; sin superusuario, CREATEDB, CREATEROLE, REPLICATION, BYPASSRLS, herencia ni membresías administrativas |
| Runtime CREATE SCHEMA y CREATE TEMP TABLE | Denegados con SQLSTATE 42501 |
| Runtime CREATE/ALTER/DROP sobre tablas y esquemas | Denegados, incluso con un objeto real propiedad de migrator como objetivo |
| Escalada con SET ROLE postgres/migrator, GRANT de membresía y ALTER ROLE | Denegada con 42501 |
| Runtime SELECT/UPDATE en private/audit y acceso a auth/storage ficticios | Denegado con 42501 |
| Migrator con bootstrap retirado | Sin CREATE en base; no pudo crear esquemas externos, tablas en public/auth ni leer el fixture de storage |
| Mantenimiento dentro de app/private/audit | Permitido como propietario; se crearon y eliminaron exclusivamente fixtures |
| Grants futuros expresos | Runtime pasó de SELECT denegado a SELECT permitido solo en la tabla concedida; INSERT continuó denegado |
| Grants de anon/authenticated | Ambos sin SELECT en la tabla de prueba, sin concesión automática |

Se crearon esquemas/objetos auth y storage **ficticios dentro del clúster temporal**, propiedad del administrador local, para comprobar denegaciones. No son esquemas gestionados de Supabase y no demuestran todas las particularidades de sus permisos reales.

### PUBLIC: prueba negativa deliberada

Además del rechazo inicial de TEMPORARY, se inyectó un GRANT CREATE ON SCHEMA app TO PUBLIC exclusivamente en el fixture. El guard detectó el privilegio indebido. Se reprodujo que runtime podía crear y eliminar su propio objeto mientras existía ese grant heredado, confirmando que NOINHERIT y un REVOKE directo al rol no anulan PUBLIC.

Después se retiró ese grant, se eliminó el objeto y se volvió a comprobar que runtime no podía crear tablas y que assertRoleSecurity aprobaba la situación segura. Esta inyección no representa el estado final ni autoriza cambios globales en el proyecto real.

## 5. Aplicación, reversión y reaplicación

Se ejecutó el MigrationExecutor real de TypeORM a través de migrationOperation, no un mock:

1. show devolvió la migración pendiente y no creó audit.birdex_migrations ni esquemas.
2. 002 concedió el CREATE temporal de bootstrap únicamente al migrator local.
3. run aplicó CreateBirdexSchemas1794960000000: aparecieron app/private/audit, bajo la propiedad esperada, y una entrada en audit.birdex_migrations.
4. show reconoció la entrada aplicada.
5. revert eliminó app/private vacíos y la entrada aplicada; **conservó audit y la tabla técnica**, conforme al down conservador existente.
6. run reaplicó la migración y devolvió una aplicada. Otro run devolvió cero aplicadas, sin duplicar historial.
7. 003 retiró CREATE en base. El guard de migrator aprobó el estado sin bootstrap y otro run sin pendientes funcionó sin necesitar ese permiso.
8. Con una tabla fixture dentro de app, revert falló por RESTRICT. Se verificó el rollback: private seguía existiendo y la entrada de historial se conservaba. No se perdió ningún objeto de prueba.

No se utilizó synchronize, no se ejecutaron migraciones automáticas al arrancar Nest y no se cargó una conexión real del .env.

## 6. RLS real en fixture

En una tabla de prueba local se insertó un dato sintético antes de habilitar/forzar RLS. Se concedieron SELECT/INSERT y USAGE app de forma explícita al runtime; la política de ensayo tenía USING(false) y WITH CHECK(false).

- El administrador comprobó que había una fila real.
- Runtime obtuvo cero filas por SELECT y denegación por INSERT.
- SET row_security=off no permitió leer: la consulta fue denegada.
- Runtime no pudo desactivar RLS mediante ALTER TABLE.
- Se restauró row_security=on y el guard de privilegios siguió aprobando el rol.

Esta política solo es un instrumento de ensayo. No se incorporó a tablas funcionales ni constituye el diseño de autorización por propietario futuro. El migrator propietario sigue siendo una credencial sensible capaz de mantener políticas; no debe usarse para peticiones ordinarias.

## 7. Problemas del entorno y correcciones

1. **Motor Docker detenido:** se inició la instalación existente. No fue necesario instalar PostgreSQL globalmente ni utilizar los datos residuales de PostgreSQL 15.
2. **Certificado temporal del fixture:** el primer método con OpenSSL antiguo no produjo una CA X.509 v3 utilizable y el contenedor no arrancó con ella. Se corrigió el generador de ensayo para usar configuración v3 explícita, SAN y validación X509Certificate antes de iniciar el servidor. No se sustituyó ni modificó la CA oficial de Supabase; no se desactivó la verificación TLS.
3. **Publicación de puerto en red interna:** el entorno Docker no asignó el mapeo solicitado. Se corrigió la topología de ensayo: cliente Node y PostgreSQL dentro de la misma red interna, sin publicar puertos. No se abrió una red con salida externa para superar el impedimento. La [documentación de redes Docker](https://docs.docker.com/reference/cli/docker/network/create/) describe el aislamiento de redes internas.

Los intentos fallidos previos al arranque del servidor no ejecutaron las pruebas SQL y también terminaron con limpieza correcta. Tras las correcciones de infraestructura se completaron dos ensayos íntegros, ambos con 16 grupos aprobados. No hubo correcciones necesarias en los SQL o lógica de migraciones de BirdEx.

## 8. Protección del entorno real y limpieza

El comando exige BIRDEX_ISOLATED_REHEARSAL=1 y rechaza DATABASE_URL/MIGRATION_DATABASE_URL no vacías en su entorno de proceso. **Nunca carga back/.env.** El contenedor ejecutor solo recibe dist, node_modules, scripts de ensayo y package.json como montajes de solo lectura; no recibe .env, la CA real ni archivos de credenciales reales.

Los passwords son nuevos, aleatorios y exclusivos del clúster temporal. Se pasan por archivos temporales montados, no por argumentos o variables Docker con su contenido. Los SQL de creación de password solo existen en memoria durante el fixture. La CA/clave también son efímeras y no se agregan a almacenes de confianza del sistema.

El contexto Docker debe usar un endpoint local npipe/unix; se rechazan destinos remotos. Se verifica red internal=true y ausencia de puertos publicados. Todas las conexiones PostgreSQL del ensayo apuntan a un alias de esa red, con base y certificado únicos verificados. Resultado: **cero conexiones a Supabase y cero cambios en producción**.

Al terminar se eliminaron tablas fixture, se cerraron todos los DataSource y se destruyeron contenedores, red, tmpfs y archivos de secretos/certificados temporales. La limpieza identifica recursos por nombre y etiqueta aleatorios propios; no usa prune ni borra contenedores de terceros. Las eliminaciones de archivos validan la ruta absoluta dentro de tmp del workspace. Se comprobó que no quedaron contenedores/redes de ensayo.

Docker Desktop permanece disponible y las imágenes quedan en su caché local; no hay una base de ensayo funcionando. Solo se conserva un informe sanitizado en tmp/etapa-10b3a2-result.json, ignorado por Git, además de este documento versionable. No contiene passwords, tokens, URLs ni datos de producción.

## 9. Validaciones backend y reproducción

| Validación | Resultado |
| --- | --- |
| Build NestJS con Node 24 | Correcto |
| Lint | Correcto, sin advertencias |
| Pruebas unitarias/seguridad existentes | 13 archivos, **98 pruebas aprobadas** |
| Pruebas e2e existentes | 1 archivo, **6 pruebas aprobadas** |
| node --check de ambos scripts nuevos | Correcto |
| Ensayo real PostgreSQL | **16 grupos aprobados, dos ejecuciones completas en clústeres nuevos** |
| Limpieza | Correcta en ambas ejecuciones completas |

Para repetir, con Docker local operativo, Node 24 y OpenSSL ya instalado:

```powershell
docker pull postgres:17.12
docker pull node:24.21.0-bookworm-slim
Set-Location back
$env:DATABASE_URL = ''
$env:MIGRATION_DATABASE_URL = ''
$env:BIRDEX_ISOLATED_REHEARSAL = '1'
npm.cmd run db:rehearse:isolated
```

Las asignaciones son temporales para esa consola y no editan .env. El script usa por defecto el OpenSSL existente de Git para Windows; puede indicarse una ruta local alternativa mediante BIRDEX_TEST_OPENSSL. Si faltan motor, imágenes o herramientas, falla en lugar de instalar servicios o conectar una base externa. No ejecutar este comando para administrar el proyecto real.

## 10. Limitaciones y pasos pendientes

Este resultado confirma el comportamiento observado en PostgreSQL 17.12 aislado. No acredita las membresías/defaults, privilegios administrativos restringidos o autenticación de roles personalizados de Supabase/Supavisor, ni exposición de Data API en el proveedor. No se probaron funciones espaciales, migraciones de dominio futuras ni autorización con Supabase Auth.

Los cambios reales siguen requiriendo revisión de PUBLIC, roles independientes, CA/configuración del proveedor, destino y aprobación específica. Nada en este ensayo concede autorización para aplicar los SQL o migraciones a Supabase. No se realizó commit/push ni se inició otra etapa.
