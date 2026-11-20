import { DataSource, type DataSourceOptions } from 'typeorm';
import { postgresFailure, SafeStartupError } from '../config/startup-errors.js';

/** Los errores nativos pueden contener credenciales, SQL o datos del servidor. */
class SanitizedPostgresDataSource extends DataSource {
  override async initialize(): Promise<this> {
    try {
      return await super.initialize();
    } catch (error) {
      throw postgresFailure(error);
    }
  }

  override async destroy(): Promise<void> {
    try {
      await super.destroy();
    } catch {
      throw new SafeStartupError(
        'DB_CLEANUP_FAILED',
        'PostgreSQL connection: FAILED (resource cleanup).',
      );
    }
  }
}

export function createPostgresDataSource(
  options: DataSourceOptions,
): DataSource {
  try {
    return new SanitizedPostgresDataSource(options);
  } catch {
    throw new SafeStartupError(
      'DB_CONFIG_INVALID',
      'PostgreSQL connection: FAILED (configuration).',
    );
  }
}
