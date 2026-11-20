import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { readCandidates, reviewMarkdown, pendingFields } from './documents.mjs';
const operator = JSON.parse(
  readFileSync(
    new URL('../../legal/operator.review.json', import.meta.url),
    'utf8',
  ),
);
const directory = new URL('../../../docs/legal/', import.meta.url);
mkdirSync(directory, { recursive: true });
for (const doc of readCandidates()) {
  writeFileSync(
    new URL(`${doc.kind}.es-CL.review.md`, directory),
    reviewMarkdown(doc, operator),
  );
  console.log(
    JSON.stringify({
      kind: doc.kind,
      version: doc.version,
      status: doc.status,
      pending: pendingFields(doc),
    }),
  );
}
