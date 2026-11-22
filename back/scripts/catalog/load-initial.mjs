import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const input = readFileSync(
  new URL('../../catalog/initial-catalog.review.json', import.meta.url),
  'utf8',
);
const manifest = JSON.parse(input),
  hash = createHash('sha256').update(input).digest('hex');
if (!process.argv.includes('--apply-reviewed')) {
  console.log(
    JSON.stringify({
      mode: 'review-only',
      sha256: hash,
      species: manifest.birds.map((b) => b.id),
      initialStatus: 'hidden',
      databaseConnection: false,
      databaseWrites: false,
    }),
  );
} else {
  // No env files or database imports are loaded before explicit apply selection.
  const { loadLocalEnvironment } =
    await import('../../dist/config/local-environment.js');
  loadLocalEnvironment();
  if (
    process.env.CATALOG_SEED_ALLOW_WRITE !== 'true' ||
    process.env.CATALOG_SEED_REVIEW_SHA256 !== hash
  )
    throw Error('Reviewed catalog authorization and matching SHA-256 required');
  const { migrationConfiguration } =
    await import('../../dist/database/migration-config.js');
  const config = migrationConfiguration(process.env, 'show');
  if (process.env.MIGRATION_TARGET_FINGERPRINT !== config.fingerprint)
    throw Error('Reviewed database target required');
  const { createPostgresDataSource } =
    await import('../../dist/database/postgres-data-source.js');
  const { assertRoleSecurity } =
    await import('../../dist/database/role-security.js');
  const { seedInitialCatalog } =
    await import('../../dist/catalog/initial-catalog.seed.js');
  const source = createPostgresDataSource(config.options);
  try {
    await source.initialize();
    await assertRoleSecurity(source, 'migrator');
    const mapping = await source.transaction(async (manager) =>
      seedInitialCatalog(
        { query: (sql, args) => manager.query(sql, args) },
        manifest,
      ),
    );
    console.log(
      JSON.stringify({
        loaded: mapping,
        status: 'hidden',
        approvedDistributions: false,
      }),
    );
  } catch {
    console.error('Catalog seed failed; transaction rolled back (sanitized).');
    process.exitCode = 1;
  } finally {
    if (source.isInitialized) await source.destroy();
  }
}
