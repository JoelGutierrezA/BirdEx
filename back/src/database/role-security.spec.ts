import type { DataSource } from 'typeorm';
import { assertRoleSecurity, assertRuntimeIdentity } from './role-security.js';

const safe = {
  expected_role: true,
  safe_attributes: true,
  no_memberships: true,
  not_database_owner: true,
  bounded_database_create: true,
  bounded_schema_create: true,
  no_internal_access: true,
  no_auth_data_access: true,
  bounded_schema_ownership: true,
  bounded_object_ownership: true,
  bounded_routine_ownership: true,
  bounded_type_ownership: true,
  own_domain_schemas: true,
};

describe('Effective PostgreSQL role security (no database connection)', () => {
  it('accepts a custom Supavisor runtime identity without depending on postgres', () => {
    expect(() =>
      assertRuntimeIdentity(
        'postgresql://birdex_runtime.project:test@session.pooler.supabase.com:5432/postgres',
      ),
    ).not.toThrow();
    expect(() =>
      assertRuntimeIdentity(
        'postgresql://postgres.project:test@session.pooler.supabase.com:5432/postgres',
      ),
    ).toThrow('birdex_runtime');
  });
  it('accepts a runtime identity only when every security check succeeds', async () => {
    const query = vi.fn().mockResolvedValue([safe]);
    await expect(
      assertRoleSecurity({ query } as unknown as DataSource, 'runtime'),
    ).resolves.toBeUndefined();
    expect(query.mock.calls[0][0].trim()).toMatch(/^SELECT /);
    expect(query.mock.calls[0][0]).not.toContain('TEMPORARY');
    expect(query.mock.calls[0][1]).toEqual(['birdex_runtime', false, false]);
  });
  it.each(Object.keys(safe))(
    'rejects failed privilege check %s',
    async (key) => {
      const query = vi.fn().mockResolvedValue([{ ...safe, [key]: false }]);
      await expect(
        assertRoleSecurity({ query } as unknown as DataSource, 'runtime'),
      ).rejects.toThrow('role security: FAILED');
    },
  );
  it.each([[], [{}], [{ ...safe, safe_attributes: null }]])(
    'fails closed on incomplete catalog results',
    async (rows) => {
      const query = vi.fn().mockResolvedValue(rows);
      await expect(
        assertRoleSecurity({ query } as unknown as DataSource, 'runtime'),
      ).rejects.toThrow('FAILED');
    },
  );
  it('permits database CREATE exception only for the explicit migrator bootstrap', async () => {
    const query = vi.fn().mockResolvedValue([safe]);
    await assertRoleSecurity(
      { query } as unknown as DataSource,
      'migrator',
      true,
    );
    expect(query.mock.calls[0][1]).toEqual(['birdex_migrator', true, true]);
    await assertRoleSecurity(
      { query } as unknown as DataSource,
      'runtime',
      true,
    );
    expect(query.mock.calls[1][1]).toEqual(['birdex_runtime', false, false]);
  });
  it('does not expose native query errors or credentials', async () => {
    const query = vi
      .fn()
      .mockRejectedValue(new Error('sentinel-secret-native-error'));
    await expect(
      assertRoleSecurity({ query } as unknown as DataSource, 'runtime'),
    ).rejects.toThrow(
      'PostgreSQL role security: FAILED (privileges or identity).',
    );
  });
});
