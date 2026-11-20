import {
  SafeStartupError,
  postgresFailure,
  startupDiagnostic,
} from './startup-errors.js';
describe('Safe startup diagnostics', () => {
  it.each([
    ['SELF_SIGNED_CERT_IN_CHAIN', 'DB_TLS_UNTRUSTED'],
    ['ERR_TLS_CERT_ALTNAME_INVALID', 'DB_TLS_HOSTNAME'],
    ['CERT_HAS_EXPIRED', 'DB_TLS_EXPIRED'],
    ['ENOTFOUND', 'DB_DNS'],
    ['ETIMEDOUT', 'DB_TIMEOUT'],
    ['28P01', 'DB_AUTH'],
    ['42501', 'DB_PERMISSION'],
    ['ECONNREFUSED', 'DB_REFUSED'],
  ])('classifies %s without keeping native secrets', (native, expected) => {
    const error = postgresFailure(
      Object.assign(
        new Error(
          'postgresql://secret:password@private-server/db token=secret',
        ),
        { code: native, detail: 'private details' },
      ),
    );
    const report = startupDiagnostic(error, 'nest-initialization');
    expect(report.code).toBe(expected);
    expect(error).not.toHaveProperty('cause');
    expect(JSON.stringify(report)).not.toMatch(
      /postgresql:\/\/|password|private-server|token=secret|private details/,
    );
    expect(error.stack).not.toContain('private-server');
  });
  it('never prints an arbitrary error, code or cause', () => {
    const native = {
      message: 'sentinel-password',
      code: 'SENTINEL_SECRET',
      cause: new Error('sentinel-token'),
    };
    expect(JSON.stringify(startupDiagnostic(native, 'listen'))).not.toContain(
      'sentinel',
    );
    expect(startupDiagnostic(native, 'listen').code).toBe('STARTUP_FAILED');
    expect(startupDiagnostic({ code: 'EADDRINUSE' }, 'listen').code).toBe(
      'LISTEN_IN_USE',
    );
    expect(
      startupDiagnostic(
        new SafeStartupError('DB_CA_FILE_NOT_FOUND', 'sentinel-secret'),
        'nest-initialization',
      ).message,
    ).not.toContain('sentinel');
  });
});
