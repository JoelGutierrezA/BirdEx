import { AuthFoundation1795046400002 } from './migrations/1795046400002-auth-foundation.js';
import { AdminUsers1795219200000 } from './migrations/1795219200000-admin-users.js';
import { EditorialCatalog1795392000000 } from './migrations/1795392000000-editorial-catalog.js';
import { LinkSupabaseUsers1795046400001 } from './migrations/1795046400001-link-supabase-users.js';
import { CreateInitialDomain1795046400000 } from './migrations/1795046400000-create-initial-domain.js';
import { createHash } from 'node:crypto';
import { readDatabaseConfig, postgresOptions } from './database-config.js';
import { CreateBirdexSchemas1794960000000 } from './migrations/1794960000000-create-birdex-schemas.js';

export const MIGRATIONS = [
  CreateBirdexSchemas1794960000000,
  CreateInitialDomain1795046400000,
  LinkSupabaseUsers1795046400001,
  AuthFoundation1795046400002,
  AdminUsers1795219200000,
  EditorialCatalog1795392000000,
];
export type MigrationCommand = 'show' | 'run' | 'revert';

function identity(value: string) {
  const url = new URL(value);
  const user = decodeURIComponent(url.username);
  const separator = user.lastIndexOf('.');
  if (separator < 1 || separator === user.length - 1)
    throw new Error('Migration configuration: invalid pooler identity.');
  return {
    role: user.slice(0, separator),
    target: [
      url.hostname,
      url.port,
      url.pathname,
      user.slice(separator + 1),
    ].join('|'),
  };
}

export function migrationConfiguration(
  env: NodeJS.ProcessEnv,
  command: MigrationCommand,
) {
  // Protección antes de construir DataSource o abrir una conexión.
  if (command !== 'show' && env.MIGRATION_ALLOW_WRITE !== 'true') {
    throw new Error(
      'Migration write disabled: explicit release authorization required.',
    );
  }
  if (!env.MIGRATION_DATABASE_URL?.trim())
    throw new Error(
      'MIGRATION_DATABASE_URL is required; no application fallback.',
    );
  const config = readDatabaseConfig({
    ...env,
    DATABASE_URL: env.MIGRATION_DATABASE_URL,
    DB_REQUIRED: 'true',
    DB_POOL_MAX: '1',
  });
  const migrationIdentity = identity(config.url!);
  if (migrationIdentity.role !== 'birdex_migrator')
    throw new Error('Dedicated birdex_migrator role is required.');
  if (
    env.MIGRATION_ALLOW_SCHEMA_BOOTSTRAP !== undefined &&
    !['true', 'false'].includes(env.MIGRATION_ALLOW_SCHEMA_BOOTSTRAP)
  ) {
    throw new Error('MIGRATION_ALLOW_SCHEMA_BOOTSTRAP must be true or false.');
  }
  if (env.DATABASE_URL?.trim()) {
    let applicationRole: string;
    try {
      applicationRole = identity(env.DATABASE_URL.trim()).role;
    } catch {
      throw new Error(
        'Application identity cannot be verified for credential separation.',
      );
    }
    if (applicationRole === migrationIdentity.role)
      throw new Error('Migration and application database roles must differ.');
  }
  const fingerprint = createHash('sha256')
    .update(migrationIdentity.target)
    .digest('hex');
  if (command !== 'show' && env.MIGRATION_TARGET_FINGERPRINT !== fingerprint) {
    throw new Error(
      'Migration target fingerprint must be reviewed and explicitly confirmed.',
    );
  }
  return {
    fingerprint,
    options: {
      ...postgresOptions(config),
      schema: 'audit',
      migrations: MIGRATIONS,
      migrationsTableName: 'birdex_migrations',
      migrationsTransactionMode: 'all' as const,
    },
  };
}
