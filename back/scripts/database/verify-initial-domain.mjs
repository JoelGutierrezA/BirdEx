// Read-only, real BirdEx verification. Never inserts fixture accounts or changes schema.
import assert from 'node:assert/strict';
import { loadLocalEnvironment } from '../../dist/config/local-environment.js';
import {
  readDatabaseConfig,
  postgresOptions,
} from '../../dist/database/database-config.js';
import { createPostgresDataSource } from '../../dist/database/postgres-data-source.js';
import { assertRoleSecurity } from '../../dist/database/role-security.js';
import { migrationConfiguration } from '../../dist/database/migration-config.js';
import { migrationOperation } from '../../dist/database/migration-operations.js';
import { DOMAIN_TABLES } from '../../dist/database/migrations/1795046400000-create-initial-domain.js';
import {
  DOMAIN_ENTITIES,
  PlaceEntity,
} from '../../dist/domain/domain.entities.js';

loadLocalEnvironment();
const sources = [];
const authTables = [
  'legal_documents',
  'user_document_events',
  'auth_session_revocations',
];
try {
  for (const key of ['DATABASE_URL', 'MIGRATION_DATABASE_URL']) {
    const url = new URL(process.env[key]);
    assert.equal(url.hostname, 'aws-0-us-east-2.pooler.supabase.com');
    assert.equal(url.pathname, '/postgres');
    assert.equal(url.port, '5432');
    assert.ok(
      decodeURIComponent(url.username).endsWith('.qpyqvadoguqgnmokpsre'),
    );
  }
  const migrator = createPostgresDataSource(
    migrationConfiguration(process.env, 'show').options,
  );
  const runtime = createPostgresDataSource({
    ...postgresOptions({ ...readDatabaseConfig(), poolMax: 1 }),
    entities: DOMAIN_ENTITIES,
  });
  sources.push(migrator, runtime);
  for (const [source, purpose] of [
    [migrator, 'migrator'],
    [runtime, 'runtime'],
  ]) {
    await source.initialize();
    await assertRoleSecurity(source, purpose);
    await source.query('BEGIN READ ONLY');
  }
  const tables =
    await migrator.query(`SELECT c.relname,c.relrowsecurity,c.relforcerowsecurity,
    pg_get_userbyid(c.relowner) AS owner FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='app' AND c.relkind='r' ORDER BY c.relname`);
  assert.deepEqual(
    tables.map((t) => t.relname),
    [...DOMAIN_TABLES, ...authTables].sort(),
  );
  assert.ok(tables.every((t) => t.owner === 'birdex_migrator'));
  for (const name of ['users', 'profiles', 'user_preferences']) {
    const table = tables.find((t) => t.relname === name);
    assert.ok(table.relrowsecurity && table.relforcerowsecurity);
    assert.equal(
      (await runtime.query(`SELECT count(*)::int AS total FROM app.${name}`))[0]
        .total,
      0,
    );
  }
  const [constraints] = await migrator.query(`SELECT count(*)::int AS total,
    bool_and(c.convalidated) AS validated FROM pg_constraint c
    JOIN pg_namespace n ON n.oid=c.connamespace WHERE n.nspname='app'`);
  assert.ok(constraints.total >= 89 && constraints.validated);
  const exposed =
    await migrator.query(`SELECT r.rolname,c.relname FROM pg_roles r
    CROSS JOIN pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE r.rolname IN ('anon','authenticated') AND n.nspname='app' AND c.relkind='r'
    AND (has_table_privilege(r.oid,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
      OR has_any_column_privilege(r.oid,c.oid,'SELECT,INSERT,UPDATE,REFERENCES'))`);
  assert.equal(exposed.length, 0);
  const [permissions] = await runtime.query(`SELECT
    has_column_privilege('app.users','role_code','INSERT') AS role_insert,
    has_column_privilege('app.users','role_code','UPDATE') AS role_update,
    has_table_privilege('app.species','INSERT,UPDATE,DELETE') AS catalog_write,
    has_table_privilege('app.roles','INSERT,UPDATE,DELETE') AS roles_write,
    has_table_privilege('app.species_privacy_policies','SELECT') AS sensitive_policy_read`);
  assert.ok(Object.values(permissions).every((v) => v === false));
  assert.deepEqual(
    (await runtime.query('SELECT code FROM app.roles ORDER BY code')).map(
      (r) => r.code,
    ),
    ['administrador', 'usuario'],
  );
  // Exercises TypeORM spatial SELECT construction and extensions search_path without writes.
  await runtime.getRepository(PlaceEntity).find({ take: 1 });
  const [spatial] =
    await runtime.query(`SELECT extensions.PostGIS_Lib_Version() AS version,
    extensions.ST_SRID(extensions.ST_SetSRID(extensions.ST_MakePoint(-70,-33),4326)) AS srid`);
  assert.equal(spatial.srid, 4326);
  const [auth] =
    await migrator.query(`SELECT EXISTS (SELECT 1 FROM pg_constraint
    WHERE conname='users_supabase_auth_fk' AND conrelid='app.users'::regclass) AS linked`);
  // Exit the read-only transactions before migrationOperation starts its own transaction.
  for (const source of sources) await source.query('ROLLBACK');
  const status = await migrationOperation(migrator, 'show');
  assert.ok(status.includes('[X] CreateInitialDomain1795046400000'));
  console.log(
    JSON.stringify({
      tables: tables.length,
      validatedConstraints: constraints.total,
      ownerRls: true,
      dataApiAccess: false,
      runtimeRoleAssignment: false,
      postgis: spatial.version,
      authForeignKey: auth.linked
        ? 'applied'
        : 'BLOCKED: provider REFERENCES permission',
      status,
    }),
  );
} catch {
  console.error('Initial domain verification: FAILED (sanitized).');
  process.exitCode = 1;
} finally {
  for (const source of sources)
    if (source.isInitialized) {
      try {
        await source.query('ROLLBACK');
        await source.destroy();
      } catch {
        process.exitCode = 1;
      }
    }
}
