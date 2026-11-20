import { DataSource } from 'typeorm';
import { createPostgresDataSource } from './postgres-data-source.js';
import { postgresOptions, readDatabaseConfig } from './database-config.js';

describe('Sanitized PostgreSQL lifecycle', () => {
  it('retains a safe TLS diagnostic code through datasource initialization', async () => {
    vi.spyOn(DataSource.prototype, 'initialize').mockRejectedValue(
      Object.assign(new Error('sentinel-password'), {
        code: 'SELF_SIGNED_CERT_IN_CHAIN',
      }),
    );
    await expect(
      createPostgresDataSource(
        postgresOptions(readDatabaseConfig({})),
      ).initialize(),
    ).rejects.toMatchObject({ startupCode: 'DB_TLS_UNTRUSTED' });
  });
  afterEach(() => vi.restoreAllMocks());

  it.each(['initialize', 'destroy'] as const)(
    'sanitizes native %s failures including stack and cause',
    async (method) => {
      vi.spyOn(DataSource.prototype, method).mockRejectedValue(
        new Error('sentinel-password-and-host'),
      );
      const source = createPostgresDataSource(
        postgresOptions(readDatabaseConfig({})),
      );
      try {
        await source[method]();
        throw new Error('Expected connection failure');
      } catch (error) {
        expect((error as Error).message).toContain(
          'PostgreSQL connection: FAILED',
        );
        expect((error as Error).stack).not.toContain('sentinel');
        expect(error).not.toHaveProperty('cause');
      }
    },
  );
});
