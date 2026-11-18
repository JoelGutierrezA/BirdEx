import { Logger, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { postgresOptions, readDatabaseConfig } from './database-config.js';
import { createPostgresDataSource } from './postgres-data-source.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => {
        const config = readDatabaseConfig();
        if (!config.url) {
          new Logger('DatabaseModule').warn(
            'PostgreSQL connection: disabled (DATABASE_URL not configured).',
          );
        }
        return {
          ...postgresOptions(config),
          manualInitialization: !config.url,
          autoLoadEntities: false,
          retryAttempts: 1,
          verboseRetryLog: false,
          toRetry: () => false,
        };
      },
      dataSourceFactory: async (options) => {
        if (!options)
          throw new Error('PostgreSQL connection: FAILED (configuration).');
        return createPostgresDataSource(options);
      },
    }),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
