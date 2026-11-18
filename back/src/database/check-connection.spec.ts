import { checkPostgresConnection } from './check-connection.js';
import { createPostgresDataSource } from './postgres-data-source.js';

vi.mock('./postgres-data-source.js', () => ({
  createPostgresDataSource: vi.fn(),
}));

describe('Read-only connectivity probe', () => {
  const config = { url: 'synthetic-test-url', poolMax: 3 };
  let source: {
    isInitialized: boolean;
    initialize: ReturnType<typeof vi.fn>;
    query: ReturnType<typeof vi.fn>;
    destroy: ReturnType<typeof vi.fn>;
  };
  beforeEach(() => {
    source = {
      isInitialized: false,
      initialize: vi.fn(),
      query: vi.fn(),
      destroy: vi.fn(),
    };
    source.initialize.mockImplementation(async () => {
      source.isInitialized = true;
    });
    source.destroy.mockImplementation(async () => {
      source.isInitialized = false;
    });
    source.query.mockResolvedValue([{ connected: 1 }]);
    vi.mocked(createPostgresDataSource).mockReturnValue(source as never);
  });
  afterEach(() => vi.clearAllMocks());

  it('connects once, executes only the fixed SELECT and closes', async () => {
    await checkPostgresConnection(config);
    expect(source.initialize).toHaveBeenCalledOnce();
    expect(source.query.mock.calls).toEqual([['SELECT 1 AS connected;']]);
    expect(source.destroy).toHaveBeenCalledOnce();
    expect(source.isInitialized).toBe(false);
  });

  it('closes after query failure without propagating native details', async () => {
    source.query.mockRejectedValue(new Error('sentinel-password'));
    await expect(checkPostgresConnection(config)).rejects.toThrow(
      'PostgreSQL connection: FAILED.',
    );
    expect(source.destroy).toHaveBeenCalledOnce();
  });

  it('fails an unexpected SELECT result and still closes', async () => {
    source.query.mockResolvedValue([{ connected: 0 }]);
    await expect(checkPostgresConnection(config)).rejects.toThrow(
      'PostgreSQL connection: FAILED.',
    );
    expect(source.destroy).toHaveBeenCalledOnce();
  });

  it('fails connection without queries or a false success', async () => {
    source.initialize.mockRejectedValue(new Error('sentinel-password'));
    await expect(checkPostgresConnection(config)).rejects.toThrow(
      'PostgreSQL connection: FAILED.',
    );
    expect(source.query).not.toHaveBeenCalled();
    expect(source.destroy).not.toHaveBeenCalled();
  });

  it('does not construct a datasource when configuration is absent', async () => {
    await expect(
      checkPostgresConnection({ url: undefined, poolMax: 3 }),
    ).rejects.toThrow('DATABASE_URL not configured');
    expect(createPostgresDataSource).not.toHaveBeenCalled();
  });

  it('does not report success or leak details when closing fails', async () => {
    source.destroy.mockRejectedValue(new Error('sentinel-native-cleanup'));
    await expect(checkPostgresConnection(config)).rejects.toThrow(
      'PostgreSQL connection: FAILED (resource cleanup).',
    );
  });
});
