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
  if (mode === 'real' && (!supabaseUrl || !supabasePublishableKey))
    throw new Error('Modo real requiere las claves publicas de Supabase.');
  if (mode === 'real' && !apiBaseUrl) throw new Error('Modo real requiere API_BASE_URL explicita.');
  return { mode, apiBaseUrl, supabaseUrl, supabasePublishableKey };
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
