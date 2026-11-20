import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

describe('Reviewed provisioning SQL scope (static, not executed)', () => {
  const sql = readFileSync(
    fileURLToPath(
      new URL(
        '../../scripts/database/001-provision-roles.sql',
        import.meta.url,
      ),
    ),
    'utf8',
  );
  const statements = sql.replace(/--[^\n]*/g, '');
  it('defines only dedicated nonadministrative roles without passwords', () => {
    expect(sql).toContain("ARRAY['birdex_runtime', 'birdex_migrator']");
    for (const attr of [
      'LOGIN',
      'NOINHERIT',
      'NOSUPERUSER',
      'NOCREATEDB',
      'NOCREATEROLE',
      'NOREPLICATION',
      'NOBYPASSRLS',
    ]) {
      expect(statements).toContain(attr);
    }
    expect(statements).not.toMatch(/PASSWORD\s+/i);
  });
  it('never grants managed roles, blanket future table access, or modifies managed schemas', () => {
    expect(statements).not.toMatch(
      /GRANT[^;]*(?:anon|authenticated|service_role|postgres)/i,
    );
    expect(statements).not.toMatch(/(?:GRANT|REVOKE)[^;]*ON\s+ALL\s+TABLES/i);
    expect(statements).not.toMatch(
      /(?:ALTER|DROP|REVOKE|GRANT)[^;]*(?:SCHEMA\s+(?:auth|storage)|FOR ROLE\s+(?:postgres|service_role))/i,
    );
    expect(statements).not.toMatch(/REVOKE[^;]*ON DATABASE[^;]*FROM PUBLIC/i);
  });
  it('does not compensate inherited PUBLIC privileges by silently changing global ACLs', () => {
    expect(sql).toContain(
      'Inherited database privileges require separately authorized review',
    );
    expect(sql).toContain('pg_auth_members');
    expect(readFileSync(new URL('../../scripts/database/006-migrator-defaults.sql', import.meta.url), 'utf8')).toContain('pg_default_acl');
  });
});
