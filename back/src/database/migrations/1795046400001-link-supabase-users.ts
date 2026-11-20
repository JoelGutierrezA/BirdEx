import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Separate so missing provider REFERENCES permission does not block own tables. */
export class LinkSupabaseUsers1795046400001 implements MigrationInterface {
  readonly name = 'LinkSupabaseUsers1795046400001';

  async up(runner: QueryRunner): Promise<void> {
    // SQL Editor may have applied the FK; then only TypeORM's history is pending.
    const existing: { matches: boolean }[] = await runner.query(`
      SELECT c.contype='f' AND n.nspname='auth' AND t.relname='users'
        AND c.conkey=ARRAY[(SELECT attnum FROM pg_attribute
          WHERE attrelid=c.conrelid AND attname='id')]::smallint[]
        AND c.confkey=ARRAY[(SELECT attnum FROM pg_attribute
          WHERE attrelid=c.confrelid AND attname='id')]::smallint[]
        AND c.confdeltype='r' AND c.confupdtype='a' AND c.confmatchtype='s'
        AND NOT c.condeferrable AND c.convalidated AS matches
      FROM pg_constraint c LEFT JOIN pg_class t ON t.oid=c.confrelid
        LEFT JOIN pg_namespace n ON n.oid=t.relnamespace
      WHERE c.conrelid='app.users'::regclass AND c.conname='users_supabase_auth_fk'
    `);
    if (existing.length) {
      if (existing.length === 1 && existing[0].matches === true) return;
      throw new Error('Existing Auth FK differs from the reviewed definition.');
    }
    const [permissions]: { usage: boolean; reference: boolean }[] =
      await runner.query(`
      SELECT has_schema_privilege(current_user,'auth','USAGE') AS usage,
        has_column_privilege(current_user,
          (SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
           WHERE n.nspname='auth' AND c.relname='users'), 'id','REFERENCES') AS reference
    `);
    if (!permissions?.usage || !permissions.reference) {
      throw new Error(
        'Auth FK requires provider-authorized USAGE on auth and REFERENCES(id) on auth.users.',
      );
    }
    await runner.query(`ALTER TABLE app.users ADD CONSTRAINT users_supabase_auth_fk
      FOREIGN KEY(id) REFERENCES auth.users(id) ON DELETE RESTRICT`);
  }

  down(): Promise<void> {
    return Promise.reject(
      new Error(
        'Removing the Auth identity constraint requires separate review.',
      ),
    );
  }
}
