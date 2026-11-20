// Explicit read-only Auth check: no signup, login attempts, emails or management API.
try {
  process.loadEnvFile(new URL('../../.env', import.meta.url));
} catch (error) {
  if (error?.code !== 'ENOENT')
    throw new Error('Cannot read local Auth configuration.');
}
try {
  const url = new URL(process.env.SUPABASE_URL ?? '');
  const database = new URL(process.env.DATABASE_URL ?? '');
  const project = decodeURIComponent(database.username).split('.').at(-1);
  if (
    url.origin !== `https://${project}.supabase.co` ||
    url.pathname !== '/' ||
    url.search ||
    url.hash ||
    url.username ||
    url.password
  )
    throw Error();
  const key = process.env.SUPABASE_PUBLISHABLE_KEY ?? '';
  if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) throw Error();
  const read = async (path) => {
    const response = await fetch(`${url.origin}/auth/v1/${path}`, {
      headers: { apikey: key },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw Error();
    return response.json();
  };
  const settings = await read('settings');
  const jwks = await read('.well-known/jwks.json');
  const algorithms = jwks.keys?.map((key) => key.alg) ?? [];
  if (
    !settings.external?.email ||
    settings.mailer_autoconfirm !== false ||
    !algorithms.some((alg) => ['ES256', 'RS256'].includes(alg))
  )
    throw Error();
  console.log(
    JSON.stringify({
      projectMatchesDatabase: true,
      emailEnabled: true,
      confirmationRequired: true,
      jwksAlgorithms: algorithms,
      providerSignupEnabled: settings.disable_signup === false,
      smtpAndRedirects: 'Require dashboard verification; no email sent',
    }),
  );
} catch {
  console.error('Supabase Auth configuration check: FAILED (sanitized).');
  process.exitCode = 1;
}
