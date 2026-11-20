import test from 'node:test';
import assert from 'node:assert/strict';
import { redirectConfiguration } from './auth-redirects.mjs';
test('genera callbacks exactos y CORS para local y origen conocido', () => {
  const actual = redirectConfiguration(['http://localhost:4200', 'https://review.example.test']);
  assert.deepEqual(actual.redirectUrls, [
    'http://localhost:4200/auth/callback',
    'http://localhost:4200/restablecer-contrasena',
    'https://review.example.test/auth/callback',
    'https://review.example.test/restablecer-contrasena',
  ]);
  assert.equal(actual.corsOrigins, 'http://localhost:4200,https://review.example.test');
});
test('rechaza destinos abiertos y no inventa origen si falta', () => {
  for (const origins of [
    [],
    ['https://*.example.test'],
    ['https://review.example.test/callback'],
    ['https://user:password@review.example.test'],
    ['http://review.example.test'],
    ['https://review.example.test?next=evil'],
  ])
    assert.throws(() => redirectConfiguration(origins));
});
