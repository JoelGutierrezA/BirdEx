import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

function publicUrl(value, name, api = false) {
  if (!value) return '';
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name}: debe ser una URL HTTPS pública sin credenciales.`);
  }
  if (
    (url.protocol !== 'https:' &&
      !(api && url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (!api && url.pathname !== '/')
  ) {
    throw new Error(`${name}: debe ser una URL HTTPS pública sin credenciales ni query/fragmento.`);
  }
  return value.replace(/\/$/, '');
}

/** Lista permitida: nunca copiar process.env completo al bundle. */
export function parsePublicConfig(env) {
  if (env.APP_MODE && !['demo', 'real'].includes(env.APP_MODE)) {
    throw new Error('APP_MODE debe ser demo o real.');
  }
  const apiBaseUrl = publicUrl(env.API_BASE_URL?.trim() ?? '', 'API_BASE_URL', true);
  const supabaseUrl = publicUrl(env.SUPABASE_URL?.trim() ?? '', 'SUPABASE_URL');
  const authRedirectOrigin = publicUrl(
    env.AUTH_REDIRECT_ORIGIN?.trim() ?? '',
    'AUTH_REDIRECT_ORIGIN',
    true,
  );
  if (
    authRedirectOrigin &&
    (new URL(authRedirectOrigin).pathname !== '/' ||
      new URL(authRedirectOrigin).hostname.includes('*'))
  )
    throw new Error('AUTH_REDIRECT_ORIGIN debe ser un origen exacto sin rutas ni comodines.');
  const supabasePublishableKey = env.SUPABASE_PUBLISHABLE_KEY?.trim() ?? '';
  if (supabasePublishableKey && !/^sb_publishable_[A-Za-z0-9_-]+$/.test(supabasePublishableKey)) {
    throw new Error(
      'SUPABASE_PUBLISHABLE_KEY: usar solo una clave sb_publishable_, nunca una clave privada.',
    );
  }
  if (Boolean(supabaseUrl) !== Boolean(supabasePublishableKey)) {
    throw new Error(
      'Configurar SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY juntas, o dejar ambas vacías.',
    );
  }
  const mode = env.APP_MODE || 'demo';
  if (env.DEMO_ACCESS_ENABLED !== undefined && !['true', 'false'].includes(env.DEMO_ACCESS_ENABLED))
    throw new Error('DEMO_ACCESS_ENABLED debe ser true o false.');
  if (env.REAL_AUTH_ENABLED !== undefined && !['true', 'false'].includes(env.REAL_AUTH_ENABLED))
    throw new Error('REAL_AUTH_ENABLED debe ser true o false.');
  const realAuthEnabled =
    env.REAL_AUTH_ENABLED === undefined ? mode === 'real' : env.REAL_AUTH_ENABLED === 'true';
  const demoAccessEnabled = env.DEMO_ACCESS_ENABLED === 'true';
  if (realAuthEnabled && (!supabaseUrl || !supabasePublishableKey))
    throw new Error('Modo real requiere las claves publicas de Supabase.');
  if (realAuthEnabled && !apiBaseUrl) throw new Error('Auth real requiere API_BASE_URL explicita.');
  if (
    env.CF_PAGES === '1' &&
    realAuthEnabled &&
    (!authRedirectOrigin ||
      !apiBaseUrl.startsWith('https://') ||
      !authRedirectOrigin.startsWith('https://') ||
      ['localhost', '127.0.0.1'].includes(new URL(apiBaseUrl).hostname) ||
      ['localhost', '127.0.0.1'].includes(new URL(authRedirectOrigin).hostname))
  )
    throw new Error('Cloudflare requiere API_BASE_URL y AUTH_REDIRECT_ORIGIN publicas HTTPS.');
  return {
    mode,
    realAuthEnabled,
    apiBaseUrl,
    supabaseUrl,
    supabasePublishableKey,
    authRedirectOrigin,
    demoAccessEnabled,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const config = parsePublicConfig(process.env);
    const directory = new URL('../src/environments/', import.meta.url);
    mkdirSync(directory, { recursive: true });
    writeFileSync(
      new URL('public-config.generated.ts', directory),
      `// Generado por npm run build; solo valores públicos.\nexport const publicConfig = ${JSON.stringify(config, null, 2)} as const;\n`,
    );
    console.log('Configuración pública preparada; claves privadas excluidas.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
