import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePublicConfig } from './generate-public-config.mjs';

test('permite build desconectado y nunca copia secretos o permisos del entorno', () => {
  const config = parsePublicConfig({ DATABASE_URL: 'private', ADMIN_DEMO_ENABLED: 'true' });
  assert.deepEqual(config, {
    mode: 'demo',
    apiBaseUrl: '',
    supabaseUrl: '',
    supabasePublishableKey: '',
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

test('rechaza modo real sin implementar, claves privadas y URLs inseguras', () => {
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
