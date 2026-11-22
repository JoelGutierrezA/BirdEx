import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { Session, SupabaseClient, AuthChangeEvent } from '@supabase/supabase-js';
import { AuthService, SUPABASE_CLIENT, type Identity } from './auth.service';
import {
  DemoSessionService,
  DEMO_SESSION_KEY,
  SESSION_ACCESS,
} from '../session/demo-session.service';
import { APP_ENVIRONMENT } from '../config/app-environment';

const first = '11111111-1111-4111-8111-111111111111';
const second = '22222222-2222-4222-8222-222222222222';
const dto = (id = first): Identity => ({
  id,
  username: 'explorador',
  role: 'usuario',
  status: 'active',
  permissions: ['profile:own'],
  profile: {
    publicName: 'Explorador',
    bio: null,
    visibility: 'private',
    countryCode: null,
    adminAreaId: null,
    avatarAssetId: null,
  },
  preferences: {
    defaultAdminAreaId: null,
    defaultSightingVisibility: 'private',
    defaultLocationMode: 'hidden',
  },
});
const session = (id = first) =>
  ({
    access_token: `verified-${id}`,
    expires_at: Math.floor(Date.now() / 1000) + 300,
    user: { id },
  }) as Session;
describe('Real Supabase session orchestration (mocked SDK; no external accounts)', () => {
  let sdk: { auth: Record<string, ReturnType<typeof vi.fn>> };
  let event: (name: AuthChangeEvent, value: Session | null) => void;
  let request: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    sessionStorage.removeItem(DEMO_SESSION_KEY);
    sdk = {
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
        onAuthStateChange: vi.fn().mockImplementation((fn) => {
          event = fn;
          return { data: { subscription: { unsubscribe: vi.fn() } } };
        }),
        signInWithPassword: vi.fn(),
        signUp: vi.fn(),
        signOut: vi.fn().mockResolvedValue({ error: null }),
        resetPasswordForEmail: vi.fn().mockResolvedValue({ error: null }),
        updateUser: vi.fn().mockResolvedValue({ error: null }),
      },
    };
    request = vi.fn().mockResolvedValue(new Response(JSON.stringify(dto()), { status: 200 }));
    vi.stubGlobal('fetch', request);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: APP_ENVIRONMENT,
          useValue: {
            production: false,
            mode: 'real',
            demoAccessEnabled: true,
            apiBaseUrl: 'https://api.test/api',
            supabaseUrl: 'https://test.supabase.co',
            supabasePublishableKey: 'sb_publishable_test',
            adminDemoEnabled: true,
          },
        },
        { provide: SUPABASE_CLIENT, useValue: sdk as unknown as SupabaseClient },
      ],
    });
  });
  afterEach(() => {
    sessionStorage.removeItem(DEMO_SESSION_KEY);
    vi.unstubAllGlobals();
  });
  it('does not authenticate from a demonstration storage flag', async () => {
    const auth = TestBed.inject(AuthService);
    await auth.ready;
    expect(auth.isActive()).toBe(false);
    expect(request).not.toHaveBeenCalled();
  });
  it('does not restore a queued sign-in event after sign-out', async () => {
    const auth = TestBed.inject(AuthService);
    await auth.ready;
    event('SIGNED_IN', session());
    event('SIGNED_OUT', null);
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(auth.identity()).toBeNull();
    expect(auth.isActive()).toBe(false);
    expect(request).not.toHaveBeenCalled();
  });
  it('requires both Supabase login and a successful domain bootstrap', async () => {
    const auth = TestBed.inject(AuthService);
    await auth.ready;
    sdk.auth['signInWithPassword'].mockResolvedValue({ data: { session: session() }, error: null });
    await auth.signIn('test@example.test', 'not-persisted');
    expect(auth.isActive()).toBe(true);
    expect(auth.isAdmin()).toBe(false);
    expect(request.mock.calls[0][1].headers.Authorization).toBe(`Bearer verified-${first}`);
  });
  it('does not fall back to demo when domain or Supabase rejects login', async () => {
    const auth = TestBed.inject(AuthService);
    await auth.ready;
    sdk.auth['signInWithPassword'].mockResolvedValue({
      data: { session: null },
      error: { code: 'invalid_credentials' },
    });
    await expect(auth.signIn('test@example.test', 'bad')).rejects.toThrow();
    expect(auth.isActive()).toBe(false);
    sdk.auth['signInWithPassword'].mockResolvedValue({ data: { session: session() }, error: null });
    request.mockImplementation(
      async () => new Response(JSON.stringify({ message: 'Cuenta suspendida' }), { status: 403 }),
    );
    await expect(auth.signIn('test@example.test', 'password')).rejects.toThrow('suspendida');
    expect(auth.isActive()).toBe(false);
  });
  it('blocks SDK signup when definitive legal documents are unavailable', async () => {
    const auth = TestBed.inject(AuthService);
    await auth.ready;
    request.mockImplementation(
      async () =>
        new Response(
          JSON.stringify({ registrationEnabled: false, reason: 'Borradores', documents: [] }),
        ),
    );
    await expect(
      auth.register({
        username: 'explorador',
        email: 'test@example.test',
        password: 'password123',
        terms: true,
        privacy: true,
      }),
    ).rejects.toThrow('Borradores');
    expect(sdk.auth['signUp']).not.toHaveBeenCalled();
  });
  it('rejects invalid usernames, passwords and missing independent confirmations', async () => {
    const auth = TestBed.inject(AuthService);
    await auth.ready;
    for (const override of [
      { username: 'a b' },
      { password: 'short' },
      { terms: false },
      { privacy: false },
    ])
      await expect(
        auth.register({
          username: 'explorador',
          email: 'test@example.test',
          password: 'password123',
          terms: true,
          privacy: true,
          ...override,
        }),
      ).rejects.toThrow();
    expect(sdk.auth['signUp']).not.toHaveBeenCalled();
  });
  it('passes exact legal versions and neutral confirmation requests to the official SDK', async () => {
    const auth = TestBed.inject(AuthService);
    await auth.ready;
    request.mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            registrationEnabled: true,
            reason: null,
            documents: [
              { id: 'terms', kind: 'terms', version: '1', hash: 'terms-hash' },
              { id: 'privacy', kind: 'privacy', version: '1', hash: 'privacy-hash' },
            ],
          }),
        ),
    );
    sdk.auth['signUp'].mockResolvedValue({
      data: { user: { id: first, identities: [{ id: first }] }, session: null },
      error: null,
    });
    await auth.register(
      {
        username: 'explorador',
        email: 'test@example.test',
        password: 'password123',
        terms: true,
        privacy: true,
      },
      await auth.policy(),
    );
    const input = sdk.auth['signUp'].mock.calls[0][0];
    expect(input.options.data.birdex_registration.terms).toEqual({
      id: 'terms',
      hash: 'terms-hash',
      accepted: true,
    });
    expect(input.options.data.birdex_registration).not.toHaveProperty('role');
    expect(auth.isActive()).toBe(false);
  });
  it('clears the first identity before another identity response arrives', async () => {
    const auth = TestBed.inject(AuthService);
    await auth.ready;
    await auth.synchronize(session());
    expect(auth.identity()?.id).toBe(first);
    let finish: (r: Response) => void = () => {};
    request.mockImplementation(() => new Promise<Response>((resolve) => (finish = resolve)));
    const pending = auth.synchronize(session(second));
    expect(auth.identity()).toBeNull();
    finish(new Response(JSON.stringify(dto(second))));
    await pending;
    expect(auth.identity()?.id).toBe(second);
  });
  it.each(['duplicate-error', 'obfuscated-user', 'missing-user'])(
    'never reports a successful registration for %s',
    async (reason) => {
      const auth = TestBed.inject(AuthService);
      await auth.ready;
      const policy = {
        registrationEnabled: true,
        reason: null,
        documents: [
          { id: 'terms', kind: 'terms' as const, version: '1', hash: 'terms-hash' },
          { id: 'privacy', kind: 'privacy' as const, version: '1', hash: 'privacy-hash' },
        ],
      };
      request.mockImplementation(async () => new Response(JSON.stringify(policy)));
      sdk.auth['signUp'].mockResolvedValue({
        data: {
          user: reason === 'obfuscated-user' ? { id: first, identities: [] } : null,
          session: null,
        },
        error: reason === 'duplicate-error' ? { code: 'user_already_exists' } : null,
      });
      await expect(
        auth.register(
          {
            username: 'explorador',
            email: 'test@example.test',
            password: 'password123',
            terms: true,
            privacy: true,
          },
          policy,
        ),
      ).rejects.toThrow();
      expect(auth.isActive()).toBe(false);
      expect(auth.identity()).toBeNull();
    },
  );
  it('isolates demo admin from a previously verified real administrator and blocks every private transport', async () => {
    const auth = TestBed.inject(AuthService),
      demo = TestBed.inject(DemoSessionService);
    await auth.ready;
    request.mockResolvedValue(new Response(JSON.stringify({ ...dto(), role: 'administrador' })));
    await auth.synchronize(session());
    expect(auth.isAdmin()).toBe(true);
    request.mockClear();
    demo.start('admin');
    expect(TestBed.inject(SESSION_ACCESS).type?.()).toBe('demo-admin');
    expect(auth.usingRealSession()).toBe(false);
    expect(auth.isAdmin()).toBe(false);
    for (const method of ['GET', 'POST', 'PATCH', 'DELETE']) {
      await expect(auth.adminUsersApi('', method, {})).rejects.toThrow();
      await expect(auth.adminCatalogApi('', method, {})).rejects.toThrow();
      await expect(auth.api('bootstrap', method, {})).rejects.toThrow('demostración');
    }
    event('TOKEN_REFRESHED', session());
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(request).not.toHaveBeenCalled();
    expect(auth.identity()).toBeNull();
    await TestBed.inject(SESSION_ACCESS).end();
    expect(TestBed.inject(SESSION_ACCESS).type?.()).toBeNull();
    expect(sdk.auth['signOut']).not.toHaveBeenCalled();
  });
  it('restores a demo selection without bootstrapping a persisted real session', async () => {
    sessionStorage.setItem(DEMO_SESSION_KEY, 'admin');
    sdk.auth['getSession'].mockResolvedValue({ data: { session: session() }, error: null });
    const auth = TestBed.inject(AuthService);
    await auth.ready;
    expect(TestBed.inject(SESSION_ACCESS).type?.()).toBe('demo-admin');
    expect(auth.isAdmin()).toBe(false);
    expect(sdk.auth['getSession']).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
  });
  it('switches from demo to real only after authenticating and verifying the role', async () => {
    const auth = TestBed.inject(AuthService),
      demo = TestBed.inject(DemoSessionService);
    await auth.ready;
    demo.start('admin');
    sdk.auth['signInWithPassword'].mockResolvedValue({ data: { session: session() }, error: null });
    await auth.signIn('test@example.test', 'password');
    expect(TestBed.inject(SESSION_ACCESS).type?.()).toBe('real');
    expect(demo.isActive()).toBe(false);
    expect(auth.isAdmin()).toBe(false);
  });
  it('lets a confirmation callback explicitly leave demo and verify the Supabase session', async () => {
    const auth = TestBed.inject(AuthService),
      demo = TestBed.inject(DemoSessionService);
    await auth.ready;
    demo.start('admin');
    sdk.auth['getSession'].mockResolvedValue({ data: { session: session() }, error: null });
    await auth.restoreCallbackSession();
    expect(demo.isActive()).toBe(false);
    expect(TestBed.inject(SESSION_ACCESS).type?.()).toBe('real');
    expect(auth.identity()?.id).toBe(first);
    expect(auth.isAdmin()).toBe(false);
  });
  it('revokes the current backend session then signs out without clearing legacy local data', async () => {
    const auth = TestBed.inject(AuthService);
    await auth.ready;
    await auth.synchronize(session());
    const removal = vi.spyOn(Storage.prototype, 'clear');
    request.mockImplementation(async () => new Response(JSON.stringify({ signedOut: true })));
    await auth.end();
    expect(auth.identity()).toBeNull();
    expect(auth.isActive()).toBe(false);
    expect(sdk.auth['signOut']).toHaveBeenCalledWith({ scope: 'local' });
    expect(removal).not.toHaveBeenCalled();
    removal.mockRestore();
  });
  it('keeps recovery responses neutral and updates only a valid recovery session', async () => {
    const auth = TestBed.inject(AuthService);
    await auth.ready;
    sdk.auth['resetPasswordForEmail'].mockResolvedValue({
      error: { status: 400, code: 'user_not_found' },
    });
    await expect(auth.recover('test@example.test')).resolves.toBeUndefined();
    await expect(auth.resetPassword('password123')).rejects.toThrow('válido');
    event('PASSWORD_RECOVERY', session());
    await vi.waitFor(() => expect(auth.hasSession()).toBe(true));
    expect(auth.isActive()).toBe(false);
    await auth.resetPassword('password123');
    expect(sdk.auth['updateUser']).toHaveBeenCalledWith({ password: 'password123' });
    expect(auth.isActive()).toBe(false);
  });
  it.each([
    { status: 400, code: 'email_address_not_authorized' },
    { status: 429, code: 'over_email_send_rate_limit' },
    { status: 500, code: 'unexpected_failure' },
  ])('does not imply successful delivery on SMTP/service error $code', async (failure) => {
    const auth = TestBed.inject(AuthService);
    await auth.ready;
    sdk.auth['resetPasswordForEmail'].mockResolvedValue({ error: failure });
    await expect(auth.recover('test@example.test')).rejects.toThrow('No se pudo procesar');
  });
  it('rejects a document version changed since the user saw the form', async () => {
    const auth = TestBed.inject(AuthService);
    await auth.ready;
    const current = {
      registrationEnabled: true,
      reason: null,
      documents: [
        { id: 'terms', kind: 'terms' as const, version: '2', hash: 'new' },
        { id: 'privacy', kind: 'privacy' as const, version: '2', hash: 'new' },
      ],
    };
    request.mockImplementation(async () => new Response(JSON.stringify(current)));
    await expect(
      auth.register(
        {
          username: 'explorador',
          email: 'test@example.test',
          password: 'password123',
          terms: true,
          privacy: true,
        },
        { ...current, documents: current.documents.map((d) => ({ ...d, hash: 'old' })) },
      ),
    ).rejects.toThrow('cambiaron');
    expect(sdk.auth['signUp']).not.toHaveBeenCalled();
  });
});
