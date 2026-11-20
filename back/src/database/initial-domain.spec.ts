import {
  CreateInitialDomain1795046400000,
  DOMAIN_TABLES,
} from './migrations/1795046400000-create-initial-domain.js';
import type { QueryRunner } from 'typeorm';
import { LinkSupabaseUsers1795046400001 } from './migrations/1795046400001-link-supabase-users.js';

describe('Initial domain migration privacy and scope', () => {
  it('requires owner RLS for personal data and never grants role assignment to runtime', async () => {
    const query = vi.fn().mockResolvedValue([]);
    await new CreateInitialDomain1795046400000().up({
      query,
    } as unknown as QueryRunner);
    const sql = query.mock.calls.map((call) => call[0] as string).join('\n');
    for (const table of ['users', 'profiles', 'user_preferences']) {
      expect(sql).toContain(
        `ALTER TABLE app.${table} FORCE ROW LEVEL SECURITY`,
      );
    }
    expect(sql).toContain("current_setting('birdex.user_id',true)");
    expect(sql).not.toContain('REFERENCES auth.users');
    expect(sql).not.toMatch(
      /(?:CREATE|ALTER|DROP)\s+TABLE\s+(?:auth|storage)\./i,
    );
    expect(sql).not.toMatch(/GRANT (?:INSERT|UPDATE)\([^)]*role_code/i);
    expect(sql).not.toMatch(
      /INSERT INTO app\.(?:users|profiles|species|countries)/i,
    );
    for (const table of DOMAIN_TABLES) {
      expect(sql).toContain(
        `REVOKE ALL ON TABLE app.${table} FROM PUBLIC, anon, authenticated`,
      );
    }
    expect(sql).toContain(
      "minimum_location_mode varchar(11) NOT NULL DEFAULT 'hidden'",
    );
    expect(sql).toContain("visibility varchar(7) NOT NULL DEFAULT 'private'");
  });
  it('refuses an unreviewed destructive rollback', async () => {
    await expect(new CreateInitialDomain1795046400000().down()).rejects.toThrow(
      'non-destructive',
    );
  });
  it('blocks only the Auth link when its provider dependency is unavailable', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ usage: false, reference: false }]);
    await expect(
      new LinkSupabaseUsers1795046400001().up({
        query,
      } as unknown as QueryRunner),
    ).rejects.toThrow('provider-authorized');
    expect(query).toHaveBeenCalledTimes(2);
    query
      .mockReset()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ usage: true, reference: true }])
      .mockResolvedValueOnce([]);
    await new LinkSupabaseUsers1795046400001().up({
      query,
    } as unknown as QueryRunner);
    expect(query.mock.lastCall?.[0]).toContain(
      'FOREIGN KEY(id) REFERENCES auth.users(id) ON DELETE RESTRICT',
    );
  });
  it('adopts the exact manually applied FK without repeating ALTER or Auth grants', async () => {
    const query = vi.fn().mockResolvedValue([{ matches: true }]);
    await new LinkSupabaseUsers1795046400001().up({
      query,
    } as unknown as QueryRunner);
    expect(query).toHaveBeenCalledOnce();
    expect(query.mock.calls[0][0]).toMatch(/SELECT/);
  });
  it('rejects a conflicting named constraint without replacing it', async () => {
    const query = vi.fn().mockResolvedValue([{ matches: false }]);
    await expect(
      new LinkSupabaseUsers1795046400001().up({
        query,
      } as unknown as QueryRunner),
    ).rejects.toThrow('differs');
    expect(query).toHaveBeenCalledOnce();
  });
});
