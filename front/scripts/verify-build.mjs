import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'dist/birdex/browser');
const html = readFileSync(join(output, 'index.html'), 'utf8');
assert.match(html, /<base href="\/"/);
assert.ok(
  !existsSync(join(output, '404.html')),
  'Un 404.html raíz desactiva el SPA implícito de Pages.',
);

function files(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? files(path) : [path];
  });
}

let copied = 0;
for (const [source, target] of [
  ['public', ''],
  ['src/assets', 'assets'],
]) {
  const directory = join(root, source);
  for (const path of files(directory)) {
    if (path.endsWith('.DS_Store') || path.endsWith('.gitkeep')) continue;
    const built = join(output, target, relative(directory, path));
    assert.deepEqual(
      readFileSync(built),
      readFileSync(path),
      `Recurso alterado/ausente: ${relative(root, path)}`,
    );
    copied++;
  }
}
assert.deepEqual(
  readFileSync(join(output, 'assets/maplibre/maplibre-gl-worker.mjs')),
  readFileSync(join(root, 'node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs')),
);
for (const [, reference] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  if (/^(?:https?:|data:|\/|#)/.test(reference)) continue;
  assert.ok(
    existsSync(join(output, decodeURIComponent(reference))),
    `Referencia HTML ausente: ${reference}`,
  );
}
assert.match(html, /fonts\.googleapis\.com/);
assert.ok(files(output).some((path) => /styles-[\w-]+\.css$/.test(path)));
assert.equal(
  files(join(output, 'images/birds')).filter((path) => path.endsWith('.jpg')).length,
  12,
);
console.log(
  `PASS: ${copied} recursos de public/assets idénticos, 12 fotos, logo/iconos, GeoJSON, CSS, fuentes externas y worker. Salida: dist/birdex/browser; index y SPA verificados.`,
);
