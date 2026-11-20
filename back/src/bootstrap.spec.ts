import { bootstrap } from './bootstrap.js';
import { SafeStartupError } from './config/startup-errors.js';
const factory = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock('@nestjs/core', () => ({ NestFactory: factory }));
const errors = vi.fn();
vi.mock('./app.module.js', () => ({ AppModule: class {} }));
vi.mock('./config/local-environment.js', () => ({
  loadLocalEnvironment: vi.fn(),
}));
describe('Production bootstrap', () => {
  const app = {
    setGlobalPrefix: vi.fn(),
    enableCors: vi.fn(),
    enableShutdownHooks: vi.fn(),
    listen: vi.fn(),
    close: vi.fn(),
    useLogger: vi.fn(),
  };
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('PORT', '10000');
    vi.stubEnv('CORS_ORIGINS', 'none');
    vi.spyOn(console, 'error').mockImplementation(errors);
    factory.create.mockResolvedValue(app as never);
    app.listen.mockResolvedValue(undefined);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });
  it('binds Render PORT on all interfaces and keeps startup exceptions catchable', async () => {
    expect(await bootstrap()).toBe(true);
    expect(app.listen).toHaveBeenCalledWith(10000, '0.0.0.0');
    expect(factory.create).toHaveBeenCalledWith(expect.anything(), {
      abortOnError: false,
      logger: ['log', 'warn'],
    });
    expect(app.enableCors).toHaveBeenCalledWith({ origin: [] });
  });
  it('reports missing production CORS before attempting Nest or database initialization', async () => {
    vi.stubEnv('CORS_ORIGINS', '');
    expect(await bootstrap()).toBe(false);
    expect(factory.create).not.toHaveBeenCalled();
    expect(JSON.parse(errors.mock.calls[0][0])).toMatchObject({
      stage: 'server-config',
      code: 'CORS_REQUIRED',
    });
  });
  it('preserves sanitized database failure codes without printing native data', async () => {
    factory.create.mockRejectedValue(
      new SafeStartupError('DB_TLS_UNTRUSTED', 'sentinel-password'),
    );
    expect(await bootstrap()).toBe(false);
    const output = String(errors.mock.calls[0][0]);
    expect(output).not.toContain('sentinel');
    expect(JSON.parse(output).code).toBe('DB_TLS_UNTRUSTED');
  });
  it('closes the app after a listen failure and returns a safe cause', async () => {
    app.listen.mockRejectedValue(
      Object.assign(new Error('sentinel-token'), { code: 'EADDRINUSE' }),
    );
    expect(await bootstrap()).toBe(false);
    expect(app.close).toHaveBeenCalled();
    expect(JSON.parse(errors.mock.calls[0][0])).toMatchObject({
      stage: 'listen',
      code: 'LISTEN_IN_USE',
    });
  });
});
