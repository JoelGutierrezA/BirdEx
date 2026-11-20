# Migraci?n inicial aplicada en Supabase

Fecha: 2026-11-19. Proyecto verificado: qpyqvadoguqgnmokpsre, base postgres, conexi?n Supavisor Session Mode 5432 con TLS y CA verificada.

Se aprovisionaron birdex_runtime y birdex_migrator con LOGIN, NOINHERIT y sin SUPERUSER, CREATEDB, CREATEROLE, REPLICATION ni BYPASSRLS. Sin membres?as. Contrase?as aleatorias separadas guardadas ?nicamente en back/.env ignorado por Git. DATABASE_URL usa runtime; MIGRATION_DATABASE_URL usa migrator. La credencial previa se conserva como DB_MAINTENANCE_DATABASE_URL para mantenimiento expl?cito; la aplicaci?n no la utiliza.

TEMPORARY heredado de PUBLIC se acepta expresamente. No se revocaron privilegios globales. No hubo cambios en auth ni storage. El SQL 001 conserva las comprobaciones de DDL persistente; 006 configura defaults desde la propia conexi?n migrator. El primer intento de configurar defaults desde postgres fue rechazado y su transacci?n se revirti?.

Se aplic? CreateBirdexSchemas1794960000000 mediante el ejecutor TypeORM existente y una transacci?n con bloqueo de migraciones. Resultado real: una migraci?n aplicada; app, private y audit pertenecen a birdex_migrator. audit.birdex_migrations contiene exactamente esa migraci?n y la consulta de estado devuelve [X]. Se retir? CREATE de base al migrator inmediatamente despu?s del bootstrap. Ambos roles superaron las comprobaciones efectivas finales.

No hab?a esquemas ni roles BirdEx antes de comenzar; su estado inicial se guard? en tmp/supabase-initial-state.json (ignorado). Esto no es un respaldo completo de Supabase. No se elimin? informaci?n existente, no se ejecut? down, no se us? synchronize ni migraciones al arrancar NestJS. No se utiliz? Docker.

Esta entrega aplica ?nicamente la migraci?n inicial; todav?a no existen tablas funcionales del dominio. Los permisos de ejecuci?n sobre futuras tablas se conceder?n expl?citamente en sus migraciones.

Validaciones finales: build NestJS correcto; lint correcto; 97 pruebas unitarias/seguridad y 6 e2e correctas. SELECT 1 AS connected devuelve 1 usando birdex_runtime; db-check y role-check terminaron correctamente contra Supabase real. No commit ni push.
