-- Ejecutar autenticado como birdex_migrator antes de crear objetos.
BEGIN;
DO $birdex$ BEGIN
 IF current_user <> 'birdex_migrator' THEN RAISE EXCEPTION 'Dedicated migrator identity required'; END IF;
END; $birdex$;
-- 3. Defaults SOLO del creador birdex_migrator; no toca roles internos Supabase
-- ni objetos existentes. Ningún grant masivo futuro para runtime/anon/authenticated.
ALTER DEFAULT PRIVILEGES FOR ROLE birdex_migrator REVOKE ALL ON TABLES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE birdex_migrator REVOKE ALL ON SEQUENCES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE birdex_migrator REVOKE ALL ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE birdex_migrator REVOKE ALL ON TYPES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE birdex_migrator REVOKE ALL ON SCHEMAS FROM PUBLIC;

-- 4. Si existían defaults específicos que otorgaban acceso a terceros, abortar.
DO $birdex$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_default_acl d CROSS JOIN LATERAL aclexplode(d.defaclacl) a
    WHERE d.defaclrole = 'birdex_migrator'::regrole
      AND a.grantee <> 'birdex_migrator'::regrole::oid
  ) THEN
    RAISE EXCEPTION 'Existing migrator default grants require manual review';
  END IF;
END;
$birdex$;

COMMIT;
