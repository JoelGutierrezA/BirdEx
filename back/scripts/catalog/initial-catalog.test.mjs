import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const manifest = JSON.parse(
  readFileSync(
    new URL('../../catalog/initial-catalog.review.json', import.meta.url),
    'utf8',
  ),
);
test('la carga conserva las 12 identidades y los hashes de sus fuentes existentes', () => {
  assert.equal(manifest.birds.length, 12);
  assert.equal(new Set(manifest.birds.map((b) => b.id)).size, 12);
  assert.equal(manifest.speciesInitialStatus, 'hidden');
  assert.equal(manifest.distributionApproved, false);
  assert.equal(manifest.reviewRequired, true);
  for (const [file, hash] of Object.entries(manifest.sourceHashes))
    assert.equal(
      createHash('sha256')
        .update(
          readFileSync(
            new URL(
              `../../../front/src/app/shared/catalog/data/${file}`,
              import.meta.url,
            ),
          ),
        )
        .digest('hex'),
      hash,
    );
});
test('hábitats, regiones y fotografías tienen referencias y créditos válidos sin nuevas categorías científicas', () => {
  for (const bird of manifest.birds) {
    assert.ok(
      bird.habitatIds.every((id) => manifest.habitats.some((h) => h.id === id)),
    );
    assert.ok(
      bird.locations.every((p) =>
        manifest.regions.some(
          (r) => r.id === p.regionId && r.countryId === p.countryId,
        ),
      ),
    );
    assert.ok(
      bird.photo.author &&
        bird.photo.license &&
        bird.photo.sourceUrl &&
        bird.photo.licenseUrl,
    );
    assert.ok(
      existsSync(
        new URL(`../../../front/public${bird.photo.src}`, import.meta.url),
      ),
    );
    assert.equal(bird.conservation, undefined);
  }
});
test('revisar la carga nunca abre la base, incluso si existen indicadores de escritura en el entorno', () => {
  const output = execFileSync(
    process.execPath,
    [fileURLToPath(new URL('./load-initial.mjs', import.meta.url))],
    {
      encoding: 'utf8',
      env: {
        ...process.env,
        CATALOG_SEED_ALLOW_WRITE: 'true',
        MIGRATION_ALLOW_WRITE: 'true',
      },
    },
  );
  const result = JSON.parse(output);
  assert.equal(result.mode, 'review-only');
  assert.equal(result.databaseConnection, false);
  assert.equal(result.databaseWrites, false);
  assert.equal(result.species.length, 12);
});
