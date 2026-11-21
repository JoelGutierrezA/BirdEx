import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepareLocalEnv } from './prepare-admin-signing-key.mjs';

test('generates 32 random bytes without changing unrelated configuration', () => {
  const previous = 'EXAMPLE_SETTING=untouched\r\n';
  const result = prepareLocalEnv(previous);
  assert.equal(result.changed, true);
  assert.equal(result.content.startsWith(previous), true);
  assert.equal(
    /^EXAMPLE_SETTING=untouched\r\nADMIN_DATABASE_SIGNING_KEY=[a-f0-9]{64}\r\n$/.test(
      result.content,
    ),
    true,
  );
  assert.equal(prepareLocalEnv(previous).content === result.content, false);
});
test('preserves a valid existing key instead of rotating it', () => {
  const first = prepareLocalEnv('EXAMPLE_SETTING=untouched\n');
  const second = prepareLocalEnv(first.content);
  assert.equal(second.changed, false);
  assert.equal(first.content === second.content, true);
});
test('rejects duplicates and invalid keys without embedding values in errors', () => {
  for (const content of [
    'ADMIN_DATABASE_SIGNING_KEY=invalid\n',
    'ADMIN_DATABASE_SIGNING_KEY=\nADMIN_DATABASE_SIGNING_KEY=\n',
  ]) {
    assert.throws(
      () => prepareLocalEnv(content),
      (error) =>
        error instanceof Error && !error.message.includes(content.trim()),
    );
  }
});
test('fills a blank entry and retains other env lines', () => {
  const result = prepareLocalEnv(
    'EXAMPLE_SETTING=untouched\nADMIN_DATABASE_SIGNING_KEY=\n',
  );
  assert.equal(result.changed, true);
  assert.equal(
    (result.content.match(/ADMIN_DATABASE_SIGNING_KEY=/g) ?? []).length,
    1,
  );
  assert.equal(
    /^EXAMPLE_SETTING=untouched\nADMIN_DATABASE_SIGNING_KEY=[a-f0-9]{64}\n$/.test(
      result.content,
    ),
    true,
  );
});
