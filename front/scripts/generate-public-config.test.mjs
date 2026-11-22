import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePublicConfig } from './generate-public-config.mjs';

test('permite build desconectado y nunca copia secretos o permisos del entorno', () => {
  const config = parsePublicConfig({ DATABASE_URL: 'private', ADMIN_DEMO_ENABLED: 'true' });
  assert.deepEqual(config, {
    mode: 'demo',
    realAuthEnabled: false,
    apiBaseUrl: '',
    supabaseUrl: '',
    supabasePublishableKey: '',
    authRedirectOrigin: '',
    demoAccessEnabled: false,
  });
});

test('acepta configuración pública HTTPS explícita', () => {
  const config = parsePublicConfig({
    API_BASE_URL: 'https://api.example.test/api',
    SUPABASE_URL: 'https://project.example.test',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
  });
  assert.equal(config.apiBaseUrl, 'https://api.example.test/api');
});

test('rechaza modo real incompleto, claves privadas y URLs inseguras', () => {
  for (const env of [
    { APP_MODE: 'real' },
    { API_BASE_URL: 'http://api.example.test/api' },
    { API_BASE_URL: 'https://user:secret@api.example.test/api' },
    { SUPABASE_PUBLISHABLE_KEY: 'sb_secret_private' },
    { SUPABASE_PUBLISHABLE_KEY: 'eyJhbGciOiJIUzI1NiJ9' },
    { SUPABASE_URL: 'https://project.example.test' },
  ])
    assert.throws(() => parsePublicConfig(env));
});

test('prepara Auth real con valores publicos y nunca copia credenciales privadas', () => {
  const config = parsePublicConfig({
    APP_MODE: 'real',
    API_BASE_URL: 'http://localhost:3000/api',
    SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
    SUPABASE_SERVICE_ROLE_KEY: 'must-not-be-copied',
  });
  assert.equal(config.mode, 'real');
  assert.equal(config.apiBaseUrl, 'http://localhost:3000/api');
  assert.ok(!JSON.stringify(config).includes('must-not-be-copied'));
});
test('no permite publicar Pages real con localhost, origen ausente o comodines', () => {
  const env = {
    APP_MODE: 'real',
    CF_PAGES: '1',
    API_BASE_URL: 'https://api.example.test/api',
    SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
  };
  assert.throws(() => parsePublicConfig(env));
  assert.throws(() =>
    parsePublicConfig({ ...env, AUTH_REDIRECT_ORIGIN: 'https://*.example.test' }),
  );
  assert.throws(() =>
    parsePublicConfig({
      ...env,
      API_BASE_URL: 'http://localhost:3000/api',
      AUTH_REDIRECT_ORIGIN: 'https://site.example.test',
    }),
  );
  const result = parsePublicConfig({ ...env, AUTH_REDIRECT_ORIGIN: 'https://site.example.test' });
  assert.equal(result.authRedirectOrigin, 'https://site.example.test');
});
test('demo publicado requiere habilitacion explicita y no copia permisos administrativos', () => {
  assert.equal(parsePublicConfig({ CF_PAGES: '1', APP_MODE: 'demo' }).demoAccessEnabled, false);
  const config = parsePublicConfig({
    CF_PAGES: '1',
    APP_MODE: 'demo',
    DEMO_ACCESS_ENABLED: 'true',
    ADMIN_DEMO_ENABLED: 'true',
  });
  assert.equal(config.mode, 'demo');
  assert.equal(config.demoAccessEnabled, true);
  assert.equal(config.adminDemoEnabled, undefined);
  for (const env of [
    { APP_MODE: 'demo', DEMO_ACCESS_ENABLED: 'yes' },
    { REAL_AUTH_ENABLED: 'yes' },
  ])
    assert.throws(() => parsePublicConfig(env));
});

test('Auth real y demo se habilitan independientemente en Pages', () => {
  const env = {
    CF_PAGES: '1',
    APP_MODE: 'real',
    DEMO_ACCESS_ENABLED: 'true',
    API_BASE_URL: 'https://api.example.test/api',
    AUTH_REDIRECT_ORIGIN: 'https://site.example.test',
    SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
  };
  assert.equal(parsePublicConfig(env).realAuthEnabled, true);
  assert.equal(parsePublicConfig(env).demoAccessEnabled, true);
  assert.equal(
    parsePublicConfig({ ...env, APP_MODE: 'demo', REAL_AUTH_ENABLED: 'true' }).realAuthEnabled,
    true,
  );
  assert.equal(
    parsePublicConfig({ ...env, DEMO_ACCESS_ENABLED: 'false' }).demoAccessEnabled,
    false,
  );
  assert.equal(
    parsePublicConfig({ APP_MODE: 'real', REAL_AUTH_ENABLED: 'false', DEMO_ACCESS_ENABLED: 'true' })
      .realAuthEnabled,
    false,
  );
});
