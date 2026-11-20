import { DataSource } from 'typeorm';
import { DOMAIN_ENTITIES, UserEntity, PlaceEntity } from './domain.entities.js';
import {
  postgresOptions,
  readDatabaseConfig,
} from '../database/database-config.js';

class MetadataSource extends DataSource {
  async validateMappings() {
    await this.buildMetadatas();
  }
}

describe('Initial domain repository mappings', () => {
  it('builds all mappings and relations offline without enabling schema synchronization', async () => {
    const source = new MetadataSource({
      ...postgresOptions(readDatabaseConfig({})),
      entities: DOMAIN_ENTITIES,
    });
    await source.validateMappings();
    expect(source.entityMetadatas).toHaveLength(14);
    expect(
      source.entityMetadatas.every((m) => m.schema === 'app' && !m.synchronize),
    ).toBe(true);
    expect(source.options.synchronize).toBe(false);
    expect(source.options.migrationsRun).toBe(false);
    const user = source.getMetadata(UserEntity);
    expect(
      user.columns.some((c) => /password|email/.test(c.propertyName)),
    ).toBe(false);
    expect(
      user.findColumnWithPropertyName('username_normalized')?.isInsert,
    ).toBe(false);
    expect(
      source.getMetadata(PlaceEntity).findColumnWithPropertyName('point'),
    ).toMatchObject({
      type: 'geometry',
      srid: 4326,
      spatialFeatureType: 'Point',
      isNullable: true,
    });
  });
});
