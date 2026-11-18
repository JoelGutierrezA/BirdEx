import { postgresOptions, readDatabaseConfig } from './database-config.js';

const url =
  'postgresql://role.project:sentinel%40secret@session.pooler.supabase.com:5432/postgres';

describe('PostgreSQL configuration', () => {
  it('permits explicit disconnected operation with a small default pool', () => {
    expect(readDatabaseConfig({})).toEqual({ url: undefined, poolMax: 3 });
    expect(readDatabaseConfig({ DATABASE_URL: '  ' }).url).toBeUndefined();
  });

  it('preserves encoded credentials and validates Session Mode with a configurable pool', () => {
    expect(
      readDatabaseConfig({
        DATABASE_URL: url,
        DB_POOL_MAX: '2',
        DB_SSL: 'true',
      }),
    ).toEqual({ url, poolMax: 2 });
  });

  it('forbids schema changes, autoload and TLS downgrade in connection options', () => {
    const options = postgresOptions(readDatabaseConfig({ DATABASE_URL: url }));
    expect(options).toMatchObject({
      type: 'postgres',
      entities: [],
      migrations: [],
      synchronize: false,
      migrationsRun: false,
      dropSchema: false,
      installExtensions: false,
      logging: false,
      ssl: { rejectUnauthorized: true },
      connectTimeoutMS: 10_000,
      poolSize: 3,
      extra: { max: 3, query_timeout: 5_000, statement_timeout: 5_000 },
    });
  });

  it.each([
    { DATABASE_URL: 'sentinel-secret-invalid' },
    { DATABASE_URL: url.replace(':5432', ':6543') },
    { DATABASE_URL: url.replace('postgresql:', 'https:') },
    {
      DATABASE_URL: url.replace(
        'session.pooler.supabase.com',
        'unrelated.example.test',
      ),
    },
    { DATABASE_URL: url + '?sslmode=no-verify' },
    { DATABASE_URL: url + '?sslrootcert=sentinel-secret' },
    { DATABASE_URL: url + '#sentinel-secret' },
    { DATABASE_URL: url.replace('sentinel%40secret', 'invalid%QQ') },
    { DATABASE_URL: url.replace('sentinel%40secret', '') },
    { DB_SSL: 'false' },
    { NODE_TLS_REJECT_UNAUTHORIZED: '0' },
    { DB_POOL_MAX: '0' },
    { DB_POOL_MAX: '11' },
    { DB_POOL_MAX: '1.5' },
    { DB_POOL_MAX: 'sentinel-secret' },
    { DB_REQUIRED: 'true' },
    { DB_REQUIRED: 'invalid' },
  ])(
    'rejects unsafe configuration without exposing the supplied value',
    (env) => {
      try {
        readDatabaseConfig(env);
        throw new Error('Expected configuration rejection');
      } catch (error) {
        expect(error).toHaveProperty('name', 'DatabaseConfigurationError');
        expect(String(error)).not.toContain('sentinel');
        expect(error).not.toHaveProperty('cause');
      }
    },
  );
});
