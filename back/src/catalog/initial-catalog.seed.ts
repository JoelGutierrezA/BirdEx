import type { QueryRunner } from 'typeorm';
export interface SeedManifest {
  version: number;
  reviewRequired: boolean;
  speciesInitialStatus: string;
  distributionApproved: boolean;
  provenance: string;
  habitats: { id: string; name: string }[];
  regions: { id: string; name: string; countryId: string }[];
  birds: {
    id: string;
    commonName: string;
    scientificName: string;
    family: string;
    description: string;
    habitatIds: string[];
    locations: { countryId: string; regionId: string }[];
    photo: unknown;
    conservation?: {
      label: string;
      scope: string;
      sourceUrl: string;
      checkedAt: string;
    };
  }[];
}
/** Caller owns a reviewed migrator transaction. Existing species/editorial edits are never overwritten. */
export async function seedInitialCatalog(
  runner: Pick<QueryRunner, 'query'>,
  manifest: SeedManifest,
) {
  if (
    manifest.version !== 1 ||
    !manifest.reviewRequired ||
    manifest.speciesInitialStatus !== 'hidden' ||
    manifest.distributionApproved !== false ||
    manifest.birds.length !== 12 ||
    new Set(manifest.birds.map((b) => b.id)).size !== 12
  )
    throw Error('Invalid reviewed catalog manifest');
  for (const bird of manifest.birds) {
    if (
      bird.habitatIds.some(
        (id) => !manifest.habitats.some((h) => h.id === id),
      ) ||
      bird.locations.some(
        (p) =>
          p.countryId !== 'CL' ||
          !manifest.regions.some(
            (r) => r.id === p.regionId && r.countryId === p.countryId,
          ),
      )
    )
      throw Error('Invalid initial catalog reference');
  }
  await runner.query('SELECT pg_advisory_xact_lock(1795392000)');
  await runner.query(
    "INSERT INTO app.countries(code,name) VALUES('CL','Chile') ON CONFLICT(code) DO NOTHING",
  );
  for (const region of manifest.regions)
    await runner.query(
      "INSERT INTO app.admin_areas(country_code,level,code,name,source) VALUES('CL',1,$1,$2,$3) ON CONFLICT(country_code,code) DO NOTHING",
      [
        region.id,
        region.name,
        'Identificadores ISO 3166-2 conservados desde BirdEx; revisión editorial pendiente.',
      ],
    );
  for (const habitat of manifest.habitats)
    await runner.query(
      'INSERT INTO app.habitats(code,name) VALUES($1,$2) ON CONFLICT(code) DO NOTHING',
      [habitat.id, habitat.name],
    );
  const mapping: { id: string; slug: string; created: boolean }[] = [];
  for (const bird of manifest.birds) {
    if (bird.photo) {
      await runner.query(
        'INSERT INTO app.catalog_photos(code,common_name,metadata) VALUES($1,$2,$3::jsonb) ON CONFLICT(code) DO NOTHING',
        [bird.id, bird.commonName, JSON.stringify(bird.photo)],
      );
      const [photo]: { same: boolean }[] = await runner.query(
        'SELECT metadata=$2::jsonb AS same FROM app.catalog_photos WHERE code=$1',
        [bird.id, JSON.stringify(bird.photo)],
      );
      if (!photo?.same)
        throw Error('Existing photo attribution differs; review required');
    }
    const created: { id: string }[] = await runner.query(
      "INSERT INTO app.species(slug,common_name,scientific_name,family,description,status,photo_reference_id,legacy_original) VALUES($1,$2,$3,$4,$5,'hidden',$6,true) ON CONFLICT(slug) DO NOTHING RETURNING id",
      [
        bird.id,
        bird.commonName,
        bird.scientificName,
        bird.family,
        bird.description,
        bird.photo ? bird.id : null,
      ],
    );
    const [species]: { id: string; scientific_name: string }[] =
      await runner.query(
        'SELECT id,scientific_name FROM app.species WHERE slug=$1',
        [bird.id],
      );
    if (!species || species.scientific_name !== bird.scientificName)
      throw Error(
        'Existing slug has another scientific identity; review required',
      );
    mapping.push({
      id: species.id,
      slug: bird.id,
      created: created.length === 1,
    });
    if (!created.length) continue;
    for (const [index, code] of bird.habitatIds.entries()) {
      const rows = await runner.query(
        'INSERT INTO app.species_habitats(species_id,habitat_id,is_primary) SELECT $1,id,$3 FROM app.habitats WHERE code=$2 RETURNING habitat_id',
        [species.id, code, index === 0],
      );
      if (rows.length !== 1) throw Error('Unknown habitat');
    }
    for (const location of bird.locations) {
      const rows = await runner.query(
        "INSERT INTO app.species_distribution(species_id,country_code,admin_area_id,source,editorial_approved) SELECT $1,country_code,id,$3,false FROM app.admin_areas WHERE country_code='CL' AND code=$2 AND level=1 RETURNING id",
        [species.id, location.regionId, manifest.provenance],
      );
      if (rows.length !== 1) throw Error('Unknown region');
    }
    if (bird.conservation) {
      const c = bird.conservation;
      await runner.query(
        'INSERT INTO app.conservation_assessments(species_id,label,scope,country_code,source_url,checked_at) VALUES($1,$2,$3,$4,$5,$6)',
        [
          species.id,
          c.label,
          c.scope,
          c.scope === 'national' ? 'CL' : null,
          c.sourceUrl,
          c.checkedAt,
        ],
      );
    }
  }
  return mapping;
}
