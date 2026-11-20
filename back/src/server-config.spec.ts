import { readServerConfig } from './server-config.js';

describe('Deployment configuration', () => {
  it('supports explicit deny-all CORS before a frontend domain exists', () => {
    expect(
      readServerConfig({
        NODE_ENV: 'production',
        CORS_ORIGINS: 'none',
        PORT: '10000',
      }),
    ).toEqual({ port: 10000, corsOrigins: [] });
  });
  it('preserves local defaults without future credentials', () => {
    expect(readServerConfig({})).toEqual({
      port: 3000,
      corsOrigins: ['http://localhost:4200', 'http://127.0.0.1:4200'],
    });
  });
  it('uses exact HTTPS production origins and Render PORT', () => {
    expect(
      readServerConfig({
        NODE_ENV: 'production',
        PORT: '10000',
        CORS_ORIGINS:
          'https://pages.example.test, https://bird.example.test,https://pages.example.test',
      }),
    ).toEqual({
      port: 10000,
      corsOrigins: ['https://pages.example.test', 'https://bird.example.test'],
    });
  });
  it.each([
    { NODE_ENV: 'production' },
    { NODE_ENV: 'production', CORS_ORIGINS: '' },
    { CORS_ORIGINS: '*' },
    { CORS_ORIGINS: 'https://*.pages.dev' },
    { CORS_ORIGINS: 'https://pages.example.test/path' },
    { CORS_ORIGINS: 'https://user:secret@pages.example.test' },
    { CORS_ORIGINS: 'https://pages.example.test?x=1' },
    { NODE_ENV: 'production', CORS_ORIGINS: 'http://pages.example.test' },
    { PORT: '0' },
    { PORT: '65536' },
    { PORT: 'invalid' },
    { NODE_ENV: 'invalid' },
  ])('rejects invalid or permissive configuration', (env) => {
    expect(() => readServerConfig(env)).toThrow();
  });
});
