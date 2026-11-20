import type { QueryRunner } from 'typeorm';
import { CreateBirdexSchemas1794960000000 } from './1794960000000-create-birdex-schemas.js';

describe('Initial schema migration SQL (never executed against a database)', () => {
  it('does not demand database CREATE when schemas already exist after bootstrap', async () => {
    const query = vi.fn();
    await new CreateBirdexSchemas1794960000000().up({
      query,
      hasSchema: vi.fn().mockResolvedValue(true),
    } as unknown as QueryRunner);
    expect(
      query.mock.calls.every(([sql]) => sql.startsWith('REVOKE ALL ON SCHEMA')),
    ).toBe(true);
    expect(query).toHaveBeenCalledTimes(3);
  });
  it('limits up to own schemas and removes PUBLIC access without touching Supabase or PostGIS', async () => {
    const query = vi.fn().mockResolvedValue(undefined);
    await new CreateBirdexSchemas1794960000000().up({
      query,
      hasSchema: vi.fn().mockResolvedValue(false),
    } as unknown as QueryRunner);
    expect(query.mock.calls.map(([sql]) => sql)).toEqual([
      'CREATE SCHEMA IF NOT EXISTS "app"',
      'REVOKE ALL ON SCHEMA "app" FROM PUBLIC',
      'CREATE SCHEMA IF NOT EXISTS "private"',
      'REVOKE ALL ON SCHEMA "private" FROM PUBLIC',
      'CREATE SCHEMA IF NOT EXISTS "audit"',
      'REVOKE ALL ON SCHEMA "audit" FROM PUBLIC',
    ]);
  });
  it('uses RESTRICT and preserves audit/history on down', async () => {
    const query = vi.fn().mockResolvedValue(undefined);
    await new CreateBirdexSchemas1794960000000().down({
      query,
    } as unknown as QueryRunner);
    expect(query.mock.calls.map(([sql]) => sql)).toEqual([
      'DROP SCHEMA IF EXISTS "private" RESTRICT',
      'DROP SCHEMA IF EXISTS "app" RESTRICT',
    ]);
  });
});
