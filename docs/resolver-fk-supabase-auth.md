# Operación puntual de FK Auth

2026-11-19. Proyecto BirdEx `qpyqvadoguqgnmokpsre`. **Resuelto:** el usuario aplicó y confirmó la FK desde SQL Editor; después se verificó y registró mediante TypeORM con la credencial migrator.

La reconciliación devolvió `Migrations applied: 1`. La FK conservó su OID, definición y validación; el historial contiene exactamente una fila `LinkSupabaseUsers1795046400001`, timestamp `1795046400001`. Se bloquearon explícitamente las sentencias ALTER/CREATE/DROP/TRUNCATE durante la ejecución: cero intentos de DDL. Las cuatro migraciones están marcadas `[X]`. No se usó Docker, no se repitieron suites generales y no hubo commit ni push.

El estado previo y el resultado quedaron en `tmp/supabase-before-fk-reconcile.json` y `tmp/supabase-fk-reconciled.json`, ignorados por Git y sin credenciales. El procedimiento siguiente se conserva como referencia; **no es necesario volver a aplicarlo**.

La comprobación de metadatos, solo lectura, confirmó que `postgres` tiene USAGE/REFERENCES para `auth.users(id)`, mientras `app.users` pertenece a `birdex_migrator`. Existe una membresía del migrador a postgres concedida por `supabase_admin`: ADMIN=true, INHERIT=false, SET=false. Por eso postgres no puede alterar todavía la tabla propia.

`back/scripts/database/007-link-auth-users.sql` crea una concesión adicional **con grantor postgres**, INHERIT=true y sin ADMIN/SET. Permite realizar el ALTER como postgres conservando su REFERENCES existente. Retira únicamente esa concesión antes de COMMIT, preservando la del proveedor. Todo ocurre dentro de una transacción; un error revierte también la concesión. No hay permisos nuevos en Auth, cambios de propietario, alteraciones del runtime, cambios en PUBLIC ni privilegios persistentes. Esta semántica está documentada para [membresías PostgreSQL 17](https://www.postgresql.org/docs/17/role-membership.html) y [ADMIN OPTION al crear roles](https://www.postgresql.org/docs/17/role-attributes.html).

La única estructura de aplicación modificada es la FK validada `app.users(id) → auth.users(id)`, `ON DELETE RESTRICT`, igual a la migración preparada. No cambia columnas de Auth ni borra registros. PostgreSQL comprueba los registros existentes al crearla; si encuentra huérfanos, aborta sin eliminarlos ni desactivar integridad. Los bloqueos tienen límite de tiempo y el script comparte el advisory lock del ejecutor TypeORM. La identidad del proyecto debe elegirse en el Dashboard; el nombre de base postgres por sí solo no identifica un proyecto Supabase.

## Aplicación y confirmación

1. Abrir SQL Editor en el proyecto indicado y seleccionar postgres.
2. Ejecutar **todo** `007-link-auth-users.sql`, desde BEGIN hasta COMMIT. Si una sentencia falla, hacer ROLLBACK antes de reintentar. Una FK existente con la definición exacta se conserva; una restricción distinta con el mismo nombre detiene el script.
3. Ejecutar `007-verify-auth-users.sql`. Debe aparecer una fila con `convalidated=true` y `FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE RESTRICT`.
4. Comunicar ese resultado. Hasta entonces, el estado continúa pendiente.

## Reconciliación TypeORM, solo después de confirmar

La migración `LinkSupabaseUsers1795046400001` ahora reconoce la FK exacta ya aplicada y termina sin ejecutar ALTER ni requerir privilegios adicionales en Auth. Si la definición no coincide, falla sin reemplazarla. El ejecutor TypeORM existente registra su nombre/timestamp únicamente si sigue pendiente.

Tras la confirmación se verificará la FK mediante la conexión de migración y se ejecutará `db:migration:run` con autorización/fingerprint de destino existentes y `MIGRATION_DATABASE_URL`. No se necesita copiar una contraseña administrativa ni insertar manualmente una fila en el historial. Luego `db:migration:show` deberá mostrar `[X] LinkSupabaseUsers1795046400001`. Las ejecuciones siguientes no vuelven a invocar esa migración registrada.

El registro se realizó únicamente después de la confirmación del usuario y de verificar la FK real. Resolver esta FK no publica automáticamente los documentos legales pendientes.
