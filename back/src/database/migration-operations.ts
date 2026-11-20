import { MigrationExecutor, type DataSource } from 'typeorm';
import { MIGRATIONS, type MigrationCommand } from './migration-config.js';

export function offlineMigrationPlan(): string[] {
  return MIGRATIONS.map(
    (Migration) => `[-] ${new Migration().name} (remote state not queried)`,
  );
}

export async function migrationOperation(
  source: DataSource,
  command: MigrationCommand,
): Promise<string[]> {
  const runner = source.createQueryRunner();
  let failure = false;
  let result: string[] = [];
  try {
    await runner.connect();
    await runner.startTransaction();
    if (command === 'show') {
      // El showMigrations nativo crea historial. Este camino es solo lectura.
      await runner.query('SET TRANSACTION READ ONLY');
      const exists = await runner.hasTable('audit.birdex_migrations');
      const rows: { name: string }[] = exists
        ? await runner.query('SELECT "name" FROM "audit"."birdex_migrations"')
        : [];
      const executed = new Set(rows.map((row) => row.name));
      result = source.migrations.map((migration) => {
        const name = migration.name ?? migration.constructor.name;
        return `[${executed.has(name) ? 'X' : ' '}] ${name}`;
      });
    } else {
      const locks: { locked: boolean }[] = await runner.query(
        'SELECT pg_try_advisory_xact_lock(1360001, 1) AS locked',
      );
      if (locks[0]?.locked !== true)
        throw new Error('Another migration release is running.');
      if (command === 'run') {
        // Bootstrap técnico necesario para que TypeORM registre la primera migración en audit.
        if (!(await runner.hasSchema('audit')))
          await runner.query('CREATE SCHEMA IF NOT EXISTS "audit"');
        await runner.query('REVOKE ALL ON SCHEMA "audit" FROM PUBLIC');
        const executor = new MigrationExecutor(source, runner);
        executor.transaction = 'all';
        const applied = await executor.executePendingMigrations();
        result = [`Migrations applied: ${applied.length}`];
      } else if (await runner.hasTable('audit.birdex_migrations')) {
        const executor = new MigrationExecutor(source, runner);
        executor.transaction = 'all';
        await executor.undoLastMigration();
        result = ['Migration revert: OK (or no executed migrations)'];
      } else result = ['No migration history; nothing reverted.'];
    }
    await runner.commitTransaction();
  } catch {
    failure = true;
    if (runner.isTransactionActive)
      try {
        await runner.rollbackTransaction();
      } catch {
        /* salida sanitizada */
      }
  } finally {
    try {
      await runner.release();
    } catch {
      failure = true;
    }
  }
  if (failure) throw new Error('Migration operation: FAILED (sanitized).');
  return result;
}
