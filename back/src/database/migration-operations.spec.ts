import { MigrationExecutor, DataSource, type QueryRunner } from 'typeorm';
import {
  migrationOperation,
  offlineMigrationPlan,
} from './migration-operations.js';

describe('Migration command operations without network', () => {
  let runner: {
    connect: ReturnType<typeof vi.fn>;
    startTransaction: ReturnType<typeof vi.fn>;
    commitTransaction: ReturnType<typeof vi.fn>;
    rollbackTransaction: ReturnType<typeof vi.fn>;
    release: ReturnType<typeof vi.fn>;
    hasTable: ReturnType<typeof vi.fn>;
    hasSchema: ReturnType<typeof vi.fn>;
    query: ReturnType<typeof vi.fn>;
    isTransactionActive: boolean;
  };
  let source: DataSource;
  beforeEach(() => {
    runner = {
      connect: vi.fn(),
      startTransaction: vi.fn(),
      commitTransaction: vi.fn(),
      rollbackTransaction: vi.fn(),
      release: vi.fn(),
      hasTable: vi.fn().mockResolvedValue(false),
      hasSchema: vi.fn().mockResolvedValue(false),
      query: vi.fn().mockResolvedValue([]),
      isTransactionActive: true,
    };
    source = new DataSource({
      type: 'postgres',
      schema: 'audit',
      migrationsTableName: 'birdex_migrations',
      synchronize: false,
      migrationsRun: false,
      entities: [],
    });
    Object.assign(source, {
      migrations: [{ name: 'CreateBirdexSchemas1794960000000' }],
    });
    vi.spyOn(source, 'createQueryRunner').mockReturnValue(
      runner as unknown as QueryRunner,
    );
  });
  afterEach(() => vi.restoreAllMocks());
  it('lists offline code without claiming remote pending state', () => {
    expect(offlineMigrationPlan()[0]).toContain('remote state not queried');
  });
  it('shows absent history without creating any schema or table', async () => {
    expect(await migrationOperation(source, 'show')).toEqual([
      '[ ] CreateBirdexSchemas1794960000000',
    ]);
    expect(runner.query.mock.calls).toEqual([['SET TRANSACTION READ ONLY']]);
    expect(runner.release).toHaveBeenCalledOnce();
  });
  it('reads existing history using SELECT only', async () => {
    runner.hasTable.mockResolvedValue(true);
    runner.query.mockResolvedValue([
      { name: 'CreateBirdexSchemas1794960000000' },
    ]);
    expect(await migrationOperation(source, 'show')).toEqual([
      '[X] CreateBirdexSchemas1794960000000',
    ]);
    expect(runner.query.mock.calls[1][0]).toMatch(/^SELECT /);
  });
  it('reverts nothing and creates no history when it is absent', async () => {
    runner.query.mockResolvedValue([{ locked: true }]);
    expect(await migrationOperation(source, 'revert')).toEqual([
      'No migration history; nothing reverted.',
    ]);
    expect(runner.query).toHaveBeenCalledTimes(1);
  });
  it('rejects concurrent releases without executing schema SQL', async () => {
    runner.query.mockResolvedValue([{ locked: false }]);
    await expect(migrationOperation(source, 'run')).rejects.toThrow('FAILED');
    expect(runner.query).toHaveBeenCalledTimes(1);
    expect(runner.rollbackTransaction).toHaveBeenCalledOnce();
  });
  it('uses the installed TypeORM executor inside the same locked transaction', async () => {
    runner.query.mockResolvedValue([{ locked: true }]);
    const execute = vi
      .spyOn(MigrationExecutor.prototype, 'executePendingMigrations')
      .mockResolvedValue([]);
    await migrationOperation(source, 'run');
    expect(execute).toHaveBeenCalledOnce();
    expect(runner.query.mock.calls.map(([sql]) => sql)).toEqual([
      'SELECT pg_try_advisory_xact_lock(1360001, 1) AS locked',
      'CREATE SCHEMA IF NOT EXISTS "audit"',
      'REVOKE ALL ON SCHEMA "audit" FROM PUBLIC',
    ]);
    expect(runner.commitTransaction).toHaveBeenCalledOnce();
  });
  it('sanitizes failures and releases the runner', async () => {
    runner.hasTable.mockRejectedValue(
      new Error('sentinel-private-native-details'),
    );
    await expect(migrationOperation(source, 'show')).rejects.toThrow(
      'Migration operation: FAILED (sanitized).',
    );
    expect(runner.rollbackTransaction).toHaveBeenCalledOnce();
    expect(runner.release).toHaveBeenCalledOnce();
  });
});
