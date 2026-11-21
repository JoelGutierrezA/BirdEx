import { PGlite } from '@electric-sql/pglite';
import { createHash, createHmac, randomUUID } from 'node:crypto';
import type { QueryRunner } from 'typeorm';
import { AdminUsers1795219200000 } from './migrations/1795219200000-admin-users.js';

// Ephemeral PostgreSQL/WASM. No env files, sockets, Docker or Supabase accounts.
const key = 'ab'.repeat(32);
const admin = '11111111-1111-4111-8111-111111111111';
const second = '22222222-2222-4222-8222-222222222222';
const user = '33333333-3333-4333-8333-333333333333';
const session = '44444444-4444-4444-8444-444444444444';
const terms = '55555555-5555-4555-8555-555555555555';
const privacy = '66666666-6666-4666-8666-666666666666';
const oldTerms = '77777777-7777-4777-8777-777777777777';

describe('Administrative migration on isolated in-memory PostgreSQL', () => {
  let db: PGlite;
  beforeAll(async () => {
    db = await PGlite.create();
    await db.exec(`
      CREATE ROLE birdex_migrator; CREATE ROLE birdex_runtime; CREATE ROLE anon; CREATE ROLE authenticated;
      CREATE SCHEMA app AUTHORIZATION birdex_migrator; CREATE SCHEMA private AUTHORIZATION birdex_migrator; CREATE SCHEMA audit AUTHORIZATION birdex_migrator;
      SET ROLE birdex_migrator;
      CREATE TABLE app.users(id uuid PRIMARY KEY,username varchar(40) NOT NULL,
        username_normalized varchar(40) GENERATED ALWAYS AS(lower(username)) STORED UNIQUE,
        role_code varchar(16) NOT NULL DEFAULT 'usuario' CHECK(role_code IN ('usuario','administrador')),
        status varchar(16) NOT NULL DEFAULT 'pending_legal' CHECK(status IN ('active','pending_legal','suspended','deleting','deleted')),
        created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
      CREATE TABLE app.profiles(user_id uuid PRIMARY KEY REFERENCES app.users(id) ON DELETE RESTRICT,public_name varchar(100) NOT NULL);
      CREATE TABLE app.user_preferences(user_id uuid PRIMARY KEY REFERENCES app.users(id) ON DELETE RESTRICT);
      CREATE TABLE app.legal_documents(id uuid PRIMARY KEY,kind text NOT NULL CHECK(kind IN ('terms','privacy')),version text NOT NULL,
        locale text NOT NULL DEFAULT 'es-CL',status text NOT NULL CHECK(status IN ('draft','published','archived')),effective_at timestamptz);
      CREATE UNIQUE INDEX one_published_document_per_kind ON app.legal_documents(kind,locale) WHERE status='published';
      CREATE TABLE app.user_document_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES app.users(id) ON DELETE RESTRICT,
        document_id uuid NOT NULL REFERENCES app.legal_documents(id) ON DELETE RESTRICT,event_type text NOT NULL CHECK(event_type IN ('terms_accepted','privacy_acknowledged')),
        UNIQUE(user_id,document_id,event_type));
      CREATE TABLE app.auth_session_revocations(session_id uuid PRIMARY KEY,user_id uuid NOT NULL REFERENCES app.users(id) ON DELETE RESTRICT);
      GRANT USAGE ON SCHEMA app TO birdex_runtime;
      GRANT SELECT ON app.users,app.profiles,app.user_preferences,app.legal_documents,app.user_document_events,app.auth_session_revocations TO birdex_runtime;
    `);
    for (const table of [
      'users',
      'profiles',
      'user_preferences',
      'user_document_events',
      'auth_session_revocations',
    ]) {
      const owner = table === 'users' ? 'id' : 'user_id';
      await db.exec(`ALTER TABLE app.${table} ENABLE ROW LEVEL SECURITY; ALTER TABLE app.${table} FORCE ROW LEVEL SECURITY;
        CREATE POLICY owner_select ON app.${table} FOR SELECT TO birdex_runtime USING(${owner}::text=nullif(current_setting('birdex.user_id',true),''));`);
    }
    await new AdminUsers1795219200000().up({
      query: async (sql: string) => db.exec(sql),
    } as QueryRunner);
    await db.exec('RESET ROLE');
  }, 30000);
  afterAll(async () => {
    await db?.close();
  });
  beforeEach(async () => {
    await db.exec(`BEGIN;
      INSERT INTO private.admin_request_key(signing_key) VALUES(decode('${key}','hex'));
      INSERT INTO app.users(id,username,role_code,status) VALUES('${admin}','AdminUno','administrador','active'),('${second}','AdminDos','administrador','active'),('${user}','Ave','usuario','suspended');
      INSERT INTO app.profiles(user_id,public_name) SELECT id,username FROM app.users;
      INSERT INTO app.user_preferences(user_id) SELECT id FROM app.users;
      INSERT INTO app.legal_documents(id,kind,version,status,effective_at) VALUES
        ('${terms}','terms','2.0','published',now()-interval '1 day'),('${privacy}','privacy','2.0','published',now()-interval '1 day'),
        ('${oldTerms}','terms','1.0','archived',now()-interval '2 days');
    `);
  });
  afterEach(async () => {
    await db.exec('ROLLBACK');
  });
  async function runtime(context = admin) {
    await db.exec('SET LOCAL ROLE birdex_runtime');
    await db.query("SELECT set_config('birdex.user_id',$1,true)", [context]);
  }
  async function request(
    operation = 'get',
    target: string | null = user,
    payload: unknown = {},
    overrides: Record<string, unknown> = {},
  ) {
    const text = JSON.stringify(payload),
      now = Math.floor(Date.now() / 1000);
    const { rows } = await db.query<{ tx: string }>(
      'SELECT pg_current_xact_id()::text AS tx',
    );
    const assertion = JSON.stringify({
      v: 1,
      sub: admin,
      sid: session,
      iat: now - 60,
      jwtExp: now + 600,
      exp: now + 30,
      nonce: randomUUID(),
      tx: rows[0].tx,
      operation,
      target,
      payloadHash: createHash('sha256').update(text).digest('hex'),
      ...overrides,
    });
    return [
      operation,
      target,
      text,
      assertion,
      createHmac('sha256', Buffer.from(key, 'hex'))
        .update(assertion)
        .digest('hex'),
    ];
  }
  async function call(params: unknown[]) {
    return db.query<{ result: Record<string, unknown> }>(
      'SELECT app.admin_users($1,$2,$3,$4,$5) AS result',
      params,
    );
  }
  async function denied(params: unknown[]) {
    await db.exec('SAVEPOINT rejected_request');
    await expect(call(params)).rejects.toMatchObject({ code: '42501' });
    await db.exec(
      'ROLLBACK TO SAVEPOINT rejected_request; RELEASE SAVEPOINT rejected_request',
    );
  }
  async function accept(
    document = terms,
    event = 'terms_accepted',
    who = user,
  ) {
    await db.query(
      'INSERT INTO app.user_document_events(user_id,document_id,event_type) VALUES($1,$2,$3)',
      [who, document, event],
    );
  }
  async function activate() {
    await runtime();
    return (await call(await request('status', user, { status: 'active' })))
      .rows[0].result;
  }

  it('executes the actual migration and keeps its owner, search path and key private', async () => {
    const { rows } = await db.query<{
      owner: string;
      prosecdef: boolean;
      proconfig: string[];
    }>(
      `SELECT r.rolname AS owner,p.prosecdef,p.proconfig FROM pg_proc p JOIN pg_roles r ON r.oid=p.proowner WHERE p.oid='app.admin_users(text,uuid,text,text,text)'::regprocedure`,
    );
    expect(rows[0]).toEqual({
      owner: 'birdex_migrator',
      prosecdef: true,
      proconfig: ['search_path=pg_catalog'],
    });
    await runtime();
    await denied(await request('get', user, {}, { sub: user }));
    await db.exec('SAVEPOINT key_probe');
    await expect(
      db.query('SELECT signing_key FROM private.admin_request_key'),
    ).rejects.toMatchObject({ code: '42501' });
    await db.exec('ROLLBACK TO SAVEPOINT key_probe');
  });
  it('matches native Node HMAC-SHA256 including UTF-8', async () => {
    for (const value of ['', 'abc', 'Observación ñ 🦅']) {
      const { rows } = await db.query<{ mac: string }>(
        "SELECT encode(private.admin_request_mac($1),'hex') AS mac",
        [value],
      );
      expect(rows[0].mac).toBe(
        createHmac('sha256', Buffer.from(key, 'hex'))
          .update(value)
          .digest('hex'),
      );
    }
  });
  it('rejects a forged administrative GUC without a valid signature', async () => {
    await runtime(admin);
    const params = await request();
    params[4] = '00'.repeat(32);
    await denied(params);
    const { rows } = await db.query<{ exists: boolean }>(
      "SELECT to_regprocedure('app.admin_users(text,uuid,jsonb)') IS NOT NULL AS exists",
    );
    expect(rows[0].exists).toBe(false);
  });
  it('takes its actor exclusively from a signed identity, regardless of the GUC', async () => {
    await runtime(user);
    expect((await call(await request())).rows[0].result.id).toBe(user);
    await db.exec('RESET ROLE');
    const { rows } = await db.query<{ actor_id: string }>(
      'SELECT actor_id FROM audit.user_actions',
    );
    expect(rows[0].actor_id).toBe(admin);
  });
  it.each(['operation', 'target', 'payload', 'subject'] as const)(
    'rejects tampering with %s',
    async (field) => {
      const params = await request();
      if (field === 'operation') params[0] = 'delete';
      if (field === 'target') params[1] = second;
      if (field === 'payload') params[2] = '{"role":"administrador"}';
      if (field === 'subject')
        params[3] = String(params[3]).replace(admin, user);
      await runtime();
      await denied(params);
    },
  );
  it.each([{ exp: 1 }, { tx: '0' }, { exp: undefined }, { sid: undefined }])(
    'rejects expired, foreign-transaction or incomplete assertions',
    async (overrides) => {
      const params = await request('get', user, {}, overrides);
      await runtime();
      await denied(params);
    },
  );
  it('consumes each nonce once and records the validated actor', async () => {
    await runtime();
    const params = await request();
    await call(params);
    await denied(params);
    await db.exec('RESET ROLE');
    const { rows } = await db.query<{ n: number }>(
      'SELECT count(*)::int AS n FROM audit.user_actions',
    );
    expect(rows[0].n).toBe(1);
  });
  it('rejects revoked sessions even with a valid backend signature', async () => {
    await db.query(
      'INSERT INTO app.auth_session_revocations(session_id,user_id) VALUES($1,$2)',
      [session, admin],
    );
    await runtime();
    await denied(await request());
  });
  it('rejects pre-suspension administrator tokens independently of the GUC', async () => {
    await db.query(
      'INSERT INTO private.user_access_cutoffs(user_id) VALUES($1)',
      [admin],
    );
    await runtime(user);
    await denied(await request());
  });
  it('cannot shadow role checks through temporary objects or search_path', async () => {
    await runtime(user);
    await db.exec(
      `CREATE TEMP TABLE users(id uuid,role_code text,status text); INSERT INTO users VALUES('${user}','administrador','active'); SET LOCAL search_path=pg_temp,public;`,
    );
    await denied(await request('get', user, {}, { sub: user }));
  });
  it('rejects a suspended administrator and ordinary users with valid signatures', async () => {
    await db.query("UPDATE app.users SET status='suspended' WHERE id=$1", [
      admin,
    ]);
    await runtime();
    await denied(await request());
    await denied(await request('get', user, {}, { sub: user }));
  });
  it('fails closed without a provisioned signing key', async () => {
    await db.exec('DELETE FROM private.admin_request_key');
    await runtime();
    await denied(await request());
  });
  it('cannot expose administrative execution through anon or authenticated roles', async () => {
    for (const role of ['anon', 'authenticated']) {
      const { rows } = await db.query<{ allowed: boolean }>(
        'SELECT has_function_privilege($1,$2,$3) AS allowed',
        [role, 'app.admin_users(text,uuid,text,text,text)', 'EXECUTE'],
      );
      expect(rows[0].allowed).toBe(false);
    }
  });
  it('reactivates when both exact current documents have the correct event types', async () => {
    await accept();
    await accept(privacy, 'privacy_acknowledged');
    expect((await activate()).status).toBe('active');
  });
  it('can complete a pending-legal account once both current versions were accepted', async () => {
    await db.query("UPDATE app.users SET status='pending_legal' WHERE id=$1", [
      user,
    ]);
    await accept();
    await accept(privacy, 'privacy_acknowledged');
    expect((await activate()).status).toBe('active');
  });
  it.each([
    'none',
    'terms-only',
    'privacy-only',
    'old-version',
    'wrong-event-types',
    'other-user',
  ] as const)('keeps pending legal with %s', async (kind) => {
    if (kind === 'terms-only') await accept();
    if (kind === 'privacy-only') await accept(privacy, 'privacy_acknowledged');
    if (kind === 'old-version') {
      await accept(oldTerms);
      await accept(privacy, 'privacy_acknowledged');
    }
    if (kind === 'wrong-event-types') {
      await accept(terms, 'privacy_acknowledged');
      await accept(privacy, 'terms_accepted');
    }
    if (kind === 'other-user') {
      await accept(terms, 'terms_accepted', second);
      await accept(privacy, 'privacy_acknowledged', second);
    }
    expect((await activate()).status).toBe('pending_legal');
  });
  it.each(['draft', 'future', 'wrong-locale', 'review-version'] as const)(
    'does not count a %s document as current',
    async (kind) => {
      await accept();
      await accept(privacy, 'privacy_acknowledged');
      if (kind === 'draft')
        await db.query(
          "UPDATE app.legal_documents SET status='draft' WHERE id=$1",
          [terms],
        );
      if (kind === 'future')
        await db.query(
          "UPDATE app.legal_documents SET effective_at=now()+interval '1 day' WHERE id=$1",
          [terms],
        );
      if (kind === 'wrong-locale')
        await db.query(
          "UPDATE app.legal_documents SET locale='en-US' WHERE id=$1",
          [terms],
        );
      if (kind === 'review-version')
        await db.query(
          "UPDATE app.legal_documents SET version='2.0-review' WHERE id=$1",
          [terms],
        );
      expect((await activate()).status).toBe('pending_legal');
    },
  );
  it('retains last-administrator and own-account protections with signed requests', async () => {
    await db.query("UPDATE app.users SET role_code='usuario' WHERE id=$1", [
      second,
    ]);
    await runtime();
    await expect(
      call(
        await request('edit', admin, {
          username: 'AdminUno',
          publicName: 'Admin',
          role: 'usuario',
        }),
      ),
    ).rejects.toMatchObject({ code: '23514' });
  });
});
