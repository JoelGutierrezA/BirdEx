import { loadLocalEnvironment } from '../config/local-environment.js';
import { readDatabaseConfig, postgresOptions } from './database-config.js';
import { createPostgresDataSource } from './postgres-data-source.js';
import { assertRoleSecurity, assertRuntimeIdentity } from './role-security.js';
import type { DataSource } from 'typeorm';

let source: DataSource | undefined;
try {
  loadLocalEnvironment();
  const config = readDatabaseConfig();
  if (!config.url) throw new Error();
  assertRuntimeIdentity(config.url);
  source = createPostgresDataSource(postgresOptions(config));
  await source.initialize();
  await assertRoleSecurity(source, 'runtime');
  await source.destroy();
  console.log('PostgreSQL runtime role: OK');
} catch {
  console.error(
    'PostgreSQL runtime role: FAILED (configuration, identity or privileges).',
  );
  process.exitCode = 1;
} finally {
  if (source?.isInitialized)
    try {
      await source.destroy();
    } catch {
      process.exitCode = 1;
    }
}
