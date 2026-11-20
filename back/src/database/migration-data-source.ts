import { createPostgresDataSource } from './postgres-data-source.js';
import {
  migrationConfiguration,
  type MigrationCommand,
} from './migration-config.js';

/** Fábrica sin efectos al importar: no forma parte de DatabaseModule runtime. */
export function migrationDataSource(
  env: NodeJS.ProcessEnv,
  command: MigrationCommand,
) {
  const { options, fingerprint } = migrationConfiguration(env, command);
  return { source: createPostgresDataSource(options), fingerprint };
}
