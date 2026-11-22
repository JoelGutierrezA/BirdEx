import { registrationBlockers } from './registration-readiness.js';

describe('Registration readiness fails closed', () => {
  const request = vi.fn();
  beforeEach(() => {
    vi.stubEnv('AUTH_REGISTRATION_ENABLED', 'true');
    vi.stubEnv('AUTH_SMTP_VERIFIED', 'true');
    vi.stubEnv('AUTH_REDIRECT_ORIGIN', 'https://birdex.example.test');
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co');
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
    request.mockReset().mockResolvedValue(
      new Response(
        JSON.stringify({
          external: { email: true },
          disable_signup: false,
          mailer_autoconfirm: false,
        }),
      ),
    );
    vi.stubGlobal('fetch', request);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  it('enables registration only after operator attestations and provider checks', async () => {
    expect(await registrationBlockers()).toEqual([]);
    expect(request.mock.calls[0][0]).toBe(
      'https://test.supabase.co/auth/v1/settings',
    );
  });
  it.each([
    'AUTH_REGISTRATION_ENABLED',
    'AUTH_SMTP_VERIFIED',
    'AUTH_REDIRECT_ORIGIN',
    'SUPABASE_URL',
    'SUPABASE_PUBLISHABLE_KEY',
  ])('blocks a missing %s and never contacts the provider', async (key) => {
    vi.stubEnv(key, '');
    expect((await registrationBlockers()).length).toBeGreaterThan(0);
    expect(request).not.toHaveBeenCalled();
  });
  it.each([
    {
      external: { email: false },
      disable_signup: false,
      mailer_autoconfirm: false,
    },
    {
      external: { email: true },
      disable_signup: true,
      mailer_autoconfirm: false,
    },
    {
      external: { email: true },
      disable_signup: false,
      mailer_autoconfirm: true,
    },
    {},
  ])('blocks unsafe or incomplete provider settings %j', async (settings) => {
    request.mockResolvedValue(new Response(JSON.stringify(settings)));
    expect((await registrationBlockers()).length).toBeGreaterThan(0);
  });
  it('blocks a provider outage without claiming delivery', async () => {
    request.mockRejectedValue(Error('offline'));
    expect((await registrationBlockers()).join(' ')).toContain(
      'permanece bloqueado',
    );
  });
});
