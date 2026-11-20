import type { DataSource } from 'typeorm';
import { SafeStartupError } from '../config/startup-errors.js';

export type ConnectionPurpose = 'runtime' | 'migrator';

/** Rechaza una identidad administrativa antes incluso de abrir la conexión runtime. */
export function assertRuntimeIdentity(url: string): void {
  try {
    const user = decodeURIComponent(new URL(url).username);
    const separator = user.lastIndexOf('.');
    if (
      separator < 1 ||
      separator === user.length - 1 ||
      user.slice(0, separator) !== 'birdex_runtime'
    )
      throw new Error();
  } catch {
    throw new SafeStartupError(
      'DB_RUNTIME_IDENTITY',
      'Dedicated birdex_runtime identity is required.',
    );
  }
}

const CHECKS = [
  'expected_role',
  'safe_attributes',
  'no_memberships',
  'not_database_owner',
  'bounded_database_create',
  'bounded_schema_create',
  'no_internal_access',
  'no_auth_data_access',
  'bounded_schema_ownership',
  'bounded_object_ownership',
  'bounded_routine_ownership',
  'bounded_type_ownership',
  'own_domain_schemas',
] as const;

/** No loguea identidad, URL ni filas; comprueba permisos efectivos, no solo flags. */
export async function assertRoleSecurity(
  source: DataSource,
  purpose: ConnectionPurpose,
  allowSchemaBootstrap = false,
): Promise<void> {
  try {
    const rows: Record<string, boolean>[] = await source.query(
      `
      SELECT current_user = $1 AS expected_role,
        r.rolcanlogin AND NOT (r.rolsuper OR r.rolcreatedb OR r.rolcreaterole
          OR r.rolreplication OR r.rolbypassrls OR r.rolinherit) AS safe_attributes,
        NOT EXISTS (SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid) AS no_memberships,
        NOT EXISTS (SELECT 1 FROM pg_database d WHERE d.datname=current_database() AND d.datdba=r.oid) AS not_database_owner,
        (NOT has_database_privilege(current_database(),'CREATE') OR $2::boolean) AS bounded_database_create,
        NOT EXISTS (SELECT 1 FROM pg_namespace n WHERE n.nspname !~ '^pg_'
          AND n.nspname <> 'information_schema' AND has_schema_privilege(n.oid,'CREATE')
          AND NOT ($3::boolean AND n.nspname IN ('app','private','audit'))) AS bounded_schema_create,
        NOT EXISTS (SELECT 1 FROM pg_namespace n WHERE (n.nspname = 'storage'
          OR (NOT $3::boolean AND n.nspname IN ('auth','private','audit')))
          AND has_schema_privilege(n.oid,'USAGE')) AS no_internal_access,
        NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
          WHERE n.nspname='auth' AND c.relkind IN ('r','p','v','m','f')
          AND (has_table_privilege(c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER')
            OR has_any_column_privilege(c.oid,'SELECT,INSERT,UPDATE'))) AS no_auth_data_access,
        NOT EXISTS (SELECT 1 FROM pg_namespace n WHERE n.nspowner=r.oid
          AND NOT ($3::boolean AND n.nspname IN ('app','private','audit'))) AS bounded_schema_ownership,
        NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
          WHERE c.relowner=r.oid AND n.nspname !~ '^pg_'
          AND NOT ($3::boolean AND n.nspname IN ('app','private','audit'))) AS bounded_object_ownership,
        NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
          WHERE p.proowner=r.oid AND NOT ($3::boolean AND n.nspname IN ('app','private','audit'))) AS bounded_routine_ownership,
        NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace
          WHERE t.typowner=r.oid AND n.nspname !~ '^pg_'
          AND NOT ($3::boolean AND n.nspname IN ('app','private','audit'))) AS bounded_type_ownership,
        NOT EXISTS (SELECT 1 FROM pg_namespace n WHERE n.nspname IN ('app','private','audit')
          AND $3::boolean AND n.nspowner<>r.oid) AS own_domain_schemas
      FROM pg_roles r WHERE r.rolname=current_user`,
      [
        purpose === 'runtime' ? 'birdex_runtime' : 'birdex_migrator',
        purpose === 'migrator' && allowSchemaBootstrap,
        purpose === 'migrator',
      ],
    );
    if (rows.length !== 1 || CHECKS.some((name) => rows[0][name] !== true))
      throw new Error();
  } catch {
    throw new SafeStartupError(
      'DB_ROLE_SECURITY',
      'PostgreSQL role security: FAILED (privileges or identity).',
    );
  }
}
