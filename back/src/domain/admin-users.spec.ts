import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { IdentityService } from '../auth/identity.service.js';
import type { AuthIdentity } from '../auth/jwt-verifier.js';
import { AdminUsersService } from './admin-users.service.js';
import { SupabaseAdminService } from './supabase-admin.service.js';
import {
  UserInputDto,
  UserListDto,
  statusInput,
  userId,
} from './admin-users.dto.js';
import { AdminUsers1795219200000 } from '../database/migrations/1795219200000-admin-users.js';
import type { QueryRunner } from 'typeorm';
import type { AdminRequestSigner } from '../auth/admin-request-signer.js';

const actor: AuthIdentity = {
  id: '11111111-1111-4111-8111-111111111111',
  sessionId: '22222222-2222-4222-8222-222222222222',
  expiresAt: 2000000000,
  metadata: {},
};
const id = '33333333-3333-4333-8333-333333333333';
const edit = { username: 'Observador', publicName: 'Ave', role: 'usuario' };
const input = { ...edit, email: 'ave@example.test', status: 'active' };
describe('Administrative input validation', () => {
  it('bounds pagination and uses only functional roles', () => {
    expect(
      UserListDto.parse({ page: '2', limit: '10', role: 'administrador' }),
    ).toMatchObject({ page: 2, limit: 10 });
    for (const value of [
      { page: 0 },
      { limit: 51 },
      { q: 'a'.repeat(101) },
      { role: 'superuser' },
      { role: ['administrador'] },
      { status: {} },
    ])
      expect(() => UserListDto.parse(value)).toThrow(BadRequestException);
  });
  it.each([
    { ...edit, username: 'a' },
    { ...edit, publicName: ' ' },
    { ...edit, publicName: 'x'.repeat(101) },
    { ...edit, role: 'admin' },
    { ...edit, password: 'secret' },
  ])('rejects invalid fields and mass assignment', (value) =>
    expect(() => UserInputDto.parse(value)).toThrow(BadRequestException),
  );
  it('validates email, status and UUID', () => {
    expect(UserInputDto.parse(input, true)).toEqual(input);
    expect(() => UserInputDto.parse({ ...input, email: 'no' }, true)).toThrow();
    expect(() => statusInput({ status: 'deleted' })).toThrow();
    expect(() => userId('demo-admin')).toThrow();
  });
});
describe('Administrative user orchestration', () => {
  let service: AdminUsersService;
  const query = vi.fn();
  const provider = { available: vi.fn(), invite: vi.fn(), setEnabled: vi.fn() };
  beforeEach(() => {
    vi.resetAllMocks();
    query.mockResolvedValue([
      { result: { id, ...edit, status: 'active', items: [] } },
    ]);
    const result = query.getMockImplementation()!;
    query.mockImplementation((sql: string) =>
      sql.includes('pg_current_xact_id')
        ? Promise.resolve([{ id: '123' }])
        : result(sql),
    );
    provider.invite.mockResolvedValue(id);
    provider.setEnabled.mockResolvedValue(undefined);
    service = new AdminUsersService(
      {
        transaction: async (
          _actor: unknown,
          operation: (r: unknown) => unknown,
        ) => operation({ query }),
      } as IdentityService,
      provider as unknown as SupabaseAdminService,
      {
        sign: () => ({ assertion: 'signed-assertion', signature: 'mac' }),
      } as unknown as AdminRequestSigner,
    );
  });
  it('uses parameterized list filters and bounded pagination', async () => {
    await service.list(actor, { q: "' OR true--", page: '2' });
    expect(query).toHaveBeenCalledWith(
      'SELECT app.admin_users($1,$2,$3,$4,$5) AS result',
      [
        'list',
        null,
        expect.stringContaining("' OR true--"),
        'signed-assertion',
        'mac',
      ],
    );
  });
  it('creates an invitation and pending-legal account without a password or fabricated acceptance', async () => {
    await service.create(actor, input);
    expect(provider.invite).toHaveBeenCalledWith(input.email);
    expect(query).toHaveBeenLastCalledWith(expect.any(String), [
      'create',
      id,
      expect.stringContaining('pending_legal'),
      'signed-assertion',
      'mac',
    ]);
  });
  it('never invites if prerequisite credentials are missing', async () => {
    provider.available.mockImplementation(() => {
      throw new Error('missing');
    });
    await expect(service.create(actor, input)).rejects.toThrow('missing');
    expect(provider.invite).not.toHaveBeenCalled();
  });
  it('rejects username conflict before sending mail', async () => {
    query.mockRejectedValue({ code: '23505' });
    await expect(service.create(actor, input)).rejects.toThrow(
      ConflictException,
    );
    expect(provider.invite).not.toHaveBeenCalled();
  });
  it('edits real names and roles through the audited operation', async () => {
    await service.edit(actor, id, { ...edit, role: 'administrador' });
    expect(query).toHaveBeenCalledWith(expect.any(String), [
      'edit',
      id,
      JSON.stringify({ ...edit, role: 'administrador' }),
      'signed-assertion',
      'mac',
    ]);
  });
  it('blocks DB access before provider ban and keeps a truthful failure when ban fails', async () => {
    provider.setEnabled.mockRejectedValue(new Error('provider unavailable'));
    await expect(
      service.status(actor, id, { status: 'suspended' }),
    ).rejects.toThrow('provider unavailable');
    expect(query.mock.invocationCallOrder[0]).toBeLessThan(
      provider.setEnabled.mock.invocationCallOrder[0],
    );
  });
  it('reactivates provider before DB and preserves data', async () => {
    await service.status(actor, id, { status: 'active' });
    expect(provider.setEnabled).toHaveBeenCalledWith(id, true);
    expect(query).toHaveBeenLastCalledWith(expect.any(String), [
      'status',
      id,
      JSON.stringify({ status: 'active' }),
      'signed-assertion',
      'mac',
    ]);
  });
  it('does not call Auth when DB protects the last administrator or own account', async () => {
    query.mockRejectedValue({ code: '23514' });
    await expect(
      service.status(actor, id, { status: 'suspended' }),
    ).rejects.toThrow(ConflictException);
    await expect(service.remove(actor, id)).rejects.toThrow(ConflictException);
    expect(provider.setEnabled).not.toHaveBeenCalled();
  });
  it('records provider failure without email, tokens or passwords', async () => {
    provider.setEnabled.mockRejectedValue(new Error('provider failed'));
    await expect(
      service.status(actor, id, { status: 'suspended' }),
    ).rejects.toThrow();
    expect(query).toHaveBeenLastCalledWith(expect.any(String), [
      'provider_failure',
      id,
      JSON.stringify({ operation: 'suspend' }),
      'signed-assertion',
      'mac',
    ]);
  });
  it('returns pending deletion rather than claiming physical erasure', async () => {
    expect(await service.remove(actor, id)).toMatchObject({
      deletion: 'pending',
    });
    expect(provider.setEnabled).toHaveBeenCalledWith(id, false);
  });
  it('does not unban an account pending deletion', async () => {
    query.mockResolvedValue([{ result: { status: 'deleting' } }]);
    await expect(
      service.status(actor, id, { status: 'active' }),
    ).rejects.toThrow(ConflictException);
    expect(provider.setEnabled).not.toHaveBeenCalled();
  });
  it.each([
    ['23514', ConflictException],
    ['P0002', NotFoundException],
    ['42501', ForbiddenException],
  ] as const)(
    'preserves controlled database rejection %s',
    async (code, exception) => {
      query.mockRejectedValue({ code });
      await expect(service.edit(actor, id, edit)).rejects.toThrow(exception);
    },
  );
});
describe('Backend-only Supabase administration', () => {
  beforeEach(() => {
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co');
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
    vi.stubEnv('SUPABASE_SECRET_KEY', 'sb_secret_private_test');
    vi.stubEnv('ADMIN_INVITES_ENABLED', 'true');
    vi.stubEnv(
      'ADMIN_INVITE_REDIRECT_URL',
      'https://birdex.example/auth/callback',
    );
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  it('sends invite without exposing a provider response or password', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ id, email: input.email, extra: 'private' }),
          { status: 200 },
        ),
      );
    vi.stubGlobal('fetch', fetch);
    expect(await new SupabaseAdminService().invite(input.email)).toBe(id);
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
      email: input.email,
    });
  });
  it('sanitizes errors from Auth', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response('private provider details', { status: 500 }),
        ),
    );
    await expect(
      new SupabaseAdminService().invite(input.email),
    ).rejects.toThrow('Supabase Auth no completó');
  });
  it('rejects missing administrative configuration before networking', async () => {
    vi.stubEnv('SUPABASE_SECRET_KEY', '');
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    await expect(
      new SupabaseAdminService().invite(input.email),
    ).rejects.toThrow('SUPABASE_SECRET_KEY');
    expect(fetch).not.toHaveBeenCalled();
  });
});
describe('New migration boundaries', () => {
  it('keeps audit and references, runtime DDL restrictions and last-admin locking', async () => {
    const queries: string[] = [];
    await new AdminUsers1795219200000().up({
      query: async (sql: string) => {
        queries.push(sql);
      },
    } as QueryRunner);
    const sql = queries.join('\n');
    expect(sql).toContain('pg_advisory_xact_lock');
    expect(sql).toContain('Last active administrator');
    expect(sql).toContain('Cannot disable own account');
    expect(sql).toContain('INSERT INTO audit.user_actions');
    expect(sql).toContain('ON DELETE RESTRICT');
    expect(sql).not.toMatch(
      /DELETE FROM|CASCADE|ALTER TABLE auth\.|GRANT .* TO (?:anon|authenticated)/i,
    );
    expect(sql).toContain('SET search_path=pg_catalog');
  });
});
