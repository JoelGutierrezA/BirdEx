# Tablas iniciales en Supabase BirdEx

Actualización 2026-11-19: el bloqueo de FK descrito en el informe histórico siguiente está resuelto. El usuario creó la relación y TypeORM registró `LinkSupabaseUsers1795046400001` una sola vez, sin recrearla. Véase [reconciliación confirmada](resolver-fk-supabase-auth.md).

Fecha: 2026-11-19. Implementación aplicada al proyecto `qpyqvadoguqgnmokpsre`, base `postgres`, mediante Supavisor Session Mode 5432 y TLS con CA y nombre de servidor verificados.

## Resultado real y bloqueo pendiente

Se crearon **14 tablas propias**, con **89 restricciones validadas**, sin insertar cuentas, especies, geografía ni observaciones ficticias. Solo se insertaron los dos códigos funcionales autorizados: `usuario` y `administrador`.

La relación física `app.users.id → auth.users.id` **todavía no está aplicada**. Supabase permite a la cuenta de mantenimiento referenciar `auth.users`, pero esa cuenta **no tiene grant option** sobre el esquema `auth` ni sobre `auth.users.id`, y no puede asumir `supabase_auth_admin`. Por tanto, no puede delegar los permisos al migrador. El primer intento de migración se revirtió íntegramente; luego se separó la FK para continuar con las tablas propias.

No se crearon cuentas ni endpoints de escritura. Hasta resolver la FK y verificar Auth, no debe habilitarse el alta de usuarios en estas tablas. No se declara completada la vinculación con Supabase Auth.

## Migraciones

| Migración | Estado real |
| --- | --- |
| `CreateBirdexSchemas1794960000000` | Aplicada previamente |
| `CreateInitialDomain1795046400000` | Aplicada en esta entrega |
| `LinkSupabaseUsers1795046400001` | Pendiente: permisos del proveedor |

El ejecutor TypeORM existente mantuvo el bloqueo de migraciones y la transacción. La aplicación se limitó explícitamente a la migración de dominio, sin intentar ejecutar la dependencia Auth bloqueada. Se usó exclusivamente `MIGRATION_DATABASE_URL` para DDL de dominio. La cuenta de mantenimiento solo comprobó el destino y gestionó permisos mínimos de dependencias.

No se modificó una migración ya aplicada: el primer intento de dominio falló y se revirtió antes de separar la FK. El historial final tiene dos entradas. `synchronize` y `migrationsRun` permanecen en `false`.

Los métodos `down` nuevos rechazan una reversión destructiva. Una corrección futura requiere una migración revisada que preserve los datos.

## Tablas y relaciones

Todas pertenecen a `birdex_migrator` en `app`.

| Tabla | Relaciones y propósito |
| --- | --- |
| `roles` | PK `code`, CHECK que admite exclusivamente `usuario` y `administrador` |
| `users` | UUID; username ASCII de 3–40 caracteres; normalización calculada y única; estado; `role_code` FK con default `usuario`; timestamps. Sin contraseña ni correo duplicado. FK Auth pendiente |
| `profiles` | PK/FK `user_id`; nombre público, biografía, UUID de avatar opcional, país y área administrativa; visibilidad `private` por defecto |
| `user_preferences` | PK/FK `user_id`; región opcional; nuevos avistamientos `private` y ubicación `hidden` por defecto |
| `species` | UUID, slug único compatible conceptualmente con rutas actuales, nombres, familia, descripción, timestamps y estados `active`, `hidden`, `archived`; default editorial `hidden` |
| `species_taxon_refs` | FK especie; proveedor, identificador, procedencia, URL y revisión; unicidad de proveedor/identificador |
| `habitats` | UUID, código único, nombre y descripción |
| `species_habitats` | PK compuesta y FKs; índice único parcial para como máximo un hábitat principal por especie |
| `countries` | Código ISO alpha-2 como PK; formato de dos letras mayúsculas, nombre y estado. No restringido a Chile |
| `admin_areas` | País, código único por país, nivel y padre opcional; FKs compuestas preservan país y nivel del padre |
| `places` | País y división coherentes, nombre, tipo, estado, fuente obligatoria y punto PostGIS opcional |
| `species_distribution` | Especie y país; opcionalmente área o lugar, fuente y fecha. Distribución editorial, sin observaciones de usuarios |
| `conservation_assessments` | Especie, etiqueta, alcance global/nacional coherente con país, fuente y revisión |
| `species_privacy_policies` | PK/FK especie, modo mínimo `hidden`/`approximate`, precisión coherente, justificación restringida, versión y revisor opcional |

