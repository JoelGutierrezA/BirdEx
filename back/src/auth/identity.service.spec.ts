import type { DataSource, QueryRunner } from 'typeorm';
import { IdentityService } from './identity.service.js';
import type { AuthIdentity } from './jwt-verifier.js';
import { registrationBlockers } from './registration-readiness.js';
const identity: AuthIdentity = {
  id: '11111111-1111-4111-8111-111111111111',
  sessionId: '22222222-2222-4222-8222-222222222222',
  expiresAt: 2000000000,
  metadata: {
    birdex_registration: {
      username: 'Explorador_1',
      terms: { id: 'terms', hash: 'hash-terms', accepted: true },
      privacy: { id: 'privacy', hash: 'hash-privacy', accepted: true },
    },
    role: 'administrador',
  },
};

vi.mock('./registration-readiness.js', () => ({
  registrationBlockers: vi.fn(async () => []),
}));

describe('Verified identity bootstrap and owner isolation', () => {
  let service: IdentityService;
  let runner: QueryRunner;
  let query: ReturnType<typeof vi.fn>;
  let hooks: {
    commitTransaction: ReturnType<typeof vi.fn>;
    rollbackTransaction: ReturnType<typeof vi.fn>;
    release: ReturnType<typeof vi.fn>;
  };
  let user: Record<string, unknown> | undefined;
  let linked: boolean;
  let revoked: boolean;
  let published: boolean;
  beforeEach(() => {
    vi.mocked(registrationBlockers).mockResolvedValue([]);
    user = undefined;
    linked = true;
    revoked = false;
    published = true;
    query = vi.fn(async (sql: string, _params?: unknown[]) => {
      if (sql.includes(' AS revoked')) return [{ revoked }];
      if (sql.includes(' AS linked')) return [{ linked }];
      if (sql.includes('FROM app.users WHERE id=')) return user ? [user] : [];
      if (sql.includes('FROM app.legal_documents'))
        return published
          ? ['privacy', 'terms'].map((kind) => ({
              id: kind,
              kind,
              content_hash: `hash-${kind}`,
              content: {
                title: kind,
                introduction: 'Published test fixture only',
                sections: [
                  { title: 'Test', paragraphs: ['Local unit test document'] },
                ],
              },
              version: '1',
            }))
          : [];
      if (sql.startsWith('INSERT INTO app.users'))
        user = {
          id: identity.id,
          username: 'Explorador_1',
          role_code: 'usuario',
          status: 'pending_legal',
        };
      if (sql.startsWith('UPDATE app.users SET status') && user)
        user['status'] = 'active';
      if (sql.includes('FROM app.profiles'))
        return [
          { public_name: 'Explorador_1', bio: null, visibility: 'private' },
        ];
      if (sql.includes('FROM app.user_preferences'))
        return [
          {
            default_admin_area_id: null,
            default_sighting_visibility: 'private',
            default_location_mode: 'hidden',
          },
        ];
      return [];
    });
    hooks = {
      commitTransaction: vi.fn(),
      rollbackTransaction: vi.fn(),
      release: vi.fn(),
    };
    runner = {
      query,
      connect: vi.fn(),
      startTransaction: vi.fn(),
      ...hooks,
      isTransactionActive: true,
    } as unknown as QueryRunner;
    service = new IdentityService({
      isInitialized: true,
      query,
      createQueryRunner: () => runner,
    } as unknown as DataSource);
  });
  it('bootstraps once with private defaults and ignores metadata roles', async () => {
    const first = await service.bootstrap(identity, {});
    const second = await service.bootstrap(identity, {});
    expect(first).toMatchObject({
      role: 'usuario',
      status: 'active',
      profile: { visibility: 'private' },
      preferences: {
        defaultSightingVisibility: 'private',
        defaultLocationMode: 'hidden',
      },
    });
    expect(second).toEqual(first);
    const calls = query.mock.calls;
    expect(
      calls.filter(([sql]) => sql.startsWith('INSERT INTO app.users')),
    ).toHaveLength(1);
    expect(
      calls.some(
        ([sql, params]) =>
          sql.includes("set_config('birdex.user_id',$1,true)") &&
          params?.[0] === identity.id,
      ),
    ).toBe(true);
    expect(
      calls.filter(([sql]) =>
        sql.startsWith('INSERT INTO app.user_document_events'),
      ),
    ).toHaveLength(2);
    expect(hooks.commitTransaction).toHaveBeenCalledTimes(2);
    expect(
      query.mock.calls.find(([sql]) =>
        sql.startsWith('INSERT INTO app.users'),
      )?.[0],
    ).toContain("'usuario'");
  });
  it('does not create a new domain user while SMTP or provider configuration is blocked', async () => {
    vi.mocked(registrationBlockers).mockResolvedValue(['SMTP pendiente']);
    expect(await service.policy()).toMatchObject({
      registrationEnabled: false,
      reason: 'SMTP pendiente',
    });
    await expect(service.bootstrap(identity, {})).rejects.toMatchObject({
      status: 503,
    });
    expect(
      query.mock.calls.some(([sql]) => sql.startsWith('INSERT INTO app.users')),
    ).toBe(false);
    expect(hooks.rollbackTransaction).toHaveBeenCalled();
  });
  it('keeps existing verified users available while public registration is closed', async () => {
    await service.bootstrap(identity, {});
    vi.mocked(registrationBlockers).mockResolvedValue(['Registro cerrado']);
    expect(await service.bootstrap(identity, {})).toMatchObject({
      role: 'usuario',
      status: 'active',
    });
  });
  it('reports duplicate usernames and rolls back profile and legal record creation', async () => {
    const original = query.getMockImplementation()!;
    query.mockImplementation(async (sql: string, params?: unknown[]) => {
      if (sql.startsWith('INSERT INTO app.users')) throw { code: '23505' };
      return original(sql, params);
    });
    await expect(service.bootstrap(identity, {})).rejects.toMatchObject({
      status: 409,
    });
    expect(
      query.mock.calls.some(([sql]) =>
        sql.startsWith('INSERT INTO app.profiles'),
      ),
    ).toBe(false);
    expect(hooks.rollbackTransaction).toHaveBeenCalled();
  });
  it.each(['missing-fk', 'draft-documents', 'revoked-session', 'suspended'])(
    'fails closed on %s',
    async (reason) => {
      if (reason === 'missing-fk') linked = false;
      if (reason === 'draft-documents') published = false;
      if (reason === 'revoked-session') revoked = true;
      if (reason === 'suspended')
        user = { id: identity.id, status: 'suspended', role_code: 'usuario' };
      await expect(service.bootstrap(identity, {})).rejects.toBeDefined();
      expect(hooks.rollbackTransaction).toHaveBeenCalled();
      expect(
        query.mock.calls.some(([sql]) =>
          sql.startsWith('INSERT INTO app.users'),
        ),
      ).toBe(false);
    },
  );
  it('rejects role and owner fields supplied by the browser', async () => {
    await expect(
      service.bootstrap(identity, { role: 'administrador' }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      service.profile(identity, {
        userId: 'other',
        publicName: 'name',
        bio: null,
        visibility: 'private',
      }),
    ).rejects.toMatchObject({ status: 400 });
  });
  it('does not invent legal confirmations', async () => {
    const missing = {
      ...identity,
      metadata: {
        birdex_registration: {
          username: 'Explorador_1',
          terms: { id: 'terms', hash: 'hash-terms', accepted: true },
          privacy: { id: 'privacy', hash: 'hash-privacy', accepted: false },
        },
      },
    };
    await expect(service.bootstrap(missing, {})).rejects.toMatchObject({
      status: 409,
    });
    expect(
      query.mock.calls.some(([sql]) =>
        sql.startsWith('INSERT INTO app.user_document_events'),
      ),
    ).toBe(false);
  });
  it.each(['id', 'hash', 'accepted', 'owner'])(
    'rejects falsified legal evidence: %s',
    async (field) => {
      const modified = structuredClone(identity);
      const registration = modified.metadata['birdex_registration'] as Record<
        string,
        unknown
      >;
      const terms = registration['terms'] as Record<string, unknown>;
      if (field === 'owner') registration['userId'] = 'another-user';
      else
        terms[field] =
          field === 'accepted' ? false : 'not-the-published-document';
      await expect(service.bootstrap(modified, {})).rejects.toBeDefined();
      expect(
        query.mock.calls.some(([sql]) =>
          sql.startsWith('INSERT INTO app.user_document_events'),
        ),
      ).toBe(false);
    },
  );
  it('does not accept a client date or user id for legal records', async () => {
    await expect(
      service.bootstrap(identity, {
        userId: 'other',
        occurredAt: '1990-01-01',
      }),
    ).rejects.toMatchObject({ status: 400 });
    await service.bootstrap(identity, {});
    const events = query.mock.calls.filter(([sql]) =>
      sql.startsWith('INSERT INTO app.user_document_events'),
    );
    expect(events).toHaveLength(2);
    expect(
      events.every(
        ([sql, params]) =>
          !sql.includes('occurred_at') && params?.[0] === identity.id,
      ),
    ).toBe(true);
  });
  it.each(['placeholder', 'review-version'])(
    'blocks unapproved published content: %s',
    async (reason) => {
      const original = query.getMockImplementation()!;
      query.mockImplementation(async (sql: string, params?: unknown[]) => {
        const rows = (await original(sql, params)) as Record<string, unknown>[];
        if (sql.includes('FROM app.legal_documents'))
          for (const row of rows) {
            if (reason === 'review-version') row['version'] = '1.0.0-review';
            else
              row['content'] = {
                title: '{{OPERATOR_NAME}}',
                introduction: 'Text',
                sections: [{ title: 'Section', paragraphs: ['Text'] }],
              };
          }
        return rows;
      });
      await expect(service.bootstrap(identity, {})).rejects.toMatchObject({
        status: 503,
      });
      expect(
        query.mock.calls.some(([sql]) =>
          sql.startsWith('INSERT INTO app.users'),
        ),
      ).toBe(false);
    },
  );
  it('binds the second identity transaction-locally without reusing the first owner', async () => {
    const other = { ...identity, id: '33333333-3333-4333-8333-333333333333' };
    await service.bootstrap(other, {});
    const context = query.mock.calls.find(([sql]) =>
      sql.includes('set_config'),
    );
    expect(context?.[1]).toEqual([other.id]);
    expect(hooks.release).toHaveBeenCalled();
  });
  it('rejects tokens issued before account suspension even after later reactivation', async () => {
    const original = query.getMockImplementation()!;
    query.mockImplementation(async (sql: string, params?: unknown[]) =>
      sql.includes('app.session_cutoff_revoked')
        ? [{ revoked: true }]
        : original(sql, params),
    );
    await expect(
      service.me({ ...identity, issuedAt: 1795219200 }),
    ).rejects.toMatchObject({ status: 401 });
    expect(hooks.rollbackTransaction).toHaveBeenCalled();
    expect(query).toHaveBeenCalledWith(
      'SELECT app.session_cutoff_revoked($1) AS revoked',
      [1795219200],
    );
  });
});
