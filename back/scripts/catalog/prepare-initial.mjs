import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
// Reads only checked-in editorial/demo constants. No env, network, databases or Angular storage.
const base = new URL(
  '../../../front/src/app/shared/catalog/data/',
  import.meta.url,
);
const hashes = {};
function constants(name, imports = {}) {
  const source = readFileSync(new URL(name, base), 'utf8');
  hashes[name] = createHash('sha256').update(source).digest('hex');
  const module = { exports: {} };
  const code = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  runInNewContext(code, {
    exports: module.exports,
    module,
    require: (name) => {
      if (!(name in imports)) throw Error('Unexpected seed dependency');
      return imports[name];
    },
  });
  return module.exports;
}
const photos = constants('photos.mock.ts');
const birds = constants('birds.mock.ts', { './photos.mock': photos }).BIRDS;
const habitats = constants('habitats.mock.ts').HABITATS;
const regions = constants('geography.mock.ts').CHILE_REGIONS;
if (birds.length !== 12 || new Set(birds.map((b) => b.id)).size !== 12)
  throw Error('Expected 12 stable species');
for (const bird of birds) {
  if (
    bird.habitatIds.some((id) => !habitats.some((h) => h.id === id)) ||
    bird.locations.some(
      (location) =>
        location.countryId !== 'CL' ||
        !regions.some((r) => r.id === location.regionId),
    )
  )
    throw Error('Unknown seed reference');
  if (
    bird.photo &&
    (!bird.photo.author || !bird.photo.license || !bird.photo.sourceUrl)
  )
    throw Error('Missing credits');
}
const manifest = {
  version: 1,
  reviewRequired: true,
  speciesInitialStatus: 'hidden',
  distributionApproved: false,
  provenance:
    'Copia del catálogo local existente de BirdEx. Sus asociaciones regionales son demostrativas, pendientes de revisión editorial; no son una distribución científica verificada.',
  sourceHashes: hashes,
  habitats,
  regions,
  birds,
};
const directory = new URL('../../catalog/', import.meta.url);
mkdirSync(directory, { recursive: true });
const output = JSON.stringify(manifest, null, 2) + '\n';
writeFileSync(new URL('initial-catalog.review.json', directory), output);
console.log(
  JSON.stringify({
    species: birds.length,
    habitats: habitats.length,
    regions: regions.length,
    status: 'hidden',
    distributions: 'pending-review',
    sha256: createHash('sha256').update(output).digest('hex'),
    databaseWrites: false,
  }),
);
