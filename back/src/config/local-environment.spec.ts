import { loadEnvFile } from 'node:process';
import { loadLocalEnvironment } from './local-environment.js';

vi.mock('node:process', () => ({ loadEnvFile: vi.fn() }));

describe('Optional local configuration', () => {
  afterEach(() => vi.resetAllMocks());
  it('allows a missing local file without inventing credentials', () => {
    vi.mocked(loadEnvFile).mockImplementation(() => {
      throw Object.assign(new Error(), { code: 'ENOENT' });
    });
    expect(() => loadLocalEnvironment()).not.toThrow();
  });
  it('does not expose filesystem or parser details on an actual read error', () => {
    vi.mocked(loadEnvFile).mockImplementation(() => {
      throw new Error('sentinel-private-details');
    });
    expect(() => loadLocalEnvironment()).toThrow(
      'No se pudo leer la configuración local del backend.',
    );
  });
});
