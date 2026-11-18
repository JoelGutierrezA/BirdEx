import 'reflect-metadata';
import { loadLocalEnvironment } from '../config/local-environment.js';
import { checkPostgresConnection } from './check-connection.js';

try {
  loadLocalEnvironment();
  await checkPostgresConnection();
  console.log('PostgreSQL connection: OK');
} catch {
  console.error(
    'PostgreSQL connection: FAILED (configuration, TLS or connectivity).',
  );
  process.exitCode = 1;
}
