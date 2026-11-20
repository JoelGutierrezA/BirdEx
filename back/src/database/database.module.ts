import { DOMAIN_ENTITIES } from '../domain/domain.entities.js';
import { Logger, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { postgresOptions, readDatabaseConfig } from './database-config.js';
import { createPostgresDataSource } from './postgres-data-source.js';
import { assertRoleSecurity, assertRuntimeIdentity } from './role-security.js';
import { SafeStartupError } from '../config/startup-errors.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => {
        const config = readDatabaseConfig();
        if (config.url && process.env.NODE_ENV === 'production')
          assertRuntimeIdentity(config.url);
        if (!config.url) {
          new Logger('DatabaseModule').warn(
            'PostgreSQL connection: disabled (DATABASE_URL not configured).',
          );
        }
        return {
          ...postgresOptions(config),
          entities: DOMAIN_ENTITIES,
          manualInitialization: !config.url,
          autoLoadEntities: false,
          retryAttempts: 1,
          verboseRetryLog: false,
          toRetry: () => false,
        };
      },
      dataSourceFactory: async (options) => {
        if (!options)
          throw new SafeStartupError(
            'DB_CONFIG_INVALID',
            'PostgreSQL connection: FAILED (configuration).',
          );
        const source = createPostgresDataSource(options);
        // Una única inicialización: TypeOrmModule respeta isInitialized=true.
        if (
          options.type === 'postgres' &&
          options.url &&
          process.env.NODE_ENV === 'production'
        ) {
          try {
            await source.initialize();
            await assertRoleSecurity(source, 'runtime');
          } catch (error) {
            if (source.isInitialized)
              try {
                await source.destroy();
              } catch {
                /* sanitizado */
              }
            if (error instanceof SafeStartupError) throw error;
            throw new SafeStartupError(
              'DB_ROLE_SECURITY',
              'Production PostgreSQL runtime role validation failed.',
            );
          }
        }
        return source;
      },
    }),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