El avatar es un UUID opcional reservado; su FK se añadirá cuando exista la tabla de recursos multimedia. No se inventa una tabla incompleta de fotografías en esta entrega.

La jerarquía administrativa usa `parent_level < level` y una FK que comprueba el nivel real del padre. Así impide ciclos y cruces entre países sin limitarse a regiones chilenas. El formato ISO no sustituye una futura carga editorial revisada de códigos oficiales.

Los vínculos utilizan `ON DELETE RESTRICT`: no se eliminan especies referenciadas ni se propagan borrados de datos personales. Se incluyen índices para búsquedas, FKs y geografía; distribución usa `UNIQUE NULLS NOT DISTINCT` para evitar duplicados también cuando región/lugar son nulos. Los campos de estado, visibilidad y ubicación tienen CHECK. Los timestamps mutables se actualizan mediante un trigger propio sin `SECURITY DEFINER`.

## PostGIS

Se reutilizó PostGIS **3.3.7** instalado en `extensions`; no se instaló, movió ni actualizó la extensión. `places.point` es `extensions.geometry(Point,4326)`, con índice GiST y comprobaciones de punto no vacío y rangos de longitud/latitud. Representa lugares editoriales, no coordenadas privadas de avistamientos.

Runtime tiene `USAGE` de `extensions` para consultar geometría, sin CREATE. El migrador recibió ese USAGE temporalmente y lo perdió al terminar. El `search_path` de conexión es `pg_catalog,extensions`, para resolver las funciones espaciales generadas por TypeORM con el catálogo del sistema primero; las tablas de dominio siempre se califican con `app`.

## Permisos y RLS

- Se conserva la separación `birdex_runtime` / `birdex_migrator`, sin atributos administrativos ni membresías, sin CREATE de base ni DDL runtime.
- Runtime puede consultar catálogo/geografía y sus propias filas personales; no tiene escrituras editoriales, lectura de justificaciones de especies sensibles ni INSERT/UPDATE de `users.role_code` o estado de cuenta.
- Las escrituras personales tienen concesiones explícitas por columna. No hay DELETE/TRUNCATE ni asignación de rol desde frontend. El único default de alta es `usuario`; una operación administrativa futura necesitará un backend autorizado y un permiso privilegiado deliberado.
- `users`, `profiles` y `user_preferences` tienen RLS habilitada **y forzada**, con SELECT/INSERT/UPDATE por propietario. No hay política pública, ni siquiera para perfiles marcados `public`: la futura exposición requerirá DTOs y una política específica.
- El contexto `birdex.user_id` debe establecerlo el backend con `SET LOCAL` dentro de una transacción, después de verificar la identidad de Auth. No es autenticación por sí mismo; nunca se aceptará desde un parámetro del navegador ni se expondrá la credencial runtime.
- Sin contexto no se ven filas personales. Las pruebas de esta entrega verifican políticas, privilegios y consultas reales sobre tablas vacías; no demuestran todavía un flujo multiusuario autenticado, porque no se crearon cuentas de prueba.
- Se revocó acceso a todas las tablas nuevas para `PUBLIC`, `anon` y `authenticated`. Se comprobaron permisos efectivos de tabla y columna para Data API. Los esquemas propios no deben añadirse a los esquemas expuestos por Data API.
- La guardia del migrador admite USAGE de Auth para una FK futura, pero rechaza lectura o escritura de tablas/columnas de Auth. Runtime sigue sin USAGE de Auth. Actualmente ninguno obtuvo el permiso Auth adicional.

