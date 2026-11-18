import {
  postgresOptions,
  readDatabaseConfig,
  type DatabaseConfig,
} from './database-config.js';
import { createPostgresDataSource } from './postgres-data-source.js';

export async function checkPostgresConnection(
  config: DatabaseConfig = readDatabaseConfig(),
): Promise<void> {
  if (!config.url)
    throw new Error(
      'PostgreSQL connection: FAILED (DATABASE_URL not configured).',
    );
  const source = createPostgresDataSource(postgresOptions(config));
  let failure: Error | undefined;
  try {
    await source.initialize();
    const rows = await source.query<{ connected: number }[]>(
      'SELECT 1 AS connected;',
    );
    if (rows.length !== 1 || rows[0].connected !== 1) throw new Error();
  } catch {
    failure = new Error('PostgreSQL connection: FAILED.');
  } finally {
    try {
      if (source.isInitialized) await source.destroy();
    } catch {
      failure ??= new Error(
        'PostgreSQL connection: FAILED (resource cleanup).',
      );
    }
  }
  if (failure) throw failure;
}
