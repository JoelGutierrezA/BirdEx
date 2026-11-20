-- EXCEPCIÓN TEMPORAL, mantenimiento autorizado y revisión de destino obligatorios.
-- PostgreSQL no permite limitar CREATE DATABASE privilege a tres nombres de esquema.
-- No ejecutar en esta etapa. Aplicar 003 inmediatamente tras el release inicial.
BEGIN;
DO $birdex$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'birdex_migrator'
    AND rolcanlogin AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole
    AND NOT rolreplication AND NOT rolbypassrls AND NOT rolinherit) THEN
    RAISE EXCEPTION 'Dedicated migration role must be provisioned and reviewed first';
  END IF;
  EXECUTE format('GRANT CREATE ON DATABASE %I TO birdex_migrator', current_database());
END;
$birdex$;
COMMIT;
