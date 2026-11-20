-- SQL Editor de BirdEx qpyqvadoguqgnmokpsre. Rol seleccionado: postgres.
-- Solo crea la FK; TypeORM se reconciliara despues de confirmar el resultado.
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';
DO $birdex$
DECLARE
  existing pg_constraint%ROWTYPE;
  auth_table oid;
BEGIN
  IF current_user <> 'postgres' OR current_database() <> 'postgres' THEN
    RAISE EXCEPTION 'Selecciona el proyecto BirdEx y el rol postgres';
  END IF;
  IF NOT pg_try_advisory_xact_lock(1360001, 1) THEN
    RAISE EXCEPTION 'Hay otro release de migraciones en curso';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM audit.birdex_migrations
    WHERE name = 'CreateInitialDomain1795046400000') OR
     (SELECT relowner FROM pg_class WHERE oid = 'app.users'::regclass)
       IS DISTINCT FROM 'birdex_migrator'::regrole::oid THEN
    RAISE EXCEPTION 'El historial o propietario de BirdEx no coincide';
  END IF;
  SELECT c.oid INTO STRICT auth_table FROM pg_class c JOIN pg_namespace n
    ON n.oid = c.relnamespace WHERE n.nspname = 'auth' AND c.relname = 'users';
  SELECT * INTO existing FROM pg_constraint
    WHERE conrelid = 'app.users'::regclass AND conname = 'users_supabase_auth_fk';
  IF FOUND THEN
    IF existing.contype = 'f' AND existing.confrelid = auth_table
      AND existing.conkey = ARRAY[(SELECT attnum FROM pg_attribute
        WHERE attrelid = 'app.users'::regclass AND attname = 'id')]::smallint[]
      AND existing.confkey = ARRAY[(SELECT attnum FROM pg_attribute
        WHERE attrelid = auth_table AND attname = 'id')]::smallint[]
      AND existing.confdeltype = 'r' AND existing.confupdtype = 'a'
      AND existing.confmatchtype = 's' AND NOT existing.condeferrable
      AND existing.convalidated THEN
      RAISE NOTICE 'La FK correcta ya existe; no se recreo';
      RETURN;
    END IF;
    RAISE EXCEPTION 'Existe una restriccion con ese nombre y otra definicion';
  END IF;
  IF NOT has_schema_privilege('auth', 'USAGE') OR
     NOT has_column_privilege(auth_table, 'id', 'REFERENCES') OR
     NOT EXISTS (SELECT 1 FROM pg_auth_members
       WHERE roleid = 'birdex_migrator'::regrole
         AND member = 'postgres'::regrole AND admin_option) OR
     EXISTS (SELECT 1 FROM pg_auth_members
       WHERE roleid = 'birdex_migrator'::regrole
         AND member = 'postgres'::regrole AND grantor = 'postgres'::regrole) THEN
    RAISE EXCEPTION 'Los permisos no coinciden con el estado revisado';
  END IF;
  -- Concesion propia temporal; no modifica la concesion existente del proveedor.
  GRANT birdex_migrator TO postgres
    WITH INHERIT TRUE, SET FALSE, ADMIN FALSE GRANTED BY postgres;
  ALTER TABLE app.users ADD CONSTRAINT users_supabase_auth_fk
    FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE RESTRICT;
  REVOKE birdex_migrator FROM postgres GRANTED BY postgres;
  IF EXISTS (SELECT 1 FROM pg_auth_members
    WHERE roleid = 'birdex_migrator'::regrole
      AND member = 'postgres'::regrole AND grantor = 'postgres'::regrole) THEN
    RAISE EXCEPTION 'No se retiro la concesion temporal';
  END IF;
END;
$birdex$;
COMMIT;
