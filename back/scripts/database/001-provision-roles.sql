-- REVISAR ANTES DE EJECUTAR. No aplicado a Supabase en 10B.3A.1.
-- Ejecutar como mantenimiento autorizado, nunca desde Nest ni al arrancar.
-- No contraseñas: los roles nuevos no pueden autenticar con password hasta
-- asignar secretos aleatorios por canal seguro fuera de este archivo.
BEGIN;

-- 1. Crear únicamente roles propios. Los existentes deben ser compatibles;
-- nunca se alteran atributos ni se resetean sus contraseñas silenciosamente.
DO $birdex$
DECLARE role_name text; role_record record;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['birdex_runtime', 'birdex_migrator'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format('CREATE ROLE %I LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS', role_name);
    END IF;
    SELECT * INTO STRICT role_record FROM pg_roles WHERE rolname = role_name;
    IF NOT role_record.rolcanlogin OR role_record.rolinherit OR
       role_record.rolsuper OR role_record.rolcreatedb OR role_record.rolcreaterole OR
       role_record.rolreplication OR role_record.rolbypassrls OR
       EXISTS (SELECT 1 FROM pg_auth_members WHERE member = role_record.oid) THEN
      RAISE EXCEPTION 'BirdEx role attributes/memberships require manual review';
    END IF;
  END LOOP;
END;
$birdex$;

-- TEMPORARY heredado de PUBLIC se permite: no concede DDL persistente.
-- 2. CONNECT exclusivamente. Revocaciones directas de nuestros roles, no PUBLIC.
DO $birdex$
BEGIN
  EXECUTE format('GRANT CONNECT ON DATABASE %I TO birdex_runtime, birdex_migrator', current_database());
  EXECUTE format('REVOKE CREATE, TEMPORARY ON DATABASE %I FROM birdex_runtime, birdex_migrator', current_database());
  IF has_database_privilege('birdex_runtime', current_database(), 'CREATE') OR
     has_database_privilege('birdex_migrator', current_database(), 'CREATE') THEN
    RAISE EXCEPTION 'Inherited database privileges require separately authorized review; PUBLIC unchanged';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_roles r CROSS JOIN pg_namespace n
    WHERE r.rolname IN ('birdex_runtime', 'birdex_migrator') AND (
      (has_schema_privilege(r.oid,n.oid,'CREATE') AND NOT (r.rolname='birdex_migrator' AND n.nspname IN ('app','private','audit')))
      OR (has_schema_privilege(r.oid,n.oid,'USAGE') AND
        (n.nspname IN ('auth','storage') OR (r.rolname='birdex_runtime' AND n.nspname IN ('private','audit'))))
      OR (n.nspowner=r.oid AND NOT (r.rolname='birdex_migrator' AND n.nspname IN ('app','private','audit')))
    )
  ) OR EXISTS (
    SELECT 1 FROM pg_database d JOIN pg_roles r ON d.datdba=r.oid
    WHERE d.datname=current_database() AND r.rolname IN ('birdex_runtime','birdex_migrator')
  ) THEN
    RAISE EXCEPTION 'Existing schema access or ownership requires manual review; managed schemas unchanged';
  END IF;
END;
$birdex$;

-- Los defaults se configuran con la propia identidad en 006-migrator-defaults.sql.
-- Las concesiones de objetos concretos se revisarán en sus futuras migraciones.
-- No GRANT ON ALL TABLES ni políticas RLS para entidades inexistentes.
COMMIT;
