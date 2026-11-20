-- SOLO LECTURA. Ejecutar tras aprovisionamiento y cierre de bootstrap.
-- Cero filas significa que los roles NO existen; no equivale a éxito.
SELECT r.rolname,
       r.rolcanlogin,
       NOT (r.rolsuper OR r.rolcreatedb OR r.rolcreaterole OR r.rolreplication OR r.rolbypassrls OR r.rolinherit) AS safe_attributes,
       NOT EXISTS (SELECT 1 FROM pg_auth_members m WHERE m.member = r.oid) AS no_memberships,
       has_database_privilege(r.oid, current_database(), 'CONNECT') AS can_connect,
       has_database_privilege(r.oid, current_database(), 'CREATE') AS database_create,
       has_database_privilege(r.oid, current_database(), 'TEMPORARY') AS database_temporary,
       EXISTS (SELECT 1 FROM pg_database d WHERE d.datname=current_database() AND d.datdba=r.oid) AS owns_database
FROM pg_roles r WHERE r.rolname IN ('birdex_runtime', 'birdex_migrator');

SELECT r.rolname, n.nspname,
       n.nspowner=r.oid AS owns_schema,
       has_schema_privilege(r.oid, n.oid, 'USAGE') AS can_use,
       has_schema_privilege(r.oid, n.oid, 'CREATE') AS can_create
FROM pg_roles r CROSS JOIN pg_namespace n
WHERE r.rolname IN ('birdex_runtime', 'birdex_migrator')
  AND n.nspname IN ('app','private','audit','auth','storage','public');
