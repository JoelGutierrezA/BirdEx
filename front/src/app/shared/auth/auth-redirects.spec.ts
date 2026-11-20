import { authRedirectUrl } from './auth-redirects';
describe('Auth redirects', () => {
  it('uses exact existing development routes', () => {
    expect(authRedirectUrl(undefined, 'http://localhost:4200', 'confirmation', false)).toBe(
      'http://localhost:4200/auth/callback',
    );
    expect(authRedirectUrl(undefined, 'http://localhost:4200', 'recovery', false)).toBe(
      'http://localhost:4200/restablecer-contrasena',
    );
  });
  it('requires an explicit matching HTTPS production origin', () => {
    expect(() =>
      authRedirectUrl(undefined, 'https://review.example.test', 'confirmation', false),
    ).toThrow();
    expect(
      authRedirectUrl(
        'https://review.example.test',
        'https://review.example.test',
        'confirmation',
        true,
      ),
    ).toBe('https://review.example.test/auth/callback');
    expect(() =>
      authRedirectUrl(undefined, 'https://review.example.test', 'confirmation', true),
    ).toThrow();
  });
  it.each([
    'https://evil.example.test',
    'https://review.example.test/path',
    'https://review.example.test?redirect=evil',
    'https://user:password@review.example.test',
    'http://review.example.test',
    'https://*.example.test',
    'https://localhost',
  ])('rejects arbitrary or malformed origin %s', (origin) => {
    expect(() =>
      authRedirectUrl(origin, 'https://review.example.test', 'recovery', true),
    ).toThrow();
  });
});
