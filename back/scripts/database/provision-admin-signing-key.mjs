// Explicit release-only provisioning. Never called by NestJS or by tests.
import 'reflect-metadata';
import { loadLocalEnvironment } from '../../dist/config/local-environment.js';
import { migrationDataSource } from '../../dist/database/migration-data-source.js';
import { assertRoleSecurity } from '../../dist/database/role-security.js';
let source;
let runner;
try {
  if (process.argv.slice(2).join(' ') !== '--apply')
    throw Error('Explicit release required');
  loadLocalEnvironment();
  const key = process.env.ADMIN_DATABASE_SIGNING_KEY;
  if (!key || !/^[a-f0-9]{64}$/i.test(key)) throw Error('Invalid key');
  // Enforces dedicated migrator, MIGRATION_ALLOW_WRITE and reviewed target fingerprint.
  ({ source } = migrationDataSource(process.env, 'run'));
  await source.initialize();
  await assertRoleSecurity(source, 'migrator');
  runner = source.createQueryRunner();
  await runner.connect();
  await runner.startTransaction();
  await runner.query('LOCK TABLE private.admin_request_key IN EXCLUSIVE MODE');
  const [existing] = await runner.query(
    "SELECT signing_key=decode($1,'hex') AS matches FROM private.admin_request_key WHERE singleton",
    [key],
  );
  if (existing && !existing.matches)
    throw Error('Rotation requires separate review');
  if (!existing)
    await runner.query(
      "INSERT INTO private.admin_request_key(signing_key) VALUES(decode($1,'hex'))",
      [key],
    );
  await runner.commitTransaction();
  console.log(
    'Administrative signing key: configured and matched. Secret omitted.',
  );
} catch {
  if (runner?.isTransactionActive)
    try {
      await runner.rollbackTransaction();
    } catch {
      /* sanitized failure below */
    }
  console.error(
    'Signing key provisioning failed. Check explicit release authorization, reviewed target, migration and matching key. No secret printed.',
  );
  process.exitCode = 1;
} finally {
  try {
    if (runner) await runner.release();
    if (source?.isInitialized) await source.destroy();
  } catch {
    console.error('Signing key provisioning cleanup failed (sanitized).');
    process.exitCode = 1;
  }
}