Para desbloquear **solo** la migración pendiente, una identidad del proveedor con autoridad real de concesión deberá habilitar:

```sql
GRANT USAGE ON SCHEMA auth TO birdex_migrator;
GRANT REFERENCES (id) ON TABLE auth.users TO birdex_migrator;
```

La cuenta local actual no puede hacerlo; repetir esos GRANT con ella no resuelve el bloqueo. No se concederán membresías en roles internos ni permisos de lectura. Con el permiso autorizado, revisar el destino/fingerprint y ejecutar el comando existente `db:migration:run`; después retirar los dos grants y verificar el historial. No se debe recrear ni alterar `auth.users`.

## Preparación NestJS

Se registraron 14 entidades `EntitySchema` tipadas, con columnas, relaciones internas y sincronización desactivada, en `src/domain/domain.entities.ts`. El UUID de Auth no mapea una entidad gestionada interna. Los módulos mínimos Users, Profiles, Preferences, Roles, Catalog y Geography exportan repositorios, sin controladores ni servicios de escritura abiertos.

`DatabaseModule` registra explícitamente las entidades. El arranque sin base configurada sigue sin abrir conexiones y `/api/health` conserva su comportamiento. No se modificó Angular, no se conectaron sus servicios, no se implementó autenticación ni se desplegó.

## Validaciones y trazabilidad

El script `npm run db:domain:verify` compila y realiza comprobaciones de solo lectura contra el proyecto BirdEx: destino, roles, 14 tablas, restricciones, RLS, permisos efectivos de Data API, imposibilidad de asignar roles mediante runtime, repositorio TypeORM espacial, PostGIS e historial. Informa explícitamente si falta la FK Auth.

Resultados ejecutados con Node 24.21.0:

- Build NestJS y lint: correctos.
- Suite backend: **102 pruebas correctas en 15 archivos**.
- Suite e2e: **6 pruebas correctas**, incluido el comportamiento sin base configurada y health.
- Verificación real: 14 tablas, 89 restricciones validadas, RLS por propietario, sin acceso Data API ni asignación de roles runtime; consulta espacial mediante repositorio TypeORM correcta.
- PostGIS real: 3.3.7, SRID 4326. `SELECT 1 AS connected`: correcto con runtime.
- Estado de migraciones: dos aplicadas y FK Auth pendiente; no se informa como aplicada.

Las pruebas nuevas cubren el ensamblado de metadatos sin conexión, los campos espaciales y calculados, el alcance de permisos/RLS de la migración, el rechazo de reversión destructiva y la separación de la dependencia Auth bloqueada. No se repitieron ensayos aislados ni se probaron escrituras con cuentas ficticias en Supabase.

Antes del cambio, los esquemas propios contenían únicamente el historial inicial. Se guardó en `tmp/supabase-before-domain.json` el historial y el estado de dependencias/estructuras; no constituye un respaldo completo del proyecto. La migración fue aditiva, no tocó datos existentes y su primer fallo se revirtió. `tmp/supabase-domain-result.json` conserva las comprobaciones de la aplicación real. Ambos archivos son locales e ignorados por Git.

Se compararon las columnas, tipos, defaults y nulabilidad de `auth`/`storage` antes y después: sin cambios. El SQL de dominio no contiene DDL sobre esos esquemas; ningún permiso Auth adicional quedó concedido. No se insertaron ni borraron datos de esos esquemas.

No se utilizaron Docker, servicios nuevos, semillas del frontend, commit ni push. Las únicas filas editoriales iniciales son los dos códigos de roles funcionales. Países, especies y demás tablas editoriales esperan fuentes, identificadores y licencias revisados.

La próxima integración debe resolver la FK Auth y después implementar verificación de identidad, contexto transaccional y DTOs autorizados antes de conectar Angular o permitir altas.
