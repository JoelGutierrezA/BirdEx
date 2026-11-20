import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';
import { SafeStartupError } from './startup-errors.js';

/** Node 24 conserva variables del proceso y no modifica el archivo local. */
export function loadLocalEnvironment(): void {
  try {
    loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url)));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
    throw new SafeStartupError(
      'LOCAL_ENV_READ',
      'No se pudo leer la configuración local del backend.',
    );
  }
}
