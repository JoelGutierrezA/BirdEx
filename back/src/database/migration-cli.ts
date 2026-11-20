import 'reflect-metadata';
import type { DataSource } from 'typeorm';
import { loadLocalEnvironment } from '../config/local-environment.js';
import { migrationDataSource } from './migration-data-source.js';
import { assertRoleSecurity } from './role-security.js';
import {
  offlineMigrationPlan,
  migrationOperation,
} from './migration-operations.js';

let source: DataSource | undefined;
try {
  const [command, ...args] = process.argv.slice(2);
  if (
    !['show', 'run', 'revert'].includes(command ?? '') ||
    args.some((arg) => arg !== '--offline') ||
    (args.length && command !== 'show')
  ) {
    throw new Error('Invalid migration command.');
  }
  if (command === 'show' && args.includes('--offline')) {
    console.log(offlineMigrationPlan().join('\n'));
  } else {
    loadLocalEnvironment();
    const prepared = migrationDataSource(
      process.env,
      command as 'show' | 'run' | 'revert',
    );
    source = prepared.source;
    await source.initialize();
    await assertRoleSecurity(
      source,
      'migrator',
      process.env.MIGRATION_ALLOW_SCHEMA_BOOTSTRAP === 'true',
    );
    const lines = await migrationOperation(
      source,
      command as 'show' | 'run' | 'revert',
    );
    await source.destroy();
    console.log(`Migration target fingerprint: ${prepared.fingerprint}`);
    console.log(lines.join('\n'));
  }
} catch {
  console.error(
    'Migration command: FAILED. Check dedicated credentials, TLS, target and release authorization.',
  );
  process.exitCode = 1;
} finally {
  if (source?.isInitialized)
    try {
      await source.destroy();
    } catch {
      console.error('Migration cleanup: FAILED (sanitized).');
      process.exitCode = 1;
    }
}
