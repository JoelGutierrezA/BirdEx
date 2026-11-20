import { readFileSync } from 'node:fs';
import { rootCertificates } from 'node:tls';
import { fileURLToPath } from 'node:url';
import { readDatabaseConfig, postgresOptions } from './database-config.js';

vi.mock('node:fs', () => ({ readFileSync: vi.fn() }));

describe('Explicit trusted CA configuration', () => {
  const env = {
    DATABASE_URL:
      'postgresql://role.project:test@session.pooler.supabase.com:5432/postgres',
    DB_SSL_CA_FILE: '.certs/test-ca.pem',
  };
  afterEach(() => vi.resetAllMocks());

  it('loads an explicitly supplied CA without disabling verification', () => {
    vi.mocked(readFileSync).mockReturnValue(rootCertificates[0]);
    const config = readDatabaseConfig(env);
    expect(postgresOptions(config).ssl).toEqual({
      rejectUnauthorized: true,
      ca: rootCertificates[0],
    });
  });

  it('never reads a certificate file when none is configured', () => {
    readDatabaseConfig({ DATABASE_URL: env.DATABASE_URL });
    expect(readFileSync).not.toHaveBeenCalled();
  });

  it('resolves the supplied relative certificate path from the backend directory', () => {
    vi.mocked(readFileSync).mockReturnValue(rootCertificates[0]);
    readDatabaseConfig({ ...env, DB_SSL_CA_FILE: 'certs/prod-ca-2021.crt' });
    expect(readFileSync).toHaveBeenCalledWith(
      fileURLToPath(new URL('../../certs/prod-ca-2021.crt', import.meta.url)),
      'utf8',
    );
  });

  it.each(['invalid certificate', '-----BEGIN PRIVATE KEY-----'])(
    'rejects unusable CA content',
    (content) => {
      vi.mocked(readFileSync).mockReturnValue(content);
      expect(() => readDatabaseConfig(env)).toThrow(
        'DB_SSL_CA_FILE debe indicar un certificado CA PEM válido y legible.',
      );
    },
  );

  it('does not leak a path or native filesystem error', () => {
    vi.mocked(readFileSync).mockImplementation(() => {
      throw new Error('sentinel-private-path');
    });
    expect(() => readDatabaseConfig(env)).toThrow(
      'DB_SSL_CA_FILE debe indicar un certificado CA PEM válido y legible.',
    );
  });
  it('distinguishes a missing Render Secret File without leaking its path', () => {
    vi.mocked(readFileSync).mockImplementation(() => {
      throw Object.assign(new Error('sentinel-private-path'), {
        code: 'ENOENT',
      });
    });
    try {
      readDatabaseConfig(env);
      throw new Error('expected failure');
    } catch (error) {
      expect(error).toHaveProperty('startupCode', 'DB_CA_FILE_NOT_FOUND');
      expect(String(error)).not.toContain('sentinel');
    }
  });
});
