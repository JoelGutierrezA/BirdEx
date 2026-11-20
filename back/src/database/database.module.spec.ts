import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { DatabaseModule } from './database.module.js';
import * as roleSecurity from './role-security.js';

describe('Nest PostgreSQL integration', () => {
  it('checks production runtime privileges exactly once before exposing the connection', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://birdex_runtime.project:test@session.pooler.supabase.com:5432/postgres',
    );
    const initialize = vi
      .spyOn(DataSource.prototype, 'initialize')
      .mockImplementation(async function (this: DataSource) {
        Object.assign(this, { isInitialized: true });
        return this;
      });
    const destroy = vi
      .spyOn(DataSource.prototype, 'destroy')
      .mockImplementation(async function (this: DataSource) {
        Object.assign(this, { isInitialized: false });
      });
    const check = vi
      .spyOn(roleSecurity, 'assertRoleSecurity')
      .mockResolvedValue();
    const module = await Test.createTestingModule({
      imports: [DatabaseModule],
    }).compile();
    await module.init();
    try {
      expect(initialize).toHaveBeenCalledOnce();
      expect(check).toHaveBeenCalledWith(module.get(DataSource), 'runtime');
    } finally {
      await module.close();
    }
    expect(destroy).toHaveBeenCalledOnce();
  });

  it('closes and rejects an unsafe production runtime instead of falling back', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://birdex_runtime.project:test@session.pooler.supabase.com:5432/postgres',
    );
    vi.spyOn(DataSource.prototype, 'initialize').mockImplementation(
      async function (this: DataSource) {
        Object.assign(this, { isInitialized: true });
        return this;
      },
    );
    const destroy = vi
      .spyOn(DataSource.prototype, 'destroy')
      .mockImplementation(async function (this: DataSource) {
        Object.assign(this, { isInitialized: false });
      });
    vi.spyOn(roleSecurity, 'assertRoleSecurity').mockRejectedValue(
      new Error('sentinel-private-error'),
    );
    await expect(
      Test.createTestingModule({ imports: [DatabaseModule] }).compile(),
    ).rejects.toThrow('Production PostgreSQL runtime role validation failed.');
    expect(destroy).toHaveBeenCalledOnce();
  });

  it('rejects an administrative production URL before opening any connection', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://postgres.project:test@session.pooler.supabase.com:5432/postgres',
    );
    const initialize = vi.spyOn(DataSource.prototype, 'initialize');
    await expect(
      Test.createTestingModule({ imports: [DatabaseModule] }).compile(),
    ).rejects.toThrow('Dedicated birdex_runtime identity is required.');
    expect(initialize).not.toHaveBeenCalled();
  });
  beforeEach(() => {
    vi.stubEnv('DATABASE_URL', '');
    vi.stubEnv('DB_REQUIRED', 'false');
    vi.stubEnv('DB_SSL', 'true');
    vi.stubEnv('DB_POOL_MAX', '3');
    vi.stubEnv('NODE_TLS_REJECT_UNAUTHORIZED', '');
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('starts without database configuration and never opens a connection', async () => {
    const initialize = vi.spyOn(DataSource.prototype, 'initialize');
    const module = await Test.createTestingModule({
      imports: [DatabaseModule],
    }).compile();
    await module.init();
    try {
      expect(module.get(DataSource).isInitialized).toBe(false);
      expect(initialize).not.toHaveBeenCalled();
    } finally {
      await module.close();
    }
  });

  it('uses one configured datasource and closes it with the Nest lifecycle', async () => {
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://role.project:test@session.pooler.supabase.com:5432/postgres',
    );
    const initialize = vi
      .spyOn(DataSource.prototype, 'initialize')
      .mockImplementation(async function (this: DataSource) {
        Object.assign(this, { isInitialized: true });
        return this;
      });
    const destroy = vi
      .spyOn(DataSource.prototype, 'destroy')
      .mockImplementation(async function (this: DataSource) {
        Object.assign(this, { isInitialized: false });
      });
    const module = await Test.createTestingModule({
      imports: [DatabaseModule],
    }).compile();
    await module.init();
    const source = module.get(DataSource);
    expect(source.isInitialized).toBe(true);
    expect(module.get(DataSource)).toBe(source);
    expect(initialize).toHaveBeenCalledOnce();
    await module.close();
    expect(destroy).toHaveBeenCalledOnce();
    expect(source.isInitialized).toBe(false);
  });

  it('does not retry or silently disable a configured connection that fails', async () => {
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://role.project:test@session.pooler.supabase.com:5432/postgres',
    );
    const initialize = vi
      .spyOn(DataSource.prototype, 'initialize')
      .mockRejectedValue(new Error('sentinel-native-details'));
    await expect(
      Test.createTestingModule({ imports: [DatabaseModule] }).compile(),
    ).rejects.toThrow('PostgreSQL connection: FAILED (TLS or connectivity).');
    expect(initialize).toHaveBeenCalledOnce();
  });
});
