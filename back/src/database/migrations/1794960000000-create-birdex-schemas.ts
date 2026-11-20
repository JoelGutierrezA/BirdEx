import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Solo infraestructura propia; no tablas funcionales ni extensiones. */
export class CreateBirdexSchemas1794960000000 implements MigrationInterface {
  readonly name = 'CreateBirdexSchemas1794960000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    for (const schema of ['app', 'private', 'audit']) {
      // Evita exigir CREATE en la base para releases posteriores al bootstrap.
      if (!(await queryRunner.hasSchema(schema)))
        await queryRunner.query(`CREATE SCHEMA IF NOT EXISTS "${schema}"`);
      await queryRunner.query(`REVOKE ALL ON SCHEMA "${schema}" FROM PUBLIC`);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    // audit conserva el historial técnico; nunca CASCADE ni borrado de auditoría.
    await queryRunner.query('DROP SCHEMA IF EXISTS "private" RESTRICT');
    await queryRunner.query('DROP SCHEMA IF EXISTS "app" RESTRICT');
  }
}
