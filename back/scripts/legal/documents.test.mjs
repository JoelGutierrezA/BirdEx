import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readCandidates, pendingFields, reviewMarkdown } from './documents.mjs';
test('ambos documentos siguen pendientes y con identidad no inventada', () => {
  const docs = readCandidates();
  assert.deepEqual(
    docs.map((d) => d.kind),
    ['terms', 'privacy'],
  );
  const operator = JSON.parse(
    readFileSync(
      new URL('../../legal/operator.review.json', import.meta.url),
      'utf8',
    ),
  );
  assert.equal(operator.operatorApproved, false);
  assert.equal(operator.publicationApproved, false);
  assert.equal(operator.contactAddress, null);
  assert.equal(operator.contactEmail, null);
  for (const doc of docs) {
    assert.equal(doc.status, 'draft');
    assert.ok(pendingFields(doc).includes('{{CONTACT_ADDRESS}}'));
    assert.ok(pendingFields(doc).includes('{{CONTACT_EMAIL}}'));
    assert.match(reviewMarkdown(doc, operator), /no aprobada ni publicada/);
  }
});
test('las plantillas usan solo enlaces oficiales de Supabase, no tokens propios', () => {
  for (const name of ['confirmation', 'recovery']) {
    const html = readFileSync(
      new URL(`../../email-templates/${name}.html`, import.meta.url),
      'utf8',
    );
    assert.match(html, /lang="es"/);
    assert.match(html, /BirdEx/);
    assert.match(html, /href="\{\{ \.ConfirmationURL \}\}"/);
    assert.ok(!html.includes('.TokenHash'));
    assert.ok(!html.includes('.Token '));
    assert.ok(!html.includes('.RedirectTo'));
    assert.ok(!html.includes('https://example'));
  }
});
