import { migrationConfiguration } from './migration-config.js';

const migrationUrl =
  'postgresql://birdex_migrator.project:test@session.pooler.supabase.com:5432/postgres';
const env = {
  MIGRATION_DATABASE_URL: migrationUrl,
  DATABASE_URL: migrationUrl.replace('birdex_migrator.', 'runtime.'),
};

describe('Dedicated migration configuration', () => {
  it('requires birdex_migrator rather than an administrative maintenance identity', () => {
    expect(() =>
      migrationConfiguration(
        {
          ...env,
          MIGRATION_DATABASE_URL: migrationUrl.replace(
            'birdex_migrator.',
            'postgres.',
          ),
        },
        'show',
      ),
    ).toThrow('Dedicated birdex_migrator role is required');
  });
  it('requires migration credentials even when application credentials exist', () => {
    expect(() =>
      migrationConfiguration({ DATABASE_URL: migrationUrl }, 'show'),
    ).toThrow('MIGRATION_DATABASE_URL is required');
  });
  it('rejects reuse of an application role', () => {
    expect(() =>
      migrationConfiguration({ ...env, DATABASE_URL: migrationUrl }, 'show'),
    ).toThrow('roles must differ');
  });
  it('reuses TLS and preserves all schema safety options while registering compiled migrations', () => {
    const { options, fingerprint } = migrationConfiguration(env, 'show');
    expect(options).toMatchObject({
      type: 'postgres',
      url: migrationUrl,
      schema: 'audit',
      migrationsTableName: 'birdex_migrations',
      synchronize: false,
      migrationsRun: false,
      dropSchema: false,
      installExtensions: false,
      logging: false,
      poolSize: 1,
      ssl: { rejectUnauthorized: true },
      entities: [],
    });
    expect(options.migrations).toHaveLength(6);
    expect(fingerprint).toMatch(/^[a-f0-9]{64}$/);
  });
  it.each(['run', 'revert'] as const)(
    'blocks %s without explicit write authorization',
    (command) => {
      expect(() => migrationConfiguration(env, command)).toThrow(
        'write disabled',
      );
    },
  );
  it('requires a reviewed target fingerprint for writes', () => {
    expect(() =>
      migrationConfiguration({ ...env, MIGRATION_ALLOW_WRITE: 'true' }, 'run'),
    ).toThrow('fingerprint');
    const { fingerprint } = migrationConfiguration(env, 'show');
    expect(() =>
      migrationConfiguration(
        {
          ...env,
          MIGRATION_ALLOW_WRITE: 'true',
          MIGRATION_TARGET_FINGERPRINT: fingerprint,
        },
        'run',
      ),
    ).not.toThrow();
  });
  it('fingerprints change for a different project but never depend on the password', () => {
    const base = migrationConfiguration(env, 'show').fingerprint;
    expect(
      migrationConfiguration(
        {
          ...env,
          MIGRATION_DATABASE_URL: migrationUrl.replace(':test@', ':changed@'),
        },
        'show',
      ).fingerprint,
    ).toBe(base);
    expect(
      migrationConfiguration(
        {
          ...env,
          MIGRATION_DATABASE_URL: migrationUrl.replace('.project:', '.other:'),
        },
        'show',
      ).fingerprint,
    ).not.toBe(base);
  });
});
