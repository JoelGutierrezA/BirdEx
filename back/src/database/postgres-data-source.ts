import { DataSource, type DataSourceOptions } from 'typeorm';

/** Los errores nativos pueden contener credenciales, SQL o datos del servidor. */
class SanitizedPostgresDataSource extends DataSource {
  override async initialize(): Promise<this> {
    try {
      return await super.initialize();
    } catch {
      throw new Error('PostgreSQL connection: FAILED (TLS or connectivity).');
    }
  }

  override async destroy(): Promise<void> {
    try {
      await super.destroy();
    } catch {
      throw new Error('PostgreSQL connection: FAILED (resource cleanup).');
    }
  }
}

export function createPostgresDataSource(
  options: DataSourceOptions,
): DataSource {
  try {
    return new SanitizedPostgresDataSource(options);
  } catch {
    throw new Error('PostgreSQL connection: FAILED (configuration).');
  }
}
