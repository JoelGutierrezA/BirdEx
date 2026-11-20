import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { Session, SupabaseClient, AuthChangeEvent } from '@supabase/supabase-js';
import { AuthService, SUPABASE_CLIENT, type Identity } from './auth.service';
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
            apiBaseUrl: 'https://api.test/api',
            supabaseUrl: 'https://test.supabase.co',
            supabasePublishableKey: 'sb_publishable_test',
            adminDemoEnabled: false,
          },
        },
        { provide: SUPABASE_CLIENT, useValue: sdk as unknown as SupabaseClient },
      ],
    });
  });
  afterEach(() => vi.unstubAllGlobals());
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
    sdk.auth['signUp'].mockResolvedValue({ data: { session: null }, error: null });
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
