import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { createHash, createHmac, randomUUID } from 'node:crypto';
import type { DataSource, QueryRunner } from 'typeorm';
import { AdminUsers1795219200000 } from '../database/migrations/1795219200000-admin-users.js';
import { EditorialCatalog1795392000000 } from '../database/migrations/1795392000000-editorial-catalog.js';
import { CatalogService } from './catalog.service.js';
import { catalogDraft, catalogQuery } from './catalog.dto.js';
import {
  seedInitialCatalog,
  type SeedManifest,
} from './initial-catalog.seed.js';
import type { IdentityService } from '../auth/identity.service.js';
import type { AdminRequestSigner } from '../auth/admin-request-signer.js';

// PostgreSQL/WASM only; never opens env files, sockets, Docker or Supabase.
const admin = '11111111-1111-4111-8111-111111111111',
  user = '22222222-2222-4222-8222-222222222222';
const sid = '33333333-3333-4333-8333-333333333333',
  key = 'ab'.repeat(32);
const manifest = JSON.parse(
  readFileSync(
    new URL('../../catalog/initial-catalog.review.json', import.meta.url),
    'utf8',
  ),
) as SeedManifest;
describe('Editorial catalog against isolated PostgreSQL', () => {
  let db: PGlite, service: CatalogService;
  const query = async (sql: string, args?: unknown[]) =>
    (await db.query(sql, args)).rows;
  beforeAll(async () => {
    db = await PGlite.create();
    await db.exec(`CREATE ROLE birdex_migrator; CREATE ROLE birdex_runtime; CREATE ROLE anon; CREATE ROLE authenticated;
      CREATE SCHEMA app AUTHORIZATION birdex_migrator; CREATE SCHEMA private AUTHORIZATION birdex_migrator; CREATE SCHEMA audit AUTHORIZATION birdex_migrator;
      SET ROLE birdex_migrator;
      CREATE TABLE app.users(id uuid PRIMARY KEY,username text,username_normalized text UNIQUE,role_code text DEFAULT 'usuario',status text DEFAULT 'active',created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now());
      CREATE TABLE app.profiles(user_id uuid PRIMARY KEY REFERENCES app.users(id),public_name text);
      CREATE TABLE app.user_preferences(user_id uuid PRIMARY KEY REFERENCES app.users(id));
      CREATE TABLE app.legal_documents(id uuid PRIMARY KEY,kind text,version text,locale text,status text,effective_at timestamptz);
      CREATE TABLE app.user_document_events(user_id uuid REFERENCES app.users(id),document_id uuid REFERENCES app.legal_documents(id),event_type text);
      CREATE TABLE app.auth_session_revocations(session_id uuid PRIMARY KEY,user_id uuid REFERENCES app.users(id));
      CREATE TABLE app.countries(code varchar(2) PRIMARY KEY,name text,status text DEFAULT 'active');
      CREATE TABLE app.admin_areas(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),country_code varchar(2) REFERENCES app.countries(code),level smallint,code text,name text,source text,UNIQUE(country_code,code),UNIQUE(id,country_code));
      CREATE TABLE app.species(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),slug varchar(100) UNIQUE,common_name varchar(200),scientific_name varchar(200),family varchar(100),description text,status text DEFAULT 'active' CHECK(status IN ('active','hidden','archived')),updated_at timestamptz DEFAULT clock_timestamp());
      CREATE TABLE app.habitats(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),code varchar(64) UNIQUE,name text);
      CREATE TABLE app.species_habitats(species_id uuid REFERENCES app.species(id) ON DELETE RESTRICT,habitat_id uuid REFERENCES app.habitats(id) ON DELETE RESTRICT,is_primary boolean,PRIMARY KEY(species_id,habitat_id));
      CREATE UNIQUE INDEX one_primary ON app.species_habitats(species_id) WHERE is_primary;
      CREATE TABLE app.species_distribution(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),species_id uuid REFERENCES app.species(id) ON DELETE RESTRICT,country_code varchar(2) REFERENCES app.countries(code),admin_area_id uuid,place_id uuid,source text NOT NULL,checked_at timestamptz,FOREIGN KEY(admin_area_id,country_code) REFERENCES app.admin_areas(id,country_code),UNIQUE NULLS NOT DISTINCT(species_id,country_code,admin_area_id,place_id));
      CREATE TABLE app.conservation_assessments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),species_id uuid REFERENCES app.species(id),label text,scope text,country_code text,source_url text,checked_at timestamptz);
      CREATE FUNCTION app.touch_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN NEW.updated_at=clock_timestamp();RETURN NEW;END;$$;
      CREATE TRIGGER touch_updated_at BEFORE UPDATE ON app.species FOR EACH ROW EXECUTE FUNCTION app.touch_updated_at();
      GRANT USAGE ON SCHEMA app TO birdex_runtime;
      GRANT SELECT ON app.species,app.habitats,app.species_habitats,app.species_distribution,app.countries,app.admin_areas,app.conservation_assessments TO birdex_runtime;
    `);
    for (const table of [
      'users',
      'profiles',
      'user_preferences',
      'user_document_events',
      'auth_session_revocations',
    ])
      await db.exec(
        `ALTER TABLE app.${table} ENABLE ROW LEVEL SECURITY; ALTER TABLE app.${table} FORCE ROW LEVEL SECURITY`,
      );
    const runner = {
      query: (sql: string) => db.exec(sql),
    } as unknown as QueryRunner;
    await new AdminUsers1795219200000().up(runner);
    await new EditorialCatalog1795392000000().up(runner);
    await db.exec('RESET ROLE');
    service = new CatalogService(
      { isInitialized: true, query } as unknown as DataSource,
      {} as IdentityService,
      {} as AdminRequestSigner,
    );
  }, 30000);
  afterAll(async () => {
    await db?.close();
  });
  beforeEach(async () => {
    await db.exec(`BEGIN; INSERT INTO private.admin_request_key(signing_key) VALUES(decode('${key}','hex'));
      INSERT INTO app.users(id,username,role_code,status) VALUES('${admin}','Admin','administrador','active'),('${user}','Observer','usuario','active');`);
    await seedInitialCatalog({ query }, manifest);
  });
  afterEach(async () => {
    await db.exec('ROLLBACK');
  });
  const draft = () =>
    catalogDraft({
      id: 'ave-local-test',
      commonName: 'Ave de prueba',
      scientificName: 'Fixture only',
      family: 'Fixtures',
      description: 'Datos exclusivamente para pruebas locales.',
      habitatIds: ['bosque-nativo'],
      regionIds: ['CL-RM'],
      photoReferenceId: 'chucao',
      distributionSource: 'Fixture editorial local',
      distributionApproved: true,
    });
  async function signed(
    operation: string,
    target: string | null,
    payload: unknown,
    overrides: Record<string, unknown> = {},
  ) {
    const body = JSON.stringify(payload),
      now = Math.floor(Date.now() / 1000);
    const [{ tx }] = (await query(
      'SELECT pg_current_xact_id()::text AS tx',
    )) as { tx: string }[];
    const assertion = JSON.stringify({
      v: 1,
      sub: admin,
      sid,
      iat: now - 60,
      jwtExp: now + 600,
      exp: now + 30,
      nonce: randomUUID(),
      tx,
      operation,
      target,
      payloadHash: createHash('sha256').update(body).digest('hex'),
      ...overrides,
    });
    return [
      operation,
      target,
      body,
      assertion,
      createHmac('sha256', Buffer.from(key, 'hex'))
        .update(assertion)
        .digest('hex'),
    ];
  }
  async function write(
    operation: string,
    target: string | null,
    payload: unknown,
  ) {
    const params = await signed(operation, target, payload);
    await db.exec('SET LOCAL ROLE birdex_runtime');
    const result = (await query(
      'SELECT app.write_catalog($1,$2,$3,$4,$5) AS id',
      params,
    )) as { id: string }[];
    await db.exec('RESET ROLE');
    return result[0].id;
  }
  async function rejects(sql: string, args: unknown[], code: string) {
    await db.exec('SAVEPOINT expected_failure');
    try {
      await expect(query(sql, args)).rejects.toMatchObject({ code });
    } finally {
      await db.exec('ROLLBACK TO SAVEPOINT expected_failure');
    }
  }
  it('loads 12 species idempotently, retains UUID/slug mappings and never resets editorial edits', async () => {
    const first = await seedInitialCatalog({ query }, manifest);
    await db.exec(
      "UPDATE app.species SET common_name='Revisión editorial',status='active' WHERE slug='chucao'",
    );
    const second = await seedInitialCatalog({ query }, manifest);
    expect(first.map((s) => [s.slug, s.id])).toEqual(
      second.map((s) => [s.slug, s.id]),
    );
    expect(second.every((s) => !s.created)).toBe(true);
    const [{ count }] = (await query(
      'SELECT count(*)::integer AS count FROM app.species',
    )) as { count: number }[];
    expect(count).toBe(12);
    expect((await service.detail('chucao')).commonName).toBe(
      'Revisión editorial',
    );
    expect(
      await query('SELECT * FROM app.conservation_assessments'),
    ).toHaveLength(0);
  });
  it('keeps initial species hidden and excludes demo distributions from public queries', async () => {
    expect((await service.list({})).items).toHaveLength(0);
    await db.exec(
      "UPDATE app.species SET status='active' WHERE slug='condor-andino'",
    );
    expect((await service.list({ region: 'CL-RM' })).total).toBe(0);
    expect((await service.detail('condor-andino')).locations).toEqual([]);
    expect((await service.list({}, true)).total).toBe(12);
  });
  it('combines normalized name, family, habitat, region and country filters with bounded pagination', async () => {
    await db.exec(
      "UPDATE app.species SET status='active'; UPDATE app.species_distribution SET editorial_approved=true",
    );
    const result = await service.list({
      q: 'CÓNDOR',
      family: 'Cathartidae',
      habitat: 'cordillera',
      region: 'CL-RM',
      country: 'CL',
      limit: '1',
    });
    expect(result.total).toBe(1);
    expect(result.items[0]).toMatchObject({
      id: 'condor-andino',
      scientificName: 'Vultur gryphus',
    });
    const page1 = await service.list({ limit: '1' }),
      page2 = await service.list({ limit: '1', page: '2' });
    expect(page1.total).toBe(12);
    expect(page1.items).not.toEqual(page2.items);
    expect((await service.list({ q: "' OR true --" })).total).toBe(0);
  });
  it('returns only a minimal historical record for hidden/archived slugs and never exposes policies', async () => {
    const bird = await service.detail('chucao');
    expect(bird).toMatchObject({
      id: 'chucao',
      historical: true,
      commonName: 'Especie fuera del catálogo visible',
      scientificName: '',
      family: '',
      description: '',
      photo: null,
      locations: [],
      habitatIds: [],
    });
    expect(bird).not.toHaveProperty('distributionSource');
    expect(bird).not.toHaveProperty('minimum_location_mode');
    await expect(service.detail('missing')).rejects.toMatchObject({
      status: 404,
    });
  });
  it('returns valid filter references and original photo authors and licenses', async () => {
    await db.exec(
      `UPDATE app.catalog_photos SET metadata=metadata||'{"gps":"private-test-only","photographerEmail":"private@example.test"}'::jsonb WHERE code='chucao'`,
    );
    const options = await service.options();
    expect(options.habitats).toHaveLength(7);
    expect(options.regions).toHaveLength(16);
    expect(options.photos).toHaveLength(12);
    expect(JSON.stringify(options)).not.toContain('private-test-only');
    expect(JSON.stringify(options)).not.toContain('private@example.test');
    expect((await service.detail('chucao', true)).bird?.photo).toEqual(
      manifest.birds.find((b) => b.id === 'chucao')?.photo,
    );
  });
  it('permits signed creation and editing, retains stable IDs and rejects stale edits', async () => {
    await write('catalog:create', null, {
      ...draft(),
      id: 'sin-regiones',
      regionIds: [],
      distributionApproved: false,
    });
    expect(
      (await service.detail('sin-regiones', true)).bird.distributionApproved,
    ).toBe(false);
    const id = await write('catalog:create', null, draft());
    const entry = await service.detail('ave-local-test', true);
    expect(entry.bird?.databaseId).toBe(id);
    const updated = {
      ...draft(),
      commonName: 'Nombre revisado',
      expectedUpdatedAt: entry.bird?.updatedAt,
    };
    await write('catalog:edit', id, updated);
    expect((await service.detail('ave-local-test')).commonName).toBe(
      'Nombre revisado',
    );
    await rejects(
      'SELECT app.write_catalog($1,$2,$3,$4,$5)',
      await signed('catalog:edit', id, updated),
      '40001',
    );
  });
  it('archives without deleting species or their historical references', async () => {
    const entry = await service.detail('chucao', true),
      id = entry.bird!.databaseId!;
    await write('catalog:status', id, { status: 'archived' });
    expect((await service.detail('chucao')).historical).toBe(true);
    expect((await service.detail('chucao', true)).bird?.databaseId).toBe(id);
    await write('catalog:status', id, { status: 'active' });
    expect((await service.detail('chucao')).status).toBe('active');
  });
  it('denies direct runtime writes and never trusts a forged browser role/GUC', async () => {
    await db.exec(
      `SET LOCAL ROLE birdex_runtime; SELECT set_config('birdex.user_id','${admin}',true)`,
    );
    await rejects("UPDATE app.species SET status='active'", [], '42501');
    await rejects(
      'SELECT app.write_catalog($1,$2,$3,$4,$5)',
      ['catalog:create', null, JSON.stringify(draft()), '{}', '00'.repeat(32)],
      '42501',
    );
  });
  it.each([
    'ordinary-user',
    'expired',
    'payload',
    'revoked',
    'replay',
  ] as const)(
    'rejects %s capabilities at the database boundary',
    async (reason) => {
      let params = await signed(
        'catalog:create',
        null,
        draft(),
        reason === 'ordinary-user'
          ? { sub: user }
          : reason === 'expired'
            ? { exp: 1 }
            : {},
      );
      if (reason === 'payload')
        params[2] = JSON.stringify({ ...draft(), id: 'tampered' });
      if (reason === 'revoked')
        await query(
          'INSERT INTO app.auth_session_revocations(session_id,user_id) VALUES($1,$2)',
          [sid, admin],
        );
      await db.exec('SET LOCAL ROLE birdex_runtime');
      if (reason === 'replay')
        await query('SELECT app.write_catalog($1,$2,$3,$4,$5)', params);
      await rejects(
        'SELECT app.write_catalog($1,$2,$3,$4,$5)',
        params,
        reason === 'replay' ? '23505' : '42501',
      );
    },
  );
  it('rejects invalid regions transactionally without leaving a partial species', async () => {
    await rejects(
      'SELECT app.write_catalog($1,$2,$3,$4,$5)',
      await signed('catalog:create', null, {
        ...draft(),
        regionIds: ['CL-NOT-REAL'],
      }),
      '23503',
    );
    expect((await service.list({}, true)).total).toBe(12);
  });
  it.each([
    { limit: '101' },
    { page: '0' },
    { q: ['array'] },
    { status: 'hidden' },
    { region: 'x' },
    { extra: 'field' },
  ])('rejects malformed public filters %j', (input) => {
    expect(() => catalogQuery(input)).toThrow();
  });
});
