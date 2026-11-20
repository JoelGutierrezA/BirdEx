// Only stores drafts. This command cannot publish documents or enable signup.
import { readCandidates } from './documents.mjs';
import { loadLocalEnvironment } from '../../dist/config/local-environment.js';
import { migrationConfiguration } from '../../dist/database/migration-config.js';
import { createPostgresDataSource } from '../../dist/database/postgres-data-source.js';
import { assertRoleSecurity } from '../../dist/database/role-security.js';
loadLocalEnvironment();
let source;
let runner;
try {
  if (process.env.LEGAL_STAGE_DRAFTS !== 'true') throw Error();
  const u = new URL(process.env.MIGRATION_DATABASE_URL);
  if (
    u.hostname !== 'aws-0-us-east-2.pooler.supabase.com' ||
    u.port !== '5432' ||
    u.pathname !== '/postgres' ||
    decodeURIComponent(u.username) !== 'birdex_migrator.qpyqvadoguqgnmokpsre'
  )
    throw Error();
  const docs = readCandidates();
  source = createPostgresDataSource(
    migrationConfiguration(process.env, 'show').options,
  );
  await source.initialize();
  await assertRoleSecurity(source, 'migrator');
  runner = source.createQueryRunner();
  await runner.connect();
  await runner.startTransaction();
  const [lock] = await runner.query(
    'SELECT pg_try_advisory_xact_lock(1360001,1) AS locked',
  );
  if (!lock.locked) throw Error();
  const result = [];
  for (const doc of docs) {
    const rows = await runner.query(
      `INSERT INTO app.legal_documents(kind,version,locale,content,status)
      VALUES($1,$2,$3,$4::jsonb,'draft') ON CONFLICT(kind,version,locale) DO NOTHING
      RETURNING kind,version,status,content_hash`,
      [doc.kind, doc.version, doc.locale, JSON.stringify(doc.content)],
    );
    if (!rows.length) {
      const existing = await runner.query(
        `SELECT kind,version,status,content_hash FROM app.legal_documents
      WHERE kind=$1 AND version=$2 AND locale=$3 AND status='draft' AND content=$4::jsonb`,
        [doc.kind, doc.version, doc.locale, JSON.stringify(doc.content)],
      );
      if (existing.length !== 1) throw Error();
      rows.push(existing[0]);
    }
    if (rows.length !== 1 || rows[0].status !== 'draft') throw Error();
    result.push(rows[0]);
  }
  await runner.commitTransaction();
  console.log(
    JSON.stringify({
      drafts: result,
      published: false,
      signupSettingModified: false,
    }),
  );
} catch {
  if (runner?.isTransactionActive) await runner.rollbackTransaction();
  console.error('Draft legal staging: FAILED (sanitized).');
  process.exitCode = 1;
} finally {
  if (runner) await runner.release();
  if (source?.isInitialized) await source.destroy();
}
