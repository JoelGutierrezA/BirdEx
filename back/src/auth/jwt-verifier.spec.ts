import { generateKeyPair, exportJWK, SignJWT } from 'jose';
import { JwtVerifier, isVerifiedIdentity } from './jwt-verifier.js';
import { AdminRequestSigner } from './admin-request-signer.js';
import { createHmac } from 'node:crypto';

const subject = '11111111-1111-4111-8111-111111111111';
const session = '22222222-2222-4222-8222-222222222222';
describe('Supabase JWT verification without external accounts', () => {
  let pair: Awaited<ReturnType<typeof generateKeyPair>>;
  beforeEach(async () => {
    pair = await generateKeyPair('ES256');
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co');
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
    const jwk = {
      ...(await exportJWK(pair.publicKey)),
      kid: 'test',
      alg: 'ES256',
      use: 'sig',
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: unknown) =>
        String(url).endsWith('jwks.json')
          ? new Response(JSON.stringify({ keys: [jwk] }), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            })
          : new Response(
              JSON.stringify({
                id: subject,
                email_confirmed_at: new Date().toISOString(),
                user_metadata: { role: 'administrador' },
              }),
              { status: 200 },
            ),
      ),
    );
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  async function token(
    overrides: Record<string, unknown> = {},
    issuer = 'https://test.supabase.co/auth/v1',
    audience = 'authenticated',
    key = pair.privateKey,
  ) {
    return new SignJWT({
      role: 'authenticated',
      session_id: session,
      ...overrides,
    })
      .setProtectedHeader({ alg: 'ES256', kid: 'test' })
      .setSubject(subject)
      .setIssuer(issuer)
      .setAudience(audience)
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(key);
  }
  it('checks an asymmetric signature, issuer, audience, subject and live email confirmation', async () => {
    const identity = await new JwtVerifier().verify(await token());
    expect(identity.id).toBe(subject);
    expect(identity.sessionId).toBe(session);
    expect(identity).not.toHaveProperty('role');
  });
  it('signs administrative requests only from immutable, verified JWT identities', async () => {
    const identity = await new JwtVerifier().verify(await token());
    vi.stubEnv('ADMIN_DATABASE_SIGNING_KEY', 'ab'.repeat(32));
    expect(isVerifiedIdentity(identity)).toBe(true);
    expect(Object.isFrozen(identity)).toBe(true);
    const signed = new AdminRequestSigner().sign(
      identity,
      '123',
      'get',
      subject,
      '{}',
    );
    expect(signed.signature).toBe(
      createHmac('sha256', Buffer.from('ab'.repeat(32), 'hex'))
        .update(signed.assertion)
        .digest('hex'),
    );
    expect(JSON.parse(signed.assertion)).toMatchObject({
      sub: subject,
      sid: session,
      tx: '123',
      operation: 'get',
      target: subject,
    });
    expect(() =>
      new AdminRequestSigner().sign(
        { ...identity },
        '123',
        'get',
        subject,
        '{}',
      ),
    ).toThrow('identidad verificada');
    expect(() => Object.assign(identity, { id: session })).toThrow();
  });
  it('does not allow raw headers, metadata or a fabricated identity to acquire a database capability', () => {
    const fake = {
      id: subject,
      sessionId: session,
      expiresAt: Math.floor(Date.now() / 1000) + 600,
      issuedAt: 1,
      metadata: { role: 'administrador' },
    };
    expect(() =>
      new AdminRequestSigner().sign(fake, '123', 'delete', session, '{}'),
    ).toThrow('identidad verificada');
  });
  it('fails closed when the signing key is absent without logging it', async () => {
    const identity = await new JwtVerifier().verify(await token());
    vi.stubEnv('ADMIN_DATABASE_SIGNING_KEY', '');
    expect(() =>
      new AdminRequestSigner().sign(identity, '123', 'get', subject, '{}'),
    ).toThrow('ADMIN_DATABASE_SIGNING_KEY');
  });
  it.each([
    'issuer',
    'audience',
    'expired',
    'subject',
    'session',
    'signature',
    'role',
    'malformed',
  ])('rejects %s', async (kind) => {
    let value = await token();
    if (kind === 'issuer')
      value = await token({}, 'https://other.supabase.co/auth/v1');
    if (kind === 'audience') value = await token({}, undefined, 'other');
    if (kind === 'expired')
      value = await new SignJWT({ role: 'authenticated', session_id: session })
        .setProtectedHeader({ alg: 'ES256', kid: 'test' })
        .setSubject(subject)
        .setIssuer('https://test.supabase.co/auth/v1')
        .setAudience('authenticated')
        .setIssuedAt()
        .setExpirationTime(1)
        .sign(pair.privateKey);
    if (kind === 'subject')
      value = await new SignJWT({ role: 'authenticated', session_id: session })
        .setProtectedHeader({ alg: 'ES256', kid: 'test' })
        .setSubject('not-a-uuid')
        .setIssuer('https://test.supabase.co/auth/v1')
        .setAudience('authenticated')
        .setIssuedAt()
        .setExpirationTime('5m')
        .sign(pair.privateKey);
    if (kind === 'session') value = await token({ session_id: 'bad' });
    if (kind === 'signature')
      value = await token(
        {},
        undefined,
        undefined,
        (await generateKeyPair('ES256')).privateKey,
      );
    if (kind === 'role') value = await token({ role: 'service_role' });
    if (kind === 'malformed') value = 'not-a-token';
    await expect(new JwtVerifier().verify(value)).rejects.toMatchObject({
      status: 401,
    });
  });
  it('rejects symmetric tokens even with valid issuer and audience', async () => {
    const value = await new SignJWT({
      session_id: session,
      role: 'authenticated',
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(subject)
      .setIssuedAt()
      .setExpirationTime('5m')
      .setIssuer('https://test.supabase.co/auth/v1')
      .setAudience('authenticated')
      .sign(
        new TextEncoder().encode(
          'local-test-key-only-at-least-thirty-two-bytes',
        ),
      );
    await expect(new JwtVerifier().verify(value)).rejects.toMatchObject({
      status: 401,
    });
  });
  it('never trusts editable metadata as email verification', async () => {
    const original = globalThis.fetch;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (...args: Parameters<typeof fetch>) =>
        (args[0] instanceof Request
          ? args[0].url
          : args[0] instanceof URL
            ? args[0].href
            : args[0]
        ).endsWith('jwks.json')
          ? original(...args)
          : new Response(
              JSON.stringify({
                id: subject,
                email_confirmed_at: null,
                user_metadata: { email_verified: true },
              }),
            ),
      ),
    );
    await expect(new JwtVerifier().verify(await token())).rejects.toMatchObject(
      { status: 401 },
    );
  });
});
