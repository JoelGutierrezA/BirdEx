// Solo dentro de la red Docker efímera. No lee .env ni URLs reales.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { postgresOptions } from '../../dist/database/database-config.js';
import { createPostgresDataSource } from '../../dist/database/postgres-data-source.js';
// Historical infrastructure rehearsal remains scoped to the original migration.
import { CreateBirdexSchemas1794960000000 } from '../../dist/database/migrations/1794960000000-create-birdex-schemas.js';
import { migrationOperation } from '../../dist/database/migration-operations.js';
import { assertRoleSecurity } from '../../dist/database/role-security.js';

const clients = [],
  checks = [];
let phase = 'isolated runner preflight',
  failure,
  version;
const database = process.env.BIRDEX_REHEARSAL_DATABASE;
const check = async (label, action) => {
  phase = label;
  await action();
  checks.push(label);
  console.log(`PASS ${label}`);
};
const sqlFile = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
const denied = async (source, sql) => {
  await assert.rejects(
    () => source.query(sql),
    (error) => (error.driverError?.code ?? error.code) === '42501',
  );
};

try {
  assert.equal(process.env.BIRDEX_ISOLATED_REHEARSAL, '1');
  assert.ok(!process.env.DATABASE_URL && !process.env.MIGRATION_DATABASE_URL);
  assert.match(database ?? '', /^birdex_rehearsal_[a-f0-9]{12}$/);
  assert.match(process.version, /^v24\./);
  const passwords = JSON.parse(
    readFileSync('/run/birdex-fixture/credentials.json', 'utf8'),
  );
  const ca = readFileSync('/run/birdex-fixture/server.crt', 'utf8');
  async function connect(username) {
    const source = createPostgresDataSource({
      ...postgresOptions({ poolMax: 1, ca }),
      host: 'birdex-postgres',
      port: 5432,
      database,
      username,
      password: passwords[username],
      ...(username === 'birdex_migrator'
        ? {
            schema: 'audit',
            migrations: [CreateBirdexSchemas1794960000000],
            migrationsTableName: 'birdex_migrations',
          }
        : {}),
    });
    clients.push(source);
    await source.initialize();
    return source;
  }
  const admin = await connect('postgres');
  await check(
    'server/database identity and validated TLS before any write',
    async () => {
      const [row] =
        await admin.query(`SELECT current_database() AS database, current_user AS identity,
      current_setting('server_version') AS version, current_setting('server_version_num')::int AS version_num,
      (SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()) AS tls`);
      assert.equal(row.database, database);
      assert.equal(row.identity, 'postgres');
      assert.equal(row.version_num, 170012);
      assert.equal(row.tls, true);
      version = row.version;
      assert.equal(admin.options.synchronize, false);
      assert.equal(admin.options.migrationsRun, false);
    },
  );
  await admin.query(`GRANT CREATE ON DATABASE "${database}" TO PUBLIC`);
  await check(
    'PUBLIC persistent CREATE is rejected and role provisioning rolls back',
    async () => {
      await assert.rejects(
        () => admin.query(sqlFile('001-provision-roles.sql')),
        (error) => error.driverError?.code === 'P0001',
      );
      await admin.query('ROLLBACK');
      assert.equal(
        (
          await admin.query(
            "SELECT count(*)::int AS count FROM pg_roles WHERE rolname IN ('birdex_runtime','birdex_migrator')",
          )
        )[0].count,
        0,
      );
    },
  );
  // Adaptación exclusiva de la base efímera; nunca sobre el proveedor real.
  await admin.query(
    `REVOKE CREATE ON DATABASE "${database}" FROM PUBLIC`,
  );
  await admin.query('REVOKE CREATE ON SCHEMA public FROM PUBLIC');
  await admin.query(
    'CREATE SCHEMA auth; CREATE SCHEMA storage; REVOKE ALL ON SCHEMA auth, storage FROM PUBLIC',
  );
  await admin.query(
    'CREATE TABLE auth.__fixture(id integer); CREATE TABLE storage.__fixture(id integer)',
  );
  await admin.query(
    'CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN',
  );
  await check(
    'provision roles and defaults without modifying managed fixture schemas',
    async () => {
      await admin.query(sqlFile('001-provision-roles.sql'));
      await admin.query(sqlFile('001-provision-roles.sql')); // Revisión de roles existentes/idempotencia.
      for (const role of ['birdex_runtime', 'birdex_migrator']) {
        // Secretos hex aleatorios solo en memoria; no valores externos ni logs.
        await admin.query(`ALTER ROLE "${role}" PASSWORD '${passwords[role]}'`);
      }
    },
  );
  const runtime = await connect('birdex_runtime');
  const migrator = await connect('birdex_migrator');
  await migrator.query(sqlFile('006-migrator-defaults.sql'));
  await check(
    'both real LOGINs authenticate and satisfy least-privilege checks',
    async () => {
      assert.equal(
        (await runtime.query('SELECT 1 AS connected'))[0].connected,
        1,
      );
      await assertRoleSecurity(runtime, 'runtime');
      await assertRoleSecurity(migrator, 'migrator');
      for (const source of [runtime, migrator]) {
        assert.equal(
          (
            await source.query(
              'SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()',
            )
          )[0].ssl,
          true,
        );
      }
    },
  );
  await check(
    'runtime permits temporary tables but denies persistent DDL and privilege escalation',
    async () => {
      await runtime.query('CREATE TEMP TABLE __allowed(id integer)');
      await runtime.query('DROP TABLE __allowed');
      for (const sql of [
        'CREATE SCHEMA __denied',
        'SET ROLE postgres',
        'SET ROLE birdex_migrator',
        'GRANT birdex_migrator TO birdex_runtime',
        'ALTER ROLE birdex_runtime BYPASSRLS',
        'ALTER ROLE birdex_runtime CREATEROLE',
      ])
        await denied(runtime, sql);
    },
  );
  await check(
    'pending-state query is read-only and creates no history',
    async () => {
      assert.match((await migrationOperation(migrator, 'show'))[0], /^\[ \]/);
      assert.equal(
        (
          await admin.query(
            "SELECT to_regclass('audit.birdex_migrations') IS NULL AS absent",
          )
        )[0].absent,
        true,
      );
    },
  );
  await admin.query(sqlFile('002-enable-schema-bootstrap.sql'));
  await check(
    'initial migration creates own schemas and one TypeORM history entry',
    async () => {
      await assertRoleSecurity(migrator, 'migrator', true);
      assert.deepEqual(await migrationOperation(migrator, 'run'), [
        'Migrations applied: 1',
      ]);
      assert.equal(
        (
          await admin.query(
            "SELECT count(*)::int AS count FROM pg_namespace WHERE nspname IN ('app','private','audit')",
          )
        )[0].count,
        3,
      );
      assert.equal(
        (
          await migrator.query(
            'SELECT count(*)::int AS count FROM audit.birdex_migrations',
          )
        )[0].count,
        1,
      );
      assert.match((await migrationOperation(migrator, 'show'))[0], /^\[X\]/);
    },
  );
  await check(
    'safe down preserves audit/history and removes only empty app/private',
    async () => {
      await migrationOperation(migrator, 'revert');
      const [row] = await admin.query(
        "SELECT to_regnamespace('app') IS NULL AS app_absent, to_regnamespace('private') IS NULL AS private_absent, to_regnamespace('audit') IS NOT NULL AS audit_present",
      );
      assert.deepEqual(row, {
        app_absent: true,
        private_absent: true,
        audit_present: true,
      });
      assert.equal(
        (
          await migrator.query(
            'SELECT count(*)::int AS count FROM audit.birdex_migrations',
          )
        )[0].count,
        0,
      );
    },
  );
  await check(
    'reapply and repeat run are reproducible without duplicate history',
    async () => {
      assert.deepEqual(await migrationOperation(migrator, 'run'), [
        'Migrations applied: 1',
      ]);
      assert.deepEqual(await migrationOperation(migrator, 'run'), [
        'Migrations applied: 0',
      ]);
      assert.equal(
        (
          await migrator.query(
            'SELECT count(*)::int AS count FROM audit.birdex_migrations',
          )
        )[0].count,
        1,
      );
    },
  );
  await admin.query(sqlFile('003-finish-schema-bootstrap.sql'));
  await check(
    'bootstrap CREATE is removed while authorized maintenance still works',
    async () => {
      await assertRoleSecurity(migrator, 'migrator');
      await denied(migrator, 'CREATE SCHEMA __outside');
      await denied(migrator, 'CREATE TABLE public.__outside(id integer)');
      await denied(migrator, 'CREATE TABLE auth.__outside(id integer)');
      await denied(migrator, 'SELECT * FROM storage.__fixture');
      assert.deepEqual(await migrationOperation(migrator, 'run'), [
        'Migrations applied: 0',
      ]);
      await migrator.query(
        'CREATE TABLE app.__fixture_visible(id integer); INSERT INTO app.__fixture_visible VALUES (1)',
      );
      await migrator.query(
        'CREATE TABLE private.__fixture_private(id integer); CREATE TABLE audit.__fixture_admin(id integer)',
      );
    },
  );
  await check(
    'runtime cannot create, alter or drop persistent objects or access protected schemas',
    async () => {
      for (const sql of [
        'CREATE TABLE app.__denied(id integer)',
        'CREATE TABLE public.__denied(id integer)',
        'ALTER TABLE app.__fixture_visible ADD COLUMN denied integer',
        'DROP TABLE app.__fixture_visible',
        'SELECT * FROM private.__fixture_private',
        'SELECT * FROM audit.__fixture_admin',
        'UPDATE audit.__fixture_admin SET id=2',
        'SELECT * FROM auth.__fixture',
        'SELECT * FROM storage.__fixture',
        'ALTER SCHEMA app RENAME TO __denied',
        'DROP SCHEMA private',
      ])
        await denied(runtime, sql);
    },
  );
  await check(
    'RESTRICT failure rolls back partial schema drops and preserves history',
    async () => {
      await assert.rejects(
        () => migrationOperation(migrator, 'revert'),
        /FAILED/,
      );
      assert.equal(
        (
          await admin.query(
            "SELECT to_regnamespace('private') IS NOT NULL AS present",
          )
        )[0].present,
        true,
      );
      assert.equal(
        (
          await migrator.query(
            'SELECT count(*)::int AS count FROM audit.birdex_migrations',
          )
        )[0].count,
        1,
      );
    },
  );
  await check(
    'explicit future-object grants permit only reviewed operations',
    async () => {
      await denied(runtime, 'SELECT * FROM app.__fixture_visible');
      await migrator.query(
        'GRANT USAGE ON SCHEMA app TO birdex_runtime; GRANT SELECT ON app.__fixture_visible TO birdex_runtime',
      );
      assert.deepEqual(
        await runtime.query('SELECT id FROM app.__fixture_visible'),
        [{ id: 1 }],
      );
      await denied(runtime, 'INSERT INTO app.__fixture_visible VALUES (2)');
      const [grants] = await admin.query(
        "SELECT has_table_privilege('anon','app.__fixture_visible','SELECT') AS anon, has_table_privilege('authenticated','app.__fixture_visible','SELECT') AS authenticated",
      );
      assert.deepEqual(grants, { anon: false, authenticated: false });
    },
  );
  await check(
    'runtime cannot bypass forced RLS or disable its policy',
    async () => {
      await migrator.query(
        'CREATE TABLE app.__fixture_rls(id integer); INSERT INTO app.__fixture_rls VALUES (1); ALTER TABLE app.__fixture_rls ENABLE ROW LEVEL SECURITY; ALTER TABLE app.__fixture_rls FORCE ROW LEVEL SECURITY; CREATE POLICY rehearsal_deny ON app.__fixture_rls TO birdex_runtime USING (false) WITH CHECK (false); GRANT SELECT, INSERT ON app.__fixture_rls TO birdex_runtime',
      );
      assert.equal(
        (
          await admin.query(
            'SELECT count(*)::int AS count FROM app.__fixture_rls',
          )
        )[0].count,
        1,
      );
      assert.deepEqual(
        await runtime.query('SELECT * FROM app.__fixture_rls'),
        [],
      );
      await denied(runtime, 'INSERT INTO app.__fixture_rls VALUES (2)');
      await runtime.query('SET row_security=off');
      await denied(runtime, 'SELECT * FROM app.__fixture_rls');
      await runtime.query('SET row_security=on');
      await denied(
        runtime,
        'ALTER TABLE app.__fixture_rls DISABLE ROW LEVEL SECURITY',
      );
      await assertRoleSecurity(runtime, 'runtime');
    },
  );
  await check(
    'PUBLIC fault injection is detected and fully removed',
    async () => {
      await migrator.query('GRANT CREATE ON SCHEMA app TO PUBLIC');
      await assert.rejects(
        () => assertRoleSecurity(runtime, 'runtime'),
        /FAILED/,
      );
      await runtime.query(
        'CREATE TABLE app.__fixture_public(id integer); DROP TABLE app.__fixture_public',
      );
      await migrator.query('REVOKE CREATE ON SCHEMA app FROM PUBLIC');
      await assertRoleSecurity(runtime, 'runtime');
      await denied(runtime, 'CREATE TABLE app.__denied_again(id integer)');
    },
  );
  await check(
    'fixtures are deleted and final role verification succeeds',
    async () => {
      await migrator.query(
        'DROP TABLE app.__fixture_rls, app.__fixture_visible, private.__fixture_private, audit.__fixture_admin',
      );
      await admin.query('DROP TABLE auth.__fixture, storage.__fixture');
      await assertRoleSecurity(runtime, 'runtime');
      await assertRoleSecurity(migrator, 'migrator');
      await admin.query(sqlFile('004-verify-roles.sql'));
    },
  );
} catch (error) {
  const code = error?.driverError?.code ?? error?.code;
  failure = {
    phase,
    code:
      typeof code === 'string' && /^[A-Z0-9_]{5,20}$/.test(code)
        ? code
        : 'sanitized',
  };
  console.error(`FAIL ${phase} (${failure.code})`);
  process.exitCode = 1;
} finally {
  for (const source of clients.reverse())
    if (source.isInitialized)
      try {
        await source.destroy();
      } catch {
        process.exitCode = 1;
      }
  writeFileSync(
    '/run/birdex-report/result.json',
    JSON.stringify(
      {
        postgres: version ?? null,
        node: process.version,
        postgis: 'not required or installed',
        checks,
        failure: failure ?? null,
        supabaseConnections: 0,
        realEnvironmentLoaded: false,
      },
      null,
      2,
    ),
  );
  console.log(
    `Isolated database checks: ${checks.length} passed; Supabase connections=0`,
  );
}
